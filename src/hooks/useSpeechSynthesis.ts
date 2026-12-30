import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_PITCH_BY_GENDER,
  SLOW_MODE_RATE,
  getSortedEnglishVoices,
  isBrowserSpeechSupported,
  type SpeechAccent,
  type VoiceGender,
} from '../utils/speech';
import {
  pauseActiveSpeech,
  previewCoachVoice,
  resumeActiveSpeech,
  speakTextWithFallback,
  stopAllSpeech,
} from '../lib/speech';

export interface SpeakOptions {
  /** Overrides hook rate for this utterance (clamped 0.5–2.0). */
  rate?: number;
  /** Uses slow-mode speed (~0.76x). */
  slow?: boolean;
  /** Overrides hook pitch for this utterance (clamped 0.5–2.0). */
  pitch?: number;
  /** Optional accent override ('en-US' | 'en-GB'). */
  accent?: SpeechAccent;
  /** Optional gender override ('male' | 'female'). */
  gender?: VoiceGender;
  /** Force browser-only speech synthesis (fast path). */
  browserOnly?: boolean;
  /** Optional identifier so specific players can track their own active state. */
  sourceId?: string;
}

export interface SpeechSynthesisState {
  isSupported: boolean;
  voices: SpeechSynthesisVoice[];
  selectedVoiceURI: string;
  setSelectedVoiceURI: (voiceURI: string) => void;
  accent: SpeechAccent;
  setAccent: (accent: SpeechAccent) => void;
  gender: VoiceGender;
  setGender: (gender: VoiceGender) => void;
  aiVoiceEnabled: boolean;
  setAiVoiceEnabled: (enabled: boolean) => void;
  rate: number;
  setRate: (rate: number) => void;
  pitch: number;
  setPitch: (pitch: number) => void;
  isLoading: boolean;
  isSpeaking: boolean;
  isPaused: boolean;
  activeSourceId: string | null;
  activeProvider: 'server' | 'browser' | null;
  activeVoiceLabel: string | null;
  error: string | null;
  clearError: () => void;
  speak: (text: string, options?: SpeakOptions) => void;
  previewVoice: () => void;
  pause: () => void;
  resume: () => void;
  togglePause: () => void;
  stop: () => void;
}

const DEFAULT_RATE = 1.0;

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function useSpeechSynthesis(): SpeechSynthesisState {
  const isSupported = isBrowserSpeechSupported();

  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>('');
  const [accent, setAccentState] = useState<SpeechAccent>('en-US');
  const [gender, setGenderState] = useState<VoiceGender>('female');
  const [aiVoiceEnabled, setAiVoiceEnabled] = useState<boolean>(true);
  const [rate, setRateState] = useState<number>(DEFAULT_RATE);
  const [pitch, setPitchState] = useState<number>(DEFAULT_PITCH_BY_GENDER.female);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [activeSourceId, setActiveSourceId] = useState<string | null>(null);
  const [activeProvider, setActiveProvider] = useState<'server' | 'browser' | null>(null);
  const [activeVoiceLabel, setActiveVoiceLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Monotonic counter prevents stale callbacks after Stop or overlapping Play clicks
  const tokenRef = useRef<number>(0);

  const loadVoices = useCallback(
    (targetAccent: SpeechAccent = accent, targetGender: VoiceGender = gender) => {
      if (!isSupported) return;
      try {
        const sortedEnglish = getSortedEnglishVoices(targetAccent, targetGender);
        setVoices(sortedEnglish);

        setSelectedVoiceURI((prev) => {
          if (prev && sortedEnglish.some((v) => v.voiceURI === prev)) {
            return prev;
          }
          return sortedEnglish[0]?.voiceURI ?? '';
        });
      } catch {
        // Some embedded WebViews throw if voices aren't ready yet
      }
    },
    [accent, gender, isSupported]
  );

  useEffect(() => {
    if (!isSupported) return;

    loadVoices(accent, gender);
    const synth = window.speechSynthesis;
    const handleVoicesChanged = () => loadVoices(accent, gender);

    if (typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', handleVoicesChanged);
    } else {
      synth.onvoiceschanged = handleVoicesChanged;
    }

    const retryTimer = window.setTimeout(() => loadVoices(accent, gender), 600);

    return () => {
      window.clearTimeout(retryTimer);
      if (typeof synth.removeEventListener === 'function') {
        synth.removeEventListener('voiceschanged', handleVoicesChanged);
      } else if (synth.onvoiceschanged === handleVoicesChanged) {
        synth.onvoiceschanged = null;
      }
      tokenRef.current += 1;
      stopAllSpeech();
    };
  }, [accent, gender, isSupported, loadVoices]);

  const setAccent = useCallback(
    (nextAccent: SpeechAccent) => {
      setAccentState(nextAccent);
      setSelectedVoiceURI('');
      loadVoices(nextAccent, gender);
    },
    [gender, loadVoices]
  );

  const setGender = useCallback(
    (nextGender: VoiceGender) => {
      setGenderState(nextGender);
      setPitchState(DEFAULT_PITCH_BY_GENDER[nextGender]);
      setSelectedVoiceURI('');
      loadVoices(accent, nextGender);
    },
    [accent, loadVoices]
  );

  const setRate = useCallback((nextRate: number) => {
    setRateState(clamp(nextRate, 0.5, 2.0));
  }, []);

  const setPitch = useCallback((nextPitch: number) => {
    setPitchState(clamp(nextPitch, 0.5, 2.0));
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const stop = useCallback(() => {
    tokenRef.current += 1;
    setIsLoading(false);
    setIsSpeaking(false);
    setIsPaused(false);
    setActiveSourceId(null);
    stopAllSpeech();
  }, []);

  const pause = useCallback(() => {
    const paused = pauseActiveSpeech();
    if (paused) {
      setIsPaused(true);
    } else if (isSpeaking && isSupported) {
      setError('Pause is not supported in this browser. Use Stop instead.');
    }
  }, [isSpeaking, isSupported]);

  const resume = useCallback(() => {
    const resumed = resumeActiveSpeech();
    if (resumed) {
      setIsPaused(false);
    }
  }, []);

  const togglePause = useCallback(() => {
    if (isPaused) {
      resume();
    } else {
      pause();
    }
  }, [isPaused, pause, resume]);

  const speak = useCallback(
    (text: string, options?: SpeakOptions) => {
      const cleanText = text.trim();
      if (!cleanText) return;

      const useBrowserOnly = Boolean(options?.browserOnly || !aiVoiceEnabled);
      if (useBrowserOnly && !isSupported) {
        setError('Text-to-Speech is not supported in this browser. Try Chrome, Edge, or Safari.');
        return;
      }

      setError(null);
      const currentToken = ++tokenRef.current;
      const resolvedAccent = options?.accent ?? accent;
      const resolvedGender = options?.gender ?? gender;
      const resolvedRate = options?.slow
        ? SLOW_MODE_RATE
        : clamp(options?.rate ?? rate, 0.5, 2.0);
      const resolvedPitch = clamp(
        options?.pitch ?? pitch ?? DEFAULT_PITCH_BY_GENDER[resolvedGender],
        0.5,
        2.0
      );

      setIsLoading(!useBrowserOnly);
      setIsSpeaking(!useBrowserOnly ? false : true);
      setIsPaused(false);
      setActiveSourceId(options?.sourceId ?? null);

      void speakTextWithFallback(cleanText, {
        accent: resolvedAccent,
        gender: resolvedGender,
        rate: resolvedRate,
        slow: options?.slow,
        pitch: resolvedPitch,
        voiceURI: selectedVoiceURI || undefined,
        browserOnly: useBrowserOnly,
        onStart: (provider, voiceLabel) => {
          if (tokenRef.current !== currentToken) return;
          setIsLoading(false);
          setIsSpeaking(true);
          setIsPaused(false);
          setActiveProvider(provider);
          setActiveVoiceLabel(voiceLabel ?? null);
        },
        onPause: () => {
          if (tokenRef.current !== currentToken) return;
          setIsPaused(true);
        },
        onResume: () => {
          if (tokenRef.current !== currentToken) return;
          setIsPaused(false);
        },
        onEnd: () => {
          if (tokenRef.current !== currentToken) return;
          setIsLoading(false);
          setIsSpeaking(false);
          setIsPaused(false);
          setActiveSourceId(null);
        },
        onError: (msg) => {
          if (tokenRef.current !== currentToken) return;
          setIsLoading(false);
          setIsSpeaking(false);
          setIsPaused(false);
          setActiveSourceId(null);
          setError(msg);
        },
      }).then((result) => {
        if (tokenRef.current !== currentToken) return;
        setActiveProvider(result.provider);
        if (result.voice) setActiveVoiceLabel(result.voice);
        if (result.fallbackUsed && result.fallbackReason) {
          setError(result.fallbackReason);
        }
        setIsLoading(false);
      });
    },
    [accent, aiVoiceEnabled, gender, isSupported, pitch, rate, selectedVoiceURI]
  );

  const previewVoice = useCallback(() => {
    setError(null);
    const currentToken = ++tokenRef.current;
    const useBrowserOnly = !aiVoiceEnabled;

    setIsLoading(!useBrowserOnly);
    setIsSpeaking(useBrowserOnly);
    setIsPaused(false);
    setActiveSourceId('voice-preview');

    void previewCoachVoice({
      accent,
      gender,
      rate,
      pitch,
      voiceURI: selectedVoiceURI || undefined,
      browserOnly: useBrowserOnly,
      onStart: (provider, voiceLabel) => {
        if (tokenRef.current !== currentToken) return;
        setIsLoading(false);
        setIsSpeaking(true);
        setIsPaused(false);
        setActiveProvider(provider);
        setActiveVoiceLabel(voiceLabel ?? null);
      },
      onEnd: () => {
        if (tokenRef.current !== currentToken) return;
        setIsLoading(false);
        setIsSpeaking(false);
        setIsPaused(false);
        setActiveSourceId(null);
      },
      onError: (msg) => {
        if (tokenRef.current !== currentToken) return;
        setIsLoading(false);
        setIsSpeaking(false);
        setIsPaused(false);
        setActiveSourceId(null);
        setError(msg);
      },
    }).then((result) => {
      if (tokenRef.current !== currentToken) return;
      setActiveProvider(result.provider);
      if (result.voice) setActiveVoiceLabel(result.voice);
      if (result.fallbackUsed && result.fallbackReason) {
        setError(result.fallbackReason);
      }
      setIsLoading(false);
    });
  }, [accent, aiVoiceEnabled, gender, pitch, rate, selectedVoiceURI]);

  return {
    isSupported,
    voices,
    selectedVoiceURI,
    setSelectedVoiceURI,
    accent,
    setAccent,
    gender,
    setGender,
    aiVoiceEnabled,
    setAiVoiceEnabled,
    rate,
    setRate,
    pitch,
    setPitch,
    isLoading,
    isSpeaking,
    isPaused,
    activeSourceId,
    activeProvider,
    activeVoiceLabel,
    error,
    clearError,
    speak,
    previewVoice,
    pause,
    resume,
    togglePause,
    stop,
  };
}
