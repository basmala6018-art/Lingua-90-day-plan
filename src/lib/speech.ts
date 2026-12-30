import { supabase } from './supabase';
import {
  DEFAULT_PITCH_BY_GENDER,
  SLOW_MODE_RATE,
  pauseBrowserSpeech,
  resumeBrowserSpeech,
  speakEnglish,
  stopBrowserSpeech,
  type SpeechAccent,
  type VoiceGender,
} from '../utils/speech';

export interface TtsPlaybackOptions {
  accent?: SpeechAccent;
  gender?: VoiceGender;
  rate?: number;
  slow?: boolean;
  pitch?: number;
  voiceURI?: string;
  /** Optional explicit bearer token (otherwise reads active Supabase session token). */
  authToken?: string;
  /** Force browser speech synthesis without calling the server TTS API. */
  browserOnly?: boolean;
  onStart?: (provider: 'server' | 'browser', voiceLabel?: string) => void;
  onPause?: () => void;
  onResume?: () => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

export interface TtsPlaybackResult {
  provider: 'server' | 'browser';
  fallbackUsed: boolean;
  voice?: string;
  model?: string;
  truncated?: boolean;
  fallbackReason?: string;
}

interface ServerTtsResponse {
  audioBase64?: string;
  mimeType?: string;
  voice?: string;
  language?: SpeechAccent;
  model?: string;
  truncated?: boolean;
  error?: string;
  code?: string;
}

let activeAudio: HTMLAudioElement | null = null;
let activePlaybackToken = 0;

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

async function resolveAuthHeader(explicitToken?: string): Promise<Record<string, string>> {
  if (explicitToken?.trim()) {
    return { Authorization: `Bearer ${explicitToken.trim()}` };
  }
  if (!supabase) return {};
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

export function stopAllSpeech(): void {
  activePlaybackToken += 1;
  if (activeAudio) {
    try {
      activeAudio.onplay = null;
      activeAudio.onpause = null;
      activeAudio.onended = null;
      activeAudio.onerror = null;
      activeAudio.pause();
      activeAudio.currentTime = 0;
      activeAudio.src = '';
    } catch {
      // Ignore cleanup errors
    }
    activeAudio = null;
  }
  stopBrowserSpeech();
}

export function pauseActiveSpeech(): boolean {
  if (activeAudio && !activeAudio.paused) {
    try {
      activeAudio.pause();
      return true;
    } catch {
      return false;
    }
  }
  return pauseBrowserSpeech();
}

export function resumeActiveSpeech(): boolean {
  if (activeAudio && activeAudio.paused && activeAudio.src) {
    void activeAudio.play().catch(() => undefined);
    return true;
  }
  return resumeBrowserSpeech();
}

function playServerAudioBase64(
  audioBase64: string,
  mimeType: string,
  options: {
    rate: number;
    token: number;
    voiceLabel?: string;
    onStart?: () => void;
    onPause?: () => void;
    onResume?: () => void;
    onEnd?: () => void;
  }
): Promise<boolean> {
  return new Promise((resolve) => {
    if (options.token !== activePlaybackToken) {
      resolve(false);
      return;
    }

    const safeMime = /^audio\/[a-z0-9.+-]+$/i.test(mimeType) ? mimeType : 'audio/wav';
    const audio = new Audio(`data:${safeMime};base64,${audioBase64}`);
    audio.playbackRate = clamp(options.rate, 0.5, 2.0);
    activeAudio = audio;

    let started = false;
    audio.onplay = () => {
      if (options.token !== activePlaybackToken) return;
      if (!started) {
        started = true;
        options.onStart?.();
      } else {
        options.onResume?.();
      }
    };

    audio.onpause = () => {
      if (options.token !== activePlaybackToken) return;
      if (!audio.ended) {
        options.onPause?.();
      }
    };

    audio.onended = () => {
      if (options.token !== activePlaybackToken) {
        resolve(false);
        return;
      }
      if (activeAudio === audio) {
        activeAudio = null;
      }
      options.onEnd?.();
      resolve(true);
    };

    audio.onerror = () => {
      if (activeAudio === audio) {
        activeAudio = null;
      }
      resolve(false);
    };

    audio.play().catch(() => {
      if (activeAudio === audio) {
        activeAudio = null;
      }
      resolve(false);
    });
  });
}

async function callServerSpeechEndpoint(
  endpoint: '/api/ai/tts' | '/api/coach/voice-preview',
  payload: Record<string, unknown>,
  explicitToken?: string
): Promise<{ ok: true; data: ServerTtsResponse } | { ok: false; reason: string; status: number }> {
  try {
    const authHeaders = await resolveAuthHeader(explicitToken);
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify(payload),
    });

    const data = (await res.json().catch(() => null)) as ServerTtsResponse | null;
    if (!res.ok || !data?.audioBase64) {
      return {
        ok: false,
        status: res.status,
        reason: data?.error || `Server TTS unavailable (${res.status}).`,
      };
    }
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      status: 0,
      reason: 'Could not reach server TTS. Falling back to device voice.',
    };
  }
}

async function runBrowserFallback(
  text: string,
  options: TtsPlaybackOptions,
  fallbackReason?: string,
  token?: number
): Promise<TtsPlaybackResult> {
  if (token !== undefined && token !== activePlaybackToken) {
    return { provider: 'browser', fallbackUsed: true, fallbackReason };
  }

  const gender: VoiceGender = options.gender === 'male' ? 'male' : 'female';
  const accent: SpeechAccent = options.accent === 'en-GB' ? 'en-GB' : 'en-US';
  const rate = options.slow ? SLOW_MODE_RATE : (options.rate ?? 1.0);
  const pitch = options.pitch ?? DEFAULT_PITCH_BY_GENDER[gender];

  await speakEnglish(text, {
    accent,
    gender,
    rate,
    slow: options.slow,
    pitch,
    voiceURI: options.voiceURI,
    onStart: () => options.onStart?.('browser', `${accent} · ${gender}`),
    onPause: options.onPause,
    onResume: options.onResume,
    onEnd: options.onEnd,
    onError: (code) => {
      options.onError?.(`Browser speech error (${code}).`);
    },
  });

  return {
    provider: 'browser',
    fallbackUsed: Boolean(fallbackReason),
    voice: `${accent} (${gender})`,
    fallbackReason,
  };
}

/**
 * Tries server-side Gemini AI TTS (POST /api/ai/tts, Charon/Kore, up to 600 chars) first,
 * and gracefully falls back to browser window.speechSynthesis if gated, unavailable, or playback fails.
 */
export async function speakTextWithFallback(
  text: string,
  options: TtsPlaybackOptions = {}
): Promise<TtsPlaybackResult> {
  const cleanText = text.trim();
  if (!cleanText) {
    return { provider: 'browser', fallbackUsed: false };
  }

  stopAllSpeech();
  const token = ++activePlaybackToken;

  const gender: VoiceGender = options.gender === 'male' ? 'male' : 'female';
  const accent: SpeechAccent = options.accent === 'en-US' || options.accent === 'en-GB' ? options.accent : 'en-US';
  const playbackRate = clamp(options.slow ? SLOW_MODE_RATE : (options.rate ?? 1.0), 0.5, 2.0);

  if (options.browserOnly) {
    return runBrowserFallback(cleanText, options, undefined, token);
  }

  const serverRes = await callServerSpeechEndpoint(
    '/api/ai/tts',
    {
      text: cleanText.slice(0, 600),
      gender,
      accent,
      rate: playbackRate,
      slow: Boolean(options.slow),
    },
    options.authToken
  );

  if (token !== activePlaybackToken) {
    return { provider: 'server', fallbackUsed: false };
  }

  if (serverRes.ok && serverRes.data.audioBase64) {
    const voiceLabel = serverRes.data.voice || (gender === 'male' ? 'Charon' : 'Kore');
    const played = await playServerAudioBase64(
      serverRes.data.audioBase64,
      serverRes.data.mimeType || 'audio/wav',
      {
        rate: playbackRate,
        token,
        voiceLabel,
        onStart: () => options.onStart?.('server', voiceLabel),
        onPause: options.onPause,
        onResume: options.onResume,
        onEnd: options.onEnd,
      }
    );

    if (played || token !== activePlaybackToken) {
      return {
        provider: 'server',
        fallbackUsed: false,
        voice: voiceLabel,
        model: serverRes.data.model,
        truncated: serverRes.data.truncated,
      };
    }

    return runBrowserFallback(
      cleanText,
      options,
      'Audio clip could not be played. Switched to device voice.',
      token
    );
  }

  return runBrowserFallback(cleanText, options, serverRes.ok ? undefined : serverRes.reason, token);
}

/**
 * Plays a short coach voice preview via POST /api/coach/voice-preview (Charon male / Kore female),
 * falling back to browser speech synthesis with matching accent & pitch (0.92 male / 1.04 female).
 */
export async function previewCoachVoice(
  options: Omit<TtsPlaybackOptions, 'browserOnly'> & { sampleText?: string; browserOnly?: boolean } = {}
): Promise<TtsPlaybackResult> {
  const gender: VoiceGender = options.gender === 'male' ? 'male' : 'female';
  const accent: SpeechAccent = options.accent === 'en-GB' ? 'en-GB' : 'en-US';
  const fallbackText =
    options.sampleText?.trim() ||
    (gender === 'male'
      ? "Hi, I'm Charon, your English coach. Let's practice speaking clearly and confidently today."
      : "Hi, I'm Kore, your English coach. Let's practice speaking clearly and confidently today.");

  stopAllSpeech();
  const token = ++activePlaybackToken;
  const playbackRate = clamp(options.slow ? SLOW_MODE_RATE : (options.rate ?? 1.0), 0.5, 2.0);

  if (options.browserOnly) {
    return runBrowserFallback(fallbackText, options, undefined, token);
  }

  const serverRes = await callServerSpeechEndpoint(
    '/api/coach/voice-preview',
    {
      gender,
      accent,
      sampleText: fallbackText.slice(0, 240),
      rate: playbackRate,
      slow: Boolean(options.slow),
    },
    options.authToken
  );

  if (token !== activePlaybackToken) {
    return { provider: 'server', fallbackUsed: false };
  }

  if (serverRes.ok && serverRes.data.audioBase64) {
    const voiceLabel = serverRes.data.voice || (gender === 'male' ? 'Charon' : 'Kore');
    const played = await playServerAudioBase64(
      serverRes.data.audioBase64,
      serverRes.data.mimeType || 'audio/wav',
      {
        rate: playbackRate,
        token,
        voiceLabel,
        onStart: () => options.onStart?.('server', voiceLabel),
        onPause: options.onPause,
        onResume: options.onResume,
        onEnd: options.onEnd,
      }
    );

    if (played || token !== activePlaybackToken) {
      return {
        provider: 'server',
        fallbackUsed: false,
        voice: voiceLabel,
        model: serverRes.data.model,
      };
    }

    return runBrowserFallback(
      fallbackText,
      options,
      'Preview clip could not play. Switched to device voice.',
      token
    );
  }

  return runBrowserFallback(
    fallbackText,
    options,
    serverRes.ok ? undefined : serverRes.reason,
    token
  );
}
