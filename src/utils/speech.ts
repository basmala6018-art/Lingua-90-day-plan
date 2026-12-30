export type SpeechAccent = 'en-US' | 'en-GB';
export type VoiceGender = 'male' | 'female';

export const DEFAULT_PITCH_BY_GENDER: Record<VoiceGender, number> = {
  male: 0.92,
  female: 1.04,
};

/** Default slow-mode rate (within 0.72x–0.8x range). */
export const SLOW_MODE_RATE = 0.76;

export interface BrowserSpeakOptions {
  accent?: SpeechAccent;
  gender?: VoiceGender;
  /** Playback rate (clamped 0.5–2.0). Ignored if `slow` is true unless explicitly lower/higher. */
  rate?: number;
  /** When true, applies SLOW_MODE_RATE (~0.76x). */
  slow?: boolean;
  /** Overrides default gender pitch (0.92 male / 1.04 female), clamped 0.5–2.0. */
  pitch?: number;
  /** Optional explicit SpeechSynthesisVoice.voiceURI override. */
  voiceURI?: string;
  onStart?: () => void;
  onPause?: () => void;
  onResume?: () => void;
  onEnd?: () => void;
  onError?: (errorCode: string) => void;
}

const MALE_VOICE_HINT =
  /\b(charon|daniel|david|mark|alex|george|oliver|guy|christopher|ryan|thomas|aaron|fred|gordon|arthur|matthew|andrew|brian|eric|james|john|liam|lucas|michael|nathan|paul|peter|richard|william|male)\b/i;

const FEMALE_VOICE_HINT =
  /\b(kore|samantha|karen|serena|victoria|kate|susan|zira|aria|jenny|sonia|libby|martha|moira|tessa|hazel|ava|emma|allison|claire|emily|fiona|hannah|linda|maria|nina|olivia|rachel|sarah|female)\b/i;

let browserSpeakToken = 0;

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function isBrowserSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

export function getInstalledVoices(): SpeechSynthesisVoice[] {
  if (!isBrowserSpeechSupported()) return [];
  try {
    return window.speechSynthesis.getVoices();
  } catch {
    return [];
  }
}

export function scoreVoiceForSelection(
  voice: SpeechSynthesisVoice,
  accent: SpeechAccent = 'en-US',
  gender?: VoiceGender
): number {
  const lang = voice.lang.toLowerCase();
  const name = voice.name.toLowerCase();
  const targetLang = accent.toLowerCase();
  let score = 0;

  if (lang === targetLang) score += 50;
  else if (lang === 'en-us') score += 34;
  else if (lang === 'en-gb') score += 30;
  else if (lang.startsWith('en-')) score += 22;
  else if (lang === 'en') score += 16;
  else return -1;

  if (gender === 'male') {
    if (MALE_VOICE_HINT.test(name)) score += 20;
    else if (FEMALE_VOICE_HINT.test(name)) score -= 12;
  } else if (gender === 'female') {
    if (FEMALE_VOICE_HINT.test(name)) score += 20;
    else if (MALE_VOICE_HINT.test(name)) score -= 12;
  }

  if (voice.default) score += 8;
  if (/natural|neural|google|enhanced|premium|samantha|daniel|aria|jenny|libby|sonia/i.test(name)) {
    score += 10;
  }
  if (voice.localService) score += 4;
  return score;
}

export function getSortedEnglishVoices(
  accent: SpeechAccent = 'en-US',
  gender?: VoiceGender
): SpeechSynthesisVoice[] {
  return getInstalledVoices()
    .map((voice) => ({ voice, score: scoreVoiceForSelection(voice, accent, gender) }))
    .filter((entry) => entry.score >= 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.voice.name.localeCompare(b.voice.name);
    })
    .map((entry) => entry.voice);
}

export function pickEnglishVoice(
  accent: SpeechAccent = 'en-US',
  gender?: VoiceGender,
  preferredVoiceURI?: string
): SpeechSynthesisVoice | undefined {
  const all = getInstalledVoices();
  if (preferredVoiceURI) {
    const exact = all.find((v) => v.voiceURI === preferredVoiceURI);
    if (exact) return exact;
  }
  return getSortedEnglishVoices(accent, gender)[0];
}

export function waitForVoices(timeoutMs = 700): Promise<SpeechSynthesisVoice[]> {
  if (!isBrowserSpeechSupported()) return Promise.resolve([]);
  const existing = getInstalledVoices();
  if (existing.length > 0) return Promise.resolve(existing);

  return new Promise((resolve) => {
    const synth = window.speechSynthesis;
    let settled = false;

    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (typeof synth.removeEventListener === 'function') {
        synth.removeEventListener('voiceschanged', handleChanged);
      } else if (synth.onvoiceschanged === handleChanged) {
        synth.onvoiceschanged = null;
      }
      resolve(getInstalledVoices());
    };

    const handleChanged = () => finish();
    const timer = window.setTimeout(finish, timeoutMs);

    if (typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', handleChanged);
    } else {
      synth.onvoiceschanged = handleChanged;
    }
  });
}

export function stopBrowserSpeech(): void {
  browserSpeakToken += 1;
  if (!isBrowserSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore cancel errors on restricted mobile WebViews
  }
}

export function pauseBrowserSpeech(): boolean {
  if (!isBrowserSpeechSupported()) return false;
  try {
    if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
      window.speechSynthesis.pause();
      return true;
    }
  } catch {
    // Pause may be unsupported on some Android browsers
  }
  return false;
}

export function resumeBrowserSpeech(): boolean {
  if (!isBrowserSpeechSupported()) return false;
  try {
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      return true;
    }
  } catch {
    // Resume may fail on older WebViews
  }
  return false;
}

/**
 * Fast, browser-only speech synthesis helper using window.speechSynthesis.
 * Supports en-US / en-GB accents, slow mode (0.72x–0.8x), gender pitch (0.92 male / 1.04 female),
 * and automatic installed-voice matching.
 */
export function speakEnglish(text: string, options: BrowserSpeakOptions = {}): Promise<boolean> {
  const cleanText = text.trim();
  if (!cleanText || !isBrowserSpeechSupported()) {
    options.onError?.('synthesis-unavailable');
    return Promise.resolve(false);
  }

  const accent: SpeechAccent = options.accent === 'en-GB' ? 'en-GB' : 'en-US';
  const gender: VoiceGender = options.gender === 'male' ? 'male' : 'female';
  const resolvedRate = clamp(
    options.slow ? SLOW_MODE_RATE : (options.rate ?? 1.0),
    0.5,
    2.0
  );
  const resolvedPitch = clamp(
    options.pitch ?? DEFAULT_PITCH_BY_GENDER[gender],
    0.5,
    2.0
  );

  const token = ++browserSpeakToken;
  const synth = window.speechSynthesis;

  const launch = (): Promise<boolean> =>
    new Promise((resolve) => {
      if (token !== browserSpeakToken) {
        resolve(false);
        return;
      }

      try {
        if (synth.speaking || synth.pending) {
          synth.cancel();
        }
        if (synth.paused) {
          synth.resume();
        }
      } catch {
        // Continue attempting fresh utterance
      }

      const utterance = new window.SpeechSynthesisUtterance(cleanText);
      const matchedVoice = pickEnglishVoice(accent, gender, options.voiceURI);

      if (matchedVoice) {
        utterance.voice = matchedVoice;
        utterance.lang = matchedVoice.lang || accent;
      } else {
        utterance.lang = accent;
      }

      utterance.rate = resolvedRate;
      utterance.pitch = resolvedPitch;

      utterance.onstart = () => {
        if (token !== browserSpeakToken) return;
        options.onStart?.();
      };

      utterance.onpause = () => {
        if (token !== browserSpeakToken) return;
        options.onPause?.();
      };

      utterance.onresume = () => {
        if (token !== browserSpeakToken) return;
        options.onResume?.();
      };

      utterance.onend = () => {
        if (token !== browserSpeakToken) {
          resolve(false);
          return;
        }
        options.onEnd?.();
        resolve(true);
      };

      utterance.onerror = (event) => {
        if (token !== browserSpeakToken) {
          resolve(false);
          return;
        }
        const code = event?.error || 'synthesis-failed';
        if (code === 'canceled' || code === 'interrupted') {
          resolve(false);
          return;
        }
        options.onError?.(code);
        resolve(false);
      };

      try {
        synth.speak(utterance);
      } catch {
        if (token === browserSpeakToken) {
          options.onError?.('synthesis-failed');
        }
        resolve(false);
      }
    });

  if (getInstalledVoices().length === 0) {
    return waitForVoices(450).then(() => launch());
  }
  return launch();
}
