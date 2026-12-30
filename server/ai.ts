import { GoogleGenAI } from '@google/genai';

export type VoiceGender = 'male' | 'female';
export type SpeechAccent = 'en-US' | 'en-GB';

export const TTS_MODEL = 'gemini-3.8-flash-lite-tts';
export const MAX_TTS_CHARS = 600;

export const GEMINI_VOICE_BY_GENDER: Record<VoiceGender, 'Charon' | 'Kore'> = {
  male: 'Charon',
  female: 'Kore',
};

export interface SynthesizeSpeechInput {
  text: string;
  gender?: VoiceGender;
  accent?: SpeechAccent;
  rate?: number;
  slow?: boolean;
  style?: string;
}

export interface SynthesizeSpeechResult {
  audioBase64: string;
  mimeType: string;
  voice: 'Charon' | 'Kore';
  language: SpeechAccent;
  model: typeof TTS_MODEL;
  charCount: number;
  truncated: boolean;
}

// Audio transcription and TTS require v1beta (SDK 3.0+ defaults to v1).
// Maintain a single module-scope client per configured API key rather than instantiating per request.
let cachedAudioAi: GoogleGenAI | null = null;
let cachedApiKey = '';

function getAudioAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  if (!apiKey) return null;
  if (!cachedAudioAi || cachedApiKey !== apiKey) {
    cachedAudioAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedApiKey = apiKey;
  }
  return cachedAudioAi;
}

export function isTtsConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

/**
 * Generates single-speaker speech audio using Gemini 3.8 Flash Lite TTS.
 * Unary output defaults to a complete WAV clip (audio/wav, 24kHz, mono, 16-bit).
 */
export async function synthesizeSpeech({
  text,
  gender = 'female',
  accent = 'en-US',
  rate = 1.0,
  slow = false,
  style,
}: SynthesizeSpeechInput): Promise<SynthesizeSpeechResult> {
  const audioAi = getAudioAiClient();
  if (!audioAi) {
    const err = new Error('GEMINI_API_KEY is not configured on the server.') as Error & {
      status?: number;
    };
    err.status = 503;
    throw err;
  }

  const trimmed = text.trim();
  if (!trimmed) {
    const err = new Error('Text is required for speech synthesis.') as Error & { status?: number };
    err.status = 400;
    throw err;
  }

  const truncated = trimmed.length > MAX_TTS_CHARS;
  const safeText = trimmed.slice(0, MAX_TTS_CHARS);
  const voice = GEMINI_VOICE_BY_GENDER[gender] ?? 'Kore';
  const language: SpeechAccent = accent === 'en-GB' ? 'en-GB' : 'en-US';
  const effectiveSlow = slow || rate <= 0.85;
  const styleInstruction =
    style?.trim() ||
    (effectiveSlow
      ? 'Warm, clear English coach speaking slowly and distinctly for learners'
      : 'Warm, natural, articulate English coach with clear pronunciation');

  const interaction = await audioAi.interactions.create({
    model: TTS_MODEL,
    input: [
      {
        type: 'text',
        text: safeText,
        annotations: [
          {
            type: 'speech_metadata',
            style: styleInstruction,
          },
        ],
      },
    ],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [
        {
          language,
          voice,
        },
      ],
    },
    store: false,
  });

  const audio = interaction.output_audio;
  if (!audio?.data) {
    const err = new Error('TTS model did not return audio data.') as Error & { status?: number };
    err.status = 502;
    throw err;
  }

  return {
    audioBase64: audio.data,
    mimeType: audio.mime_type || 'audio/wav',
    voice,
    language,
    model: TTS_MODEL,
    charCount: safeText.length,
    truncated,
  };
}
