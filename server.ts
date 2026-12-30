import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MAX_TTS_CHARS,
  TTS_MODEL,
  isTtsConfigured,
  synthesizeSpeech,
  type SpeechAccent,
  type VoiceGender,
} from './server/ai.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DEFAULT_GEMINI_MODEL = 'gemini-helium';
const DEFAULT_DEEPSEEK_MODEL = 'deepseek-ai/DeepSeek-V4-Flash-0731';

function resolveGeminiModel(): string {
  const raw = (process.env.GEMINI_MODEL || '').trim();
  const isValidFormat = /^gemini-[a-z0-9._-]+$/i.test(raw);
  const isDeprecated = /^gemini-(1\.5|2\.0|pro)/i.test(raw);
  if (!raw || !isValidFormat || isDeprecated) {
    return DEFAULT_GEMINI_MODEL;
  }
  return raw;
}

function resolveDeepSeekModel(): string {
  const raw = (process.env.DEEPSEEK_MODEL || '').trim();
  const isPlaceholder = /^(idk|none|null|undefined|todo|your[_-]|change[_-])/i.test(raw);
  if (!raw || raw.length < 5 || isPlaceholder || !/^[a-z0-9/_.-]+$/i.test(raw)) {
    return DEFAULT_DEEPSEEK_MODEL;
  }
  return raw;
}

const MODEL_NAME = resolveGeminiModel();
const DEEPSEEK_MODEL = resolveDeepSeekModel();
const DEEPSEEK_BASE_URL = (process.env.DEEPSEEK_BASE_URL?.trim() || 'https://proxy.gonkabroker.com/v1').replace(/\/+$/, '');

const VALID_RESOURCE_IDS = new Set([
  'res-1', 'res-2', 'res-3', 'res-4', 'res-5', 'res-6',
  'res-7', 'res-8', 'res-9', 'res-10', 'res-11', 'res-12',
  'res-13', 'res-14', 'res-15', 'res-16', 'res-17', 'res-18',
]);

const RESOURCE_CATALOG_SUMMARY = [
  'res-1: Word order sentences (YouTube, Grammar, A1)',
  'res-2: Present simple vs continuous (YouTube, Grammar, A1)',
  'res-3: Articles a/an/the rules (YouTube, Grammar, A2)',
  'res-4: Polite questions in 60s (TikTok, Speaking, A2)',
  'res-5: Vivid vocabulary alternatives (YouTube, Vocabulary, B1)',
  'res-6: At/On/In prepositions trick (TikTok, Grammar, A2)',
  'res-7: Pronouncing -ed endings (YouTube, Accent, A2)',
  'res-8: Modal verbs for advice (YouTube, Grammar, B1)',
  'res-9: Present perfect vs past simple (YouTube, Grammar, B1)',
  'res-10: Four conditionals explained (YouTube, Grammar, B2)',
  'res-11: Connected speech listening (YouTube, Listening, B1)',
  'res-12: Natural small talk tips (TikTok, Speaking, B1)',
  'res-13: 12 daily phrasal verbs (YouTube, Vocabulary, B2)',
  'res-14: Active listening shadowing (YouTube, Listening, B2)',
  'res-15: Disagree politely in meetings (TikTok, Speaking, B2)',
  'res-16: Relative & participle clauses (YouTube, Grammar, C1)',
  'res-17: Intonation & word stress (YouTube, Accent, C1)',
  'res-18: Executive conciseness & tone (YouTube, Speaking, C1)',
].join('; ');

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function isDeepSeekConfigured(): boolean {
  return Boolean(process.env.DEEPSEEK_API_KEY?.trim());
}

function shouldFallbackToDeepSeek(err: unknown): boolean {
  if (!err || typeof err !== 'object') return true;
  const maybeStatus = (err as { status?: unknown }).status;
  const status = typeof maybeStatus === 'number' ? maybeStatus : 0;
  if ([403, 404, 408, 429, 500, 502, 503, 504].includes(status)) return true;
  const message = err instanceof Error ? err.message : String(err);
  return /RESOURCE_EXHAUSTED|quota|rate.?limit|429|UNAVAILABLE|OVERLOADED|DEADLINE_EXCEEDED|API_KEY_INVALID|PERMISSION_DENIED|NOT_FOUND|fetch failed/i.test(
    message
  );
}

async function callDeepSeek({
  systemInstruction,
  userInput,
  expectJson = false,
}: {
  systemInstruction: string;
  userInput: string;
  expectJson?: boolean;
}): Promise<string> {
  const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('DEEPSEEK_API_KEY is not configured on the server.');
  }

  let endpoint: URL;
  try {
    endpoint = new URL(`${DEEPSEEK_BASE_URL}/chat/completions`);
  } catch {
    throw new Error('DEEPSEEK_BASE_URL is invalid.');
  }
  if (endpoint.protocol !== 'https:') {
    throw new Error('DEEPSEEK_BASE_URL must use https://.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);

  try {
    const body: Record<string, unknown> = {
      model: DEEPSEEK_MODEL,
      messages: [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: userInput },
      ],
    };
    if (expectJson) {
      body.response_format = { type: 'json_object' };
    }

    const response = await fetch(endpoint.toString(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const data = (await response.json().catch(() => null)) as
      | {
          choices?: Array<{ message?: { content?: string } }>;
          error?: { message?: string };
        }
      | null;

    if (!response.ok) {
      const upstreamMsg = data?.error?.message || `DeepSeek request failed (${response.status}).`;
      const err = new Error(upstreamMsg) as Error & { status?: number };
      err.status = response.status;
      throw err;
    }

    const content = data?.choices?.[0]?.message?.content?.trim();
    if (!content) {
      throw new Error('DeepSeek returned an empty response.');
    }
    return content;
  } finally {
    clearTimeout(timeout);
  }
}

async function runJsonWithFallback<T>({
  systemInstruction,
  userInput,
  schema,
}: {
  systemInstruction: string;
  userInput: string;
  schema: Record<string, unknown>;
}): Promise<{ data: T; provider: 'gemini' | 'deepseek'; fallbackUsed: boolean }> {
  const ai = getGeminiClient();
  let geminiError: unknown = null;

  if (ai) {
    try {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        store: false,
        system_instruction: systemInstruction,
        input: userInput,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
      });
      const parsed = parseJsonSafe<T | null>(interaction.output_text, null);
      if (parsed) {
        return { data: parsed, provider: 'gemini', fallbackUsed: false };
      }
      geminiError = new Error('Could not parse structured JSON from Gemini.');
    } catch (err) {
      geminiError = err;
      if (!shouldFallbackToDeepSeek(err)) {
        throw err;
      }
    }
  } else {
    geminiError = new Error('GEMINI_API_KEY is not configured on the server.');
  }

  if (isDeepSeekConfigured()) {
    const jsonInstruction = `${systemInstruction} Respond strictly with a valid JSON object matching this JSON schema: ${JSON.stringify(
      schema
    )}. Do not wrap the response in markdown code fences.`;
    const raw = await callDeepSeek({
      systemInstruction: jsonInstruction,
      userInput,
      expectJson: true,
    });
    const parsed = parseJsonSafe<T | null>(raw, null);
    if (!parsed) {
      throw new Error('Could not parse structured JSON from DeepSeek fallback.');
    }
    return { data: parsed, provider: 'deepseek', fallbackUsed: true };
  }

  throw geminiError;
}

async function runTextWithFallback({
  systemInstruction,
  userInput,
}: {
  systemInstruction: string;
  userInput: string;
}): Promise<{ text: string; provider: 'gemini' | 'deepseek'; fallbackUsed: boolean }> {
  const ai = getGeminiClient();
  let geminiError: unknown = null;

  if (ai) {
    try {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        store: false,
        system_instruction: systemInstruction,
        input: userInput,
        generation_config: { thinking_level: 'low' },
      });
      const reply = interaction.output_text?.trim();
      if (reply) {
        return { text: reply, provider: 'gemini', fallbackUsed: false };
      }
      geminiError = new Error('Gemini returned an empty response.');
    } catch (err) {
      geminiError = err;
      if (!shouldFallbackToDeepSeek(err)) {
        throw err;
      }
    }
  } else {
    geminiError = new Error('GEMINI_API_KEY is not configured on the server.');
  }

  if (isDeepSeekConfigured()) {
    const reply = await callDeepSeek({
      systemInstruction,
      userInput,
      expectJson: false,
    });
    return { text: reply, provider: 'deepseek', fallbackUsed: true };
  }

  throw geminiError;
}

function sanitizeText(value: unknown, maxLength = 2000): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

function parseJsonSafe<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  const trimmed = raw.trim().replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    return fallback;
  }
}

function extractErrorMessage(err: unknown): { status: number; message: string } {
  if (err && typeof err === 'object') {
    const maybeStatus = (err as { status?: unknown }).status;
    const status = typeof maybeStatus === 'number' && maybeStatus >= 400 && maybeStatus < 600 ? maybeStatus : 500;
    const message =
      err instanceof Error
        ? err.message
        : 'Unable to reach the AI service right now. Please try again.';
    if (
      message.includes('API_KEY_INVALID') ||
      message.includes('Invalid API Key') ||
      message.includes('PERMISSION_DENIED') ||
      status === 403
    ) {
      return {
        status: 403,
        message: 'The AI API key could not be verified. Please check GEMINI_API_KEY in Settings > Secrets.',
      };
    }
    if (message.includes('RESOURCE_EXHAUSTED') || status === 429) {
      return {
        status: 429,
        message: 'The AI service is temporarily rate-limited. Please wait a moment and try again.',
      };
    }
    if (message.includes('NOT_FOUND') || status === 404) {
      return {
        status: 404,
        message: `Model "${MODEL_NAME}" was not found. Please verify your GEMINI_MODEL setting.`,
      };
    }
    return { status, message };
  }
  return { status: 500, message: 'Unexpected server error while contacting Gemini.' };
}

// -----------------------------------------------------------------------------
// Server-side Admin Passcode Auth (scrypt claim fallback + ADMIN_PASSCODE env)
// -----------------------------------------------------------------------------
const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const ADMIN_LOCKOUT_WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 8;

interface ClaimedAdminCredential {
  saltHex: string;
  hashHex: string;
  claimedAt: string;
}

interface AdminSession {
  tokenHash: string;
  expiresAt: number;
  mode: 'env' | 'claimed';
}

let claimedAdminCredential: ClaimedAdminCredential | null = null;
const adminSessions = new Map<string, AdminSession>();
const failedAttemptsByIp = new Map<string, { count: number; resetAt: number }>();

function getEnvAdminPasscode(): string {
  return process.env.ADMIN_PASSCODE?.trim() || '';
}

function getAdminAuthMode(): 'env' | 'claimed' | 'unclaimed' {
  if (getEnvAdminPasscode()) return 'env';
  if (claimedAdminCredential) return 'claimed';
  return 'unclaimed';
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function safeCompareStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function verifyClaimedPassword(password: string, cred: ClaimedAdminCredential): boolean {
  const salt = Buffer.from(cred.saltHex, 'hex');
  const expected = Buffer.from(cred.hashHex, 'hex');
  const derived = crypto.scryptSync(password, salt, expected.length);
  return crypto.timingSafeEqual(derived, expected);
}

function issueAdminSession(mode: 'env' | 'claimed'): string {
  const now = Date.now();
  for (const [k, s] of adminSessions.entries()) {
    if (s.expiresAt <= now) adminSessions.delete(k);
  }
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashToken(rawToken);
  adminSessions.set(tokenHash, {
    tokenHash,
    expiresAt: now + ADMIN_SESSION_TTL_MS,
    mode,
  });
  return rawToken;
}

function extractBearerToken(req: Request): string {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return '';
  return header.slice(7).trim();
}

function verifyAdminBearer(req: Request): AdminSession | null {
  const raw = extractBearerToken(req);
  if (!raw) return null;
  const session = adminSessions.get(hashToken(raw));
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    adminSessions.delete(session.tokenHash);
    return null;
  }
  // If env passcode was configured after a claimed session, require fresh login under env mode
  if (getEnvAdminPasscode() && session.mode !== 'env') {
    adminSessions.delete(session.tokenHash);
    return null;
  }
  return session;
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = failedAttemptsByIp.get(ip);
  if (!entry) return false;
  if (entry.resetAt <= now) {
    failedAttemptsByIp.delete(ip);
    return false;
  }
  return entry.count >= MAX_FAILED_ATTEMPTS;
}

function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const entry = failedAttemptsByIp.get(ip);
  if (!entry || entry.resetAt <= now) {
    failedAttemptsByIp.set(ip, { count: 1, resetAt: now + ADMIN_LOCKOUT_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function getServerSupabaseAdmin(): SupabaseClient | null {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !serviceKey || !url.startsWith('https://')) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

const FREE_TTS_TRIAL_DAYS = Math.max(
  1,
  Math.min(30, Number(process.env.FREE_TTS_TRIAL_DAYS) || 7)
);
const FREE_TTS_TRIAL_MS = FREE_TTS_TRIAL_DAYS * 24 * 60 * 60 * 1000;
const TTS_RATE_WINDOW_MS = 60 * 1000;
const MAX_TTS_REQUESTS_PER_MINUTE = 20;

const previewTrialStartsByIp = new Map<string, number>();
const ttsRequestsByKey = new Map<string, { count: number; resetAt: number }>();

function getServerSupabaseUrl(): string {
  return (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
}

function getServerSupabaseAnonClient(userBearerToken: string): SupabaseClient | null {
  const url = getServerSupabaseUrl();
  const anonKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!url || !anonKey || !url.startsWith('https://')) return null;
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: {
        Authorization: `Bearer ${userBearerToken}`,
      },
    },
  });
}

function isSupabaseServerConfigured(): boolean {
  const url = getServerSupabaseUrl();
  if (!url || !url.startsWith('https://')) return false;
  return Boolean(
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
      process.env.SUPABASE_ANON_KEY?.trim() ||
      process.env.VITE_SUPABASE_ANON_KEY?.trim()
  );
}

function checkTtsRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = ttsRequestsByKey.get(key);
  if (!entry || entry.resetAt <= now) {
    ttsRequestsByKey.set(key, { count: 1, resetAt: now + TTS_RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_TTS_REQUESTS_PER_MINUTE) {
    return false;
  }
  entry.count += 1;
  return true;
}

type TtsAccessCheck =
  | { ok: true; tier: 'admin' | 'pro' | 'trial'; rateKey: string; trialEndsAt?: string }
  | { ok: false; status: number; code: string; error: string };

async function verifyTtsAccess(req: Request): Promise<TtsAccessCheck> {
  // 1. Authenticated server admin passcode session always has access
  if (verifyAdminBearer(req)) {
    return { ok: true, tier: 'admin', rateKey: `admin:${req.ip || 'local'}` };
  }

  // 2. When Supabase is configured, strictly verify JWT and live profiles row (Pro or active free trial)
  if (isSupabaseServerConfigured()) {
    const token = extractBearerToken(req);
    if (!token) {
      return {
        ok: false,
        status: 401,
        code: 'TTS_AUTH_REQUIRED',
        error: 'Sign in with an active pass or free trial to use AI voice playback.',
      };
    }

    const adminDb = getServerSupabaseAdmin();
    const verifier = adminDb ?? getServerSupabaseAnonClient(token);
    if (!verifier) {
      return {
        ok: false,
        status: 503,
        code: 'TTS_AUTH_UNAVAILABLE',
        error: 'Could not verify account status right now.',
      };
    }

    const { data: userData, error: userErr } = await verifier.auth.getUser(token);
    if (userErr || !userData?.user?.id) {
      return {
        ok: false,
        status: 401,
        code: 'TTS_INVALID_SESSION',
        error: 'Your session has expired. Please sign in again for AI voice playback.',
      };
    }

    const userId = userData.user.id;
    const profileClient = adminDb ?? getServerSupabaseAnonClient(token);
    const { data: profile, error: profileErr } = await profileClient!
      .from('profiles')
      .select('role, access_status, access_expires_at, created_at')
      .eq('id', userId)
      .maybeSingle();

    if (profileErr || !profile) {
      return {
        ok: false,
        status: 403,
        code: 'TTS_PROFILE_MISSING',
        error: 'Account profile could not be verified for AI voice access.',
      };
    }

    if (profile.role === 'admin') {
      return { ok: true, tier: 'admin', rateKey: `user:${userId}` };
    }

    const nowMs = Date.now();
    const expiresAtMs = profile.access_expires_at
      ? new Date(profile.access_expires_at).getTime()
      : NaN;
    if (profile.access_status === 'active' && Number.isFinite(expiresAtMs) && expiresAtMs > nowMs) {
      return { ok: true, tier: 'pro', rateKey: `user:${userId}` };
    }

    const createdAtMs = profile.created_at
      ? new Date(profile.created_at).getTime()
      : new Date(userData.user.created_at || nowMs).getTime();
    const trialEndsMs = createdAtMs + FREE_TTS_TRIAL_MS;
    if (Number.isFinite(trialEndsMs) && trialEndsMs > nowMs) {
      return {
        ok: true,
        tier: 'trial',
        rateKey: `user:${userId}`,
        trialEndsAt: new Date(trialEndsMs).toISOString(),
      };
    }

    return {
      ok: false,
      status: 403,
      code: 'TTS_ACCESS_REQUIRED',
      error: 'Your free AI voice trial has ended. Activate your 90-day pass to continue using AI voices.',
    };
  }

  // 3. Preview fallback when Supabase env vars are not configured yet (server-tracked 7-day trial per IP)
  const ip = req.ip || 'unknown';
  const nowMs = Date.now();
  let startedAt = previewTrialStartsByIp.get(ip);
  if (!startedAt) {
    startedAt = nowMs;
    previewTrialStartsByIp.set(ip, startedAt);
  }
  const trialEndsMs = startedAt + FREE_TTS_TRIAL_MS;
  if (trialEndsMs <= nowMs) {
    return {
      ok: false,
      status: 403,
      code: 'TTS_ACCESS_REQUIRED',
      error: 'Your free AI voice trial has ended. Activate a pass to continue using AI voices.',
    };
  }
  return {
    ok: true,
    tier: 'trial',
    rateKey: `ip:${ip}`,
    trialEndsAt: new Date(trialEndsMs).toISOString(),
  };
}

function normalizeVoiceGender(value: unknown): VoiceGender {
  return value === 'male' ? 'male' : 'female';
}

function normalizeSpeechAccent(value: unknown): SpeechAccent {
  return value === 'en-GB' ? 'en-GB' : 'en-US';
}

function normalizeSpeechRate(value: unknown, slow: boolean): number {
  if (slow) return 0.76;
  const num = Number(value);
  if (!Number.isFinite(num)) return 1.0;
  return Math.min(1.5, Math.max(0.5, num));
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      ttsConfigured: isTtsConfigured(),
      deepseekConfigured: isDeepSeekConfigured(),
      adminPasscodeMode: getAdminAuthMode(),
      model: MODEL_NAME,
      ttsModel: TTS_MODEL,
      fallbackModel: DEEPSEEK_MODEL,
    });
  });

  app.get('/api/admin/auth/status', (req: Request, res: Response) => {
    const mode = getAdminAuthMode();
    const session = verifyAdminBearer(req);
    return res.json({
      mode,
      authenticated: Boolean(session),
      supabaseServiceConfigured: Boolean(getServerSupabaseAdmin()),
    });
  });

  // One-time first-run admin claim route when ADMIN_PASSCODE env secret is unset
  app.post('/api/admin/auth/claim', (req: Request, res: Response) => {
    if (getEnvAdminPasscode()) {
      return res.status(409).json({
        error: 'An admin passcode is already configured via Settings > Secrets.',
      });
    }
    if (claimedAdminCredential) {
      return res.status(409).json({
        error: 'The first-run admin password has already been claimed. Please sign in with it.',
      });
    }

    const password = sanitizeText(req.body?.password, 200);
    if (password.length < 8) {
      return res.status(400).json({ error: 'Choose an admin password with at least 8 characters.' });
    }

    const salt = crypto.randomBytes(16);
    const hash = crypto.scryptSync(password, salt, 64);
    claimedAdminCredential = {
      saltHex: salt.toString('hex'),
      hashHex: hash.toString('hex'),
      claimedAt: new Date().toISOString(),
    };

    const token = issueAdminSession('claimed');
    return res.status(201).json({
      token,
      mode: 'claimed',
      supabaseServiceConfigured: Boolean(getServerSupabaseAdmin()),
    });
  });

  app.post('/api/admin/auth/login', (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(ip)) {
      return res.status(429).json({
        error: 'Too many failed attempts. Please wait a few minutes and try again.',
      });
    }

    const password = typeof req.body?.password === 'string' ? req.body.password.slice(0, 200) : '';
    if (!password) {
      return res.status(400).json({ error: 'Please enter the admin password.' });
    }

    const envPasscode = getEnvAdminPasscode();
    if (envPasscode) {
      if (!safeCompareStrings(password, envPasscode)) {
        recordFailedAttempt(ip);
        return res.status(401).json({ error: 'Incorrect admin password.' });
      }
      failedAttemptsByIp.delete(ip);
      const token = issueAdminSession('env');
      return res.json({
        token,
        mode: 'env',
        supabaseServiceConfigured: Boolean(getServerSupabaseAdmin()),
      });
    }

    if (!claimedAdminCredential) {
      return res.status(409).json({
        error: 'No admin password is set yet. Use the first-run setup form to claim it.',
        needsClaim: true,
      });
    }

    if (!verifyClaimedPassword(password, claimedAdminCredential)) {
      recordFailedAttempt(ip);
      return res.status(401).json({ error: 'Incorrect admin password.' });
    }

    failedAttemptsByIp.delete(ip);
    const token = issueAdminSession('claimed');
    return res.json({
      token,
      mode: 'claimed',
      supabaseServiceConfigured: Boolean(getServerSupabaseAdmin()),
    });
  });

  app.post('/api/admin/auth/logout', (req: Request, res: Response) => {
    const raw = extractBearerToken(req);
    if (raw) {
      adminSessions.delete(hashToken(raw));
    }
    return res.json({ ok: true });
  });

  app.get('/api/admin/payment-requests', async (req: Request, res: Response) => {
    if (!verifyAdminBearer(req)) {
      return res.status(401).json({ error: 'Valid admin session required.' });
    }
    const adminDb = getServerSupabaseAdmin();
    if (!adminDb) {
      return res.json({
        items: [],
        supabaseServiceConfigured: false,
        notice:
          'To load and approve Supabase receipts in passcode-only mode, add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Settings > Secrets, or sign in with a Supabase account whose profiles.role is admin.',
      });
    }
    const { data, error } = await adminDb
      .from('payment_requests')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      return res.status(502).json({ error: error.message });
    }
    return res.json({ items: data ?? [], supabaseServiceConfigured: true });
  });

  app.post('/api/admin/payment-requests/:id/approve', async (req: Request, res: Response) => {
    if (!verifyAdminBearer(req)) {
      return res.status(401).json({ error: 'Valid admin session required.' });
    }
    const requestId = sanitizeText(req.params.id, 80);
    if (!/^[0-9a-f-]{36}$/i.test(requestId)) {
      return res.status(400).json({ error: 'Invalid payment request ID.' });
    }
    const adminDb = getServerSupabaseAdmin();
    if (!adminDb) {
      return res.status(503).json({
        error: 'Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Settings > Secrets to approve receipts via passcode login.',
      });
    }

    const { data: reqRow, error: fetchErr } = await adminDb
      .from('payment_requests')
      .select('*')
      .eq('id', requestId)
      .maybeSingle();
    if (fetchErr || !reqRow) {
      return res.status(404).json({ error: 'Payment request not found.' });
    }
    if (reqRow.status !== 'pending') {
      return res.status(409).json({ error: `Payment request is already ${reqRow.status}.` });
    }

    const nowIso = new Date().toISOString();
    const expiresIso = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();

    const { data: updatedReq, error: updateReqErr } = await adminDb
      .from('payment_requests')
      .update({ status: 'approved', reviewed_at: nowIso, updated_at: nowIso })
      .eq('id', requestId)
      .eq('status', 'pending')
      .select('*')
      .single();
    if (updateReqErr || !updatedReq) {
      return res.status(409).json({ error: updateReqErr?.message || 'Could not approve request.' });
    }

    const { error: updateProfErr } = await adminDb
      .from('profiles')
      .update({
        access_status: 'active',
        access_expires_at: expiresIso,
        updated_at: nowIso,
      })
      .eq('id', reqRow.user_id);
    if (updateProfErr) {
      return res.status(502).json({ error: updateProfErr.message });
    }
    return res.json({ item: updatedReq });
  });

  app.post('/api/admin/payment-requests/:id/reject', async (req: Request, res: Response) => {
    if (!verifyAdminBearer(req)) {
      return res.status(401).json({ error: 'Valid admin session required.' });
    }
    const requestId = sanitizeText(req.params.id, 80);
    if (!/^[0-9a-f-]{36}$/i.test(requestId)) {
      return res.status(400).json({ error: 'Invalid payment request ID.' });
    }
    const reason = sanitizeText(req.body?.reason, 300) || null;
    const adminDb = getServerSupabaseAdmin();
    if (!adminDb) {
      return res.status(503).json({
        error: 'Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Settings > Secrets to reject receipts via passcode login.',
      });
    }

    const nowIso = new Date().toISOString();
    const { data: updatedReq, error } = await adminDb
      .from('payment_requests')
      .update({
        status: 'rejected',
        admin_note: reason,
        reviewed_at: nowIso,
        updated_at: nowIso,
      })
      .eq('id', requestId)
      .eq('status', 'pending')
      .select('*')
      .single();
    if (error || !updatedReq) {
      return res.status(409).json({ error: error?.message || 'Could not reject request.' });
    }

    // Mark profile rejected only if they do not have active non-expired access
    const { data: prof } = await adminDb
      .from('profiles')
      .select('access_status, access_expires_at')
      .eq('id', updatedReq.user_id)
      .maybeSingle();
    const hasValidActive =
      prof?.access_status === 'active' &&
      prof?.access_expires_at &&
      new Date(prof.access_expires_at).getTime() > Date.now();
    if (!hasValidActive) {
      await adminDb
        .from('profiles')
        .update({ access_status: 'rejected', updated_at: nowIso })
        .eq('id', updatedReq.user_id);
    }

    return res.json({ item: updatedReq });
  });

  app.get('/api/admin/receipts/signed-url', async (req: Request, res: Response) => {
    if (!verifyAdminBearer(req)) {
      return res.status(401).json({ error: 'Valid admin session required.' });
    }
    const pathParam = sanitizeText(req.query.path, 300);
    if (!pathParam || pathParam.includes('..')) {
      return res.status(400).json({ error: 'Invalid receipt path.' });
    }
    const adminDb = getServerSupabaseAdmin();
    if (!adminDb) {
      return res.status(503).json({ error: 'Supabase service role is not configured on the server.' });
    }
    const { data, error } = await adminDb.storage.from('receipts').createSignedUrl(pathParam, 300);
    if (error || !data?.signedUrl) {
      return res.status(404).json({ error: 'Could not generate signed URL.' });
    }
    return res.json({ url: data.signedUrl });
  });

  app.post('/api/gemini/placement', async (req: Request, res: Response) => {
    if (!getGeminiClient() && !isDeepSeekConfigured()) {
      return res.status(503).json({
        error: 'Neither GEMINI_API_KEY nor DEEPSEEK_API_KEY is configured on the server. Add them in Settings > Secrets.',
      });
    }

    const promptText = sanitizeText(req.body?.prompt, 400);
    const responseText = sanitizeText(req.body?.response, 1500);
    const mcqLevel = sanitizeText(req.body?.mcqLevel, 10) || 'A2';

    if (responseText.length < 10) {
      return res.status(400).json({ error: 'Please write or speak at least a short sentence for evaluation.' });
    }

    try {
      const result = await runJsonWithFallback<Record<string, unknown>>({
        systemInstruction:
          'You are a warm, rigorous CEFR English placement assessor. Evaluate the learner response accurately for CEFR level (A1, A2, B1, B2, or C1) based on grammar control, vocabulary range, cohesion, and clarity. Keep feedback concise, encouraging, and practical.',
        userInput: `Placement prompt: "${promptText}"\nLearner MCQ baseline level: ${mcqLevel}\nLearner response:\n"""\n${responseText}\n"""`,
        schema: {
          type: 'object',
          properties: {
            cefrEstimate: { type: 'string', enum: ['A1', 'A2', 'B1', 'B2', 'C1'] },
            score: { type: 'integer', minimum: 0, maximum: 100 },
            strengths: { type: 'array', items: { type: 'string' } },
            improvements: { type: 'array', items: { type: 'string' } },
            summary: { type: 'string' },
          },
          required: ['cefrEstimate', 'score', 'strengths', 'improvements', 'summary'],
        },
      });
      return res.json({
        ...result.data,
        provider: result.provider,
        fallbackUsed: result.fallbackUsed,
      });
    } catch (err) {
      const { status, message } = extractErrorMessage(err);
      return res.status(status).json({ error: message });
    }
  });

  app.post('/api/gemini/writing', async (req: Request, res: Response) => {
    if (!getGeminiClient() && !isDeepSeekConfigured()) {
      return res.status(503).json({
        error: 'Neither GEMINI_API_KEY nor DEEPSEEK_API_KEY is configured on the server. Add them in Settings > Secrets.',
      });
    }

    const level = sanitizeText(req.body?.level, 10) || 'B1';
    const day = Number(req.body?.day) || 1;
    const promptText = sanitizeText(req.body?.prompt, 500);
    const learnerText = sanitizeText(req.body?.text, 2500);

    if (learnerText.length < 8) {
      return res.status(400).json({ error: 'Please write at least a full sentence before requesting feedback.' });
    }

    try {
      const result = await runJsonWithFallback<Record<string, unknown>>({
        systemInstruction: `You are an encouraging English writing coach for a CEFR ${level} learner on Day ${day} of a 90-day English program. Provide crisp, concrete, gentle feedback on grammar, clarity, tone, and offer a natural upgraded version matching their target level.`,
        userInput: `Daily writing prompt: "${promptText}"\nLearner submission:\n"""\n${learnerText}\n"""`,
        schema: {
          type: 'object',
          properties: {
            clarityScore: { type: 'integer', minimum: 0, maximum: 100 },
            grammarNotes: { type: 'array', items: { type: 'string' } },
            toneFeedback: { type: 'string' },
            correctedVersion: { type: 'string' },
            upgradedPhrasing: { type: 'string' },
            summary: { type: 'string' },
          },
          required: [
            'clarityScore',
            'grammarNotes',
            'toneFeedback',
            'correctedVersion',
            'upgradedPhrasing',
            'summary',
          ],
        },
      });
      return res.json({
        ...result.data,
        provider: result.provider,
        fallbackUsed: result.fallbackUsed,
      });
    } catch (err) {
      const { status, message } = extractErrorMessage(err);
      return res.status(status).json({ error: message });
    }
  });

  app.post('/api/gemini/speaking', async (req: Request, res: Response) => {
    if (!getGeminiClient() && !isDeepSeekConfigured()) {
      return res.status(503).json({
        error: 'Neither GEMINI_API_KEY nor DEEPSEEK_API_KEY is configured on the server. Add them in Settings > Secrets.',
      });
    }

    const level = sanitizeText(req.body?.level, 10) || 'B1';
    const scenario = sanitizeText(req.body?.scenario, 500);
    const transcript = sanitizeText(req.body?.transcript, 2000);

    if (transcript.length < 5) {
      return res.status(400).json({ error: 'Record or type a short spoken response first.' });
    }

    try {
      const result = await runJsonWithFallback<Record<string, unknown>>({
        systemInstruction: `You are a friendly English speaking and fluency coach working with a CEFR ${level} learner. Evaluate the spoken transcript warmly, focus on spoken naturalness, rhythm, connectors, and confidence rather than minor punctuation.`,
        userInput: `Roleplay scenario: "${scenario}"\nSpoken transcript:\n"""\n${transcript}\n"""`,
        schema: {
          type: 'object',
          properties: {
            fluencyScore: { type: 'integer', minimum: 0, maximum: 100 },
            fluencyTips: { type: 'array', items: { type: 'string' } },
            naturalUpgrade: { type: 'string' },
            keyPhrases: { type: 'array', items: { type: 'string' } },
            encouragement: { type: 'string' },
          },
          required: ['fluencyScore', 'fluencyTips', 'naturalUpgrade', 'keyPhrases', 'encouragement'],
        },
      });
      return res.json({
        ...result.data,
        provider: result.provider,
        fallbackUsed: result.fallbackUsed,
      });
    } catch (err) {
      const { status, message } = extractErrorMessage(err);
      return res.status(status).json({ error: message });
    }
  });

  app.post('/api/gemini/tutor', async (req: Request, res: Response) => {
    if (!getGeminiClient() && !isDeepSeekConfigured()) {
      return res.status(503).json({
        error: 'Neither GEMINI_API_KEY nor DEEPSEEK_API_KEY is configured on the server. Add them in Settings > Secrets.',
      });
    }

    const level = sanitizeText(req.body?.level, 10) || 'A2';
    const day = Math.min(90, Math.max(1, Number(req.body?.day) || 1));
    const phase = sanitizeText(req.body?.phase, 60) || 'Foundation';
    const topic = sanitizeText(req.body?.topic, 200) || 'Core English Practice';
    const message = sanitizeText(req.body?.message, 1500);
    const historyRaw = Array.isArray(req.body?.history) ? req.body.history.slice(-10) : [];

    if (!message) {
      return res.status(400).json({ error: 'Please enter a message for your AI Tutor.' });
    }

    const transcript = historyRaw
      .map((item: unknown) => {
        if (!item || typeof item !== 'object') return '';
        const role = (item as { role?: unknown }).role === 'assistant' ? 'Tutor' : 'Learner';
        const content = sanitizeText((item as { content?: unknown }).content, 800);
        return content ? `${role}: ${content}` : '';
      })
      .filter(Boolean)
      .join('\n');

    const systemInstruction = [
      'You are Cadence AI Tutor, a calm, supportive, expert English teacher inside a 90-day program.',
      `Current learner context: Day ${day} of 90, Phase "${phase}", CEFR Level ${level}, Today's topic: "${topic}".`,
      'Explain grammar and vocabulary in simple, plain English matched to the learner CEFR level.',
      'Gently correct mistakes by showing: (1) Your sentence, (2) More natural version, (3) Short 1-line reason.',
      'When asked for extra exercises, give 2-3 short interactive mini-questions without revealing answers immediately.',
      'Keep replies crisp, well-structured, and mobile-friendly (under 180 words unless creating a multi-question drill). Avoid markdown spam or excessive emojis.',
    ].join(' ');

    try {
      const promptInput = transcript
        ? `Recent conversation:\n${transcript}\n\nLearner: ${message}\nTutor:`
        : `Learner: ${message}\nTutor:`;

      const result = await runTextWithFallback({
        systemInstruction,
        userInput: promptInput,
      });

      return res.json({
        reply: result.text,
        provider: result.provider,
        fallbackUsed: result.fallbackUsed,
      });
    } catch (err) {
      const { status, message: errMsg } = extractErrorMessage(err);
      return res.status(status).json({ error: errMsg });
    }
  });

  app.post('/api/gemini/roadmap', async (req: Request, res: Response) => {
    if (!getGeminiClient() && !isDeepSeekConfigured()) {
      return res.status(503).json({
        error: 'Neither GEMINI_API_KEY nor DEEPSEEK_API_KEY is configured on the server. Add them in Settings > Secrets.',
      });
    }

    const allowedLevels = ['A1', 'A2', 'B1', 'B2', 'C1'];
    const rawLevel = sanitizeText(req.body?.level, 5).toUpperCase();
    const level = allowedLevels.includes(rawLevel) ? rawLevel : 'A2';
    const dailyGoalMinutes = [10, 20, 30].includes(Number(req.body?.dailyGoalMinutes))
      ? Number(req.body.dailyGoalMinutes)
      : 20;
    const goals =
      sanitizeText(req.body?.goals, 500) ||
      'Build confident everyday speaking, listening, and accurate grammar.';
    const strengths = Array.isArray(req.body?.strengths)
      ? req.body.strengths.map((s: unknown) => sanitizeText(s, 120)).filter(Boolean).slice(0, 6)
      : [];
    const weakAreas = Array.isArray(req.body?.weakAreas)
      ? req.body.weakAreas.map((s: unknown) => sanitizeText(s, 120)).filter(Boolean).slice(0, 6)
      : [];
    const writingSummary = sanitizeText(req.body?.writingSummary, 400);

    try {
      const result = await runJsonWithFallback<{
        summary?: string;
        weekThemes?: Array<{ week: number; title: string }>;
        days?: Array<{
          day: number;
          title: string;
          focus: string;
          grammarTopic: string;
          resourceId: string;
          estimatedMinutes?: number;
        }>;
      }>({
        systemInstruction: [
          'You are an expert English curriculum designer creating a personalized 90-day English roadmap.',
          'Generate EXACTLY 12 week themes (week 1 to 12) and ALL 90 days (day 1 to 90).',
          'Group days into: Days 1-30 Foundation (core grammar, parts of speech, essential vocabulary, sentence structure), Days 31-60 Fluency (everyday conversation, active listening, phrasal verbs, confident speaking), Days 61-90 Mastery (nuance, idioms, professional communication, accent refinement).',
          'Tailor topics, examples, and pacing strongly to the learner CEFR level, weak areas, strengths, and stated goals.',
          'Keep every day title concise (3-6 words), focus concise (6-12 words), and grammarTopic concise (2-6 words) so the entire 90-day JSON is crisp and complete.',
          `Assign every day a resourceId strictly from this curated YouTube/TikTok list: ${RESOURCE_CATALOG_SUMMARY}.`,
        ].join(' '),
        userInput: [
          `Learner CEFR level: ${level}`,
          `Daily study goal: ${dailyGoalMinutes} minutes/day`,
          `Learner strengths: ${strengths.length > 0 ? strengths.join(', ') : 'Motivated to start'}`,
          `Priority weak areas: ${weakAreas.length > 0 ? weakAreas.join(', ') : 'Balanced practice'}`,
          `90-day personal goal: ${goals}`,
          writingSummary ? `Placement writing summary: ${writingSummary}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
        schema: {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            weekThemes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  week: { type: 'integer', minimum: 1, maximum: 12 },
                  title: { type: 'string' },
                },
                required: ['week', 'title'],
              },
            },
            days: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  day: { type: 'integer', minimum: 1, maximum: 90 },
                  title: { type: 'string' },
                  focus: { type: 'string' },
                  grammarTopic: { type: 'string' },
                  resourceId: {
                    type: 'string',
                    enum: Array.from(VALID_RESOURCE_IDS),
                  },
                  estimatedMinutes: { type: 'integer', minimum: 10, maximum: 45 },
                },
                required: ['day', 'title', 'focus', 'grammarTopic', 'resourceId'],
              },
            },
          },
          required: ['summary', 'weekThemes', 'days'],
        },
      });

      const phaseForDay = (day: number): 'foundation' | 'fluency' | 'mastery' => {
        if (day <= 30) return 'foundation';
        if (day <= 60) return 'fluency';
        return 'mastery';
      };

      const weekForDay = (day: number): number => {
        if (day <= 30) return Math.min(4, Math.ceil(day / 7.5));
        if (day <= 60) return 4 + Math.min(4, Math.ceil((day - 30) / 7.5));
        return 8 + Math.min(4, Math.ceil((day - 60) / 7.5));
      };

      const levelForDay = (day: number): string => {
        const order = ['A1', 'A2', 'B1', 'B2', 'C1'];
        const startIdx = Math.max(0, order.indexOf(level));
        const shift = day <= 30 ? 0 : day <= 60 ? 1 : 2;
        return order[Math.min(4, startIdx + shift)] || level;
      };

      const weekThemes: Record<number, { title: string; phase: 'foundation' | 'fluency' | 'mastery' }> = {};
      if (Array.isArray(result.data.weekThemes)) {
        for (const wt of result.data.weekThemes) {
          const w = Number(wt?.week);
          const title = sanitizeText(wt?.title, 90);
          if (w >= 1 && w <= 12 && title) {
            const phase = w <= 4 ? 'foundation' : w <= 8 ? 'fluency' : 'mastery';
            weekThemes[w] = { title, phase };
          }
        }
      }

      const rawDays = Array.isArray(result.data.days) ? result.data.days : [];
      const days = rawDays
        .map((d) => {
          const dayNum = Math.round(Number(d?.day));
          if (!Number.isFinite(dayNum) || dayNum < 1 || dayNum > 90) return null;
          const resourceId = VALID_RESOURCE_IDS.has(String(d?.resourceId))
            ? String(d.resourceId)
            : 'res-1';
          const est = Number(d?.estimatedMinutes);
          return {
            day: dayNum,
            week: weekForDay(dayNum),
            phase: phaseForDay(dayNum),
            title: sanitizeText(d?.title, 90) || `Day ${dayNum} Practice`,
            focus: sanitizeText(d?.focus, 180) || 'Tailored daily English skill practice',
            cefrTarget: levelForDay(dayNum),
            grammarTopic: sanitizeText(d?.grammarTopic, 90) || 'Core Language Focus',
            estimatedMinutes:
              Number.isFinite(est) && est >= 10 && est <= 45 ? Math.round(est) : dailyGoalMinutes,
            xpReward: 50,
            resourceId,
          };
        })
        .filter((item): item is NonNullable<typeof item> => Boolean(item))
        .sort((a, b) => a.day - b.day);

      return res.json({
        roadmap: {
          summary:
            sanitizeText(result.data.summary, 420) ||
            `A tailored 90-day ${level} English plan focused on ${weakAreas.join(', ') || 'balanced fluency'} to help you reach your goal.`,
          strengths,
          weakAreas,
          goals,
          weekThemes,
          days,
          generatedAt: new Date().toISOString(),
          provider: result.provider,
          fallbackUsed: result.fallbackUsed,
        },
        provider: result.provider,
        fallbackUsed: result.fallbackUsed,
      });
    } catch (err) {
      const { status, message: errMsg } = extractErrorMessage(err);
      return res.status(status).json({ error: errMsg });
    }
  });

  // ---------------------------------------------------------------------------
  // Server-side AI TTS (gemini-3.8-flash-lite-tts: Charon male / Kore female)
  // Gated to Pro/active pass members, admins, or Free users with trial time left
  // ---------------------------------------------------------------------------
  app.post('/api/ai/tts', async (req: Request, res: Response) => {
    const access = await verifyTtsAccess(req);
    if (!access.ok) {
      return res.status(access.status).json({
        error: access.error,
        code: access.code,
        fallbackRecommended: true,
      });
    }

    if (!checkTtsRateLimit(access.rateKey)) {
      return res.status(429).json({
        error: 'Too many voice requests. Please wait a moment and try again.',
        code: 'TTS_RATE_LIMITED',
        fallbackRecommended: true,
      });
    }

    if (!isTtsConfigured()) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server. Using device speech instead.',
        code: 'TTS_NOT_CONFIGURED',
        fallbackRecommended: true,
      });
    }

    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!rawText) {
      return res.status(400).json({ error: 'Please provide text to synthesize.' });
    }

    const gender = normalizeVoiceGender(req.body?.gender);
    const accent = normalizeSpeechAccent(req.body?.accent);
    const slow = Boolean(req.body?.slow);
    const rate = normalizeSpeechRate(req.body?.rate, slow);
    const style = sanitizeText(req.body?.style, 160) || undefined;

    try {
      const result = await synthesizeSpeech({
        text: rawText.slice(0, MAX_TTS_CHARS + 1), // let synthesizeSpeech mark `truncated` accurately
        gender,
        accent,
        rate,
        slow,
        style,
      });
      return res.json({
        ...result,
        tier: access.tier,
        ...(access.trialEndsAt ? { trialEndsAt: access.trialEndsAt } : {}),
      });
    } catch (err) {
      const { status, message: errMsg } = extractErrorMessage(err);
      return res.status(status).json({
        error: errMsg,
        fallbackRecommended: true,
      });
    }
  });

  app.post('/api/coach/voice-preview', async (req: Request, res: Response) => {
    const access = await verifyTtsAccess(req);
    if (!access.ok) {
      return res.status(access.status).json({
        error: access.error,
        code: access.code,
        fallbackRecommended: true,
      });
    }

    if (!checkTtsRateLimit(access.rateKey)) {
      return res.status(429).json({
        error: 'Too many voice preview requests. Please wait a moment and try again.',
        code: 'TTS_RATE_LIMITED',
        fallbackRecommended: true,
      });
    }

    if (!isTtsConfigured()) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server. Using device speech instead.',
        code: 'TTS_NOT_CONFIGURED',
        fallbackRecommended: true,
      });
    }

    const gender = normalizeVoiceGender(req.body?.gender);
    const accent = normalizeSpeechAccent(req.body?.accent);
    const slow = Boolean(req.body?.slow);
    const rate = normalizeSpeechRate(req.body?.rate, slow);
    const customSample = sanitizeText(req.body?.sampleText, 240);
    const sampleText =
      customSample ||
      (gender === 'male'
        ? "Hi, I'm Charon, your English coach. Let's practice speaking clearly and confidently today."
        : "Hi, I'm Kore, your English coach. Let's practice speaking clearly and confidently today.");

    try {
      const result = await synthesizeSpeech({
        text: sampleText,
        gender,
        accent,
        rate,
        slow,
        style: 'Friendly, confident English coach greeting a learner',
      });
      return res.json({
        ...result,
        tier: access.tier,
        ...(access.trialEndsAt ? { trialEndsAt: access.trialEndsAt } : {}),
      });
    } catch (err) {
      const { status, message: errMsg } = extractErrorMessage(err);
      return res.status(status).json({
        error: errMsg,
        fallbackRecommended: true,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Cadence server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
