import fs from 'fs';
import os from 'os';
import path from 'path';

export interface ServerAiSettings {
  provider: 'gemini' | 'openai';
  geminiApiKey?: string;
  geminiModel?: string;
  openaiApiKey?: string;
  openaiModel?: string;
}

const SETTINGS_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'smart-phone-data')
  : path.join(process.cwd(), 'data');
const AI_SETTINGS_PATH = path.join(SETTINGS_DIR, '.ai-settings.json');

export function readServerAiSettings(): ServerAiSettings {
  try {
    if (fs.existsSync(AI_SETTINGS_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(AI_SETTINGS_PATH, 'utf8')) as Partial<ServerAiSettings>;
      return {
        provider: parsed.provider === 'openai' ? 'openai' : 'gemini',
        geminiApiKey: parsed.geminiApiKey || '',
        geminiModel: parsed.geminiModel || 'gemini-2.5-flash',
        openaiApiKey: parsed.openaiApiKey || '',
        openaiModel: parsed.openaiModel || 'gpt-4o-mini',
      };
    }
  } catch { /* ignore */ }
  return {
    provider: process.env.AI_PROVIDER === 'openai' ? 'openai' : 'gemini',
    geminiApiKey: '',
    geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    openaiApiKey: '',
    openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  };
}

export function writeServerAiSettings(patch: Partial<ServerAiSettings>): ServerAiSettings {
  if (!fs.existsSync(SETTINGS_DIR)) fs.mkdirSync(SETTINGS_DIR, { recursive: true });
  const cur = readServerAiSettings();
  const next: ServerAiSettings = {
    provider: patch.provider === 'openai' ? 'openai' : patch.provider === 'gemini' ? 'gemini' : cur.provider,
    geminiApiKey: patch.geminiApiKey !== undefined ? patch.geminiApiKey : cur.geminiApiKey,
    geminiModel: patch.geminiModel !== undefined ? patch.geminiModel : cur.geminiModel,
    openaiApiKey: patch.openaiApiKey !== undefined ? patch.openaiApiKey : cur.openaiApiKey,
    openaiModel: patch.openaiModel !== undefined ? patch.openaiModel : cur.openaiModel,
  };
  fs.writeFileSync(AI_SETTINGS_PATH, JSON.stringify(next, null, 2), 'utf8');
  return next;
}

export function maskSecret(s: string): string {
  if (!s) return '';
  if (s.length <= 8) return '••••••••';
  return `${s.slice(0, 4)}••••••••${s.slice(-4)}`;
}

export function resolveActiveAiConfig() {
  const saved = readServerAiSettings();
  const geminiKey = (process.env.GEMINI_API_KEY || saved.geminiApiKey || '').trim();
  const openaiKey = (process.env.OPENAI_API_KEY || saved.openaiApiKey || '').trim();
  const geminiModel = (saved.geminiModel || process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
  const openaiModel = (saved.openaiModel || process.env.OPENAI_MODEL || 'gpt-4o-mini').trim();
  const provider: 'gemini' | 'openai' =
    saved.provider === 'openai' && openaiKey ? 'openai' : geminiKey ? 'gemini' : openaiKey ? 'openai' : saved.provider;

  return {
    provider,
    geminiKey,
    geminiModel,
    openaiKey,
    openaiModel,
    hasLiveKey: Boolean(geminiKey || openaiKey),
    publicSummary: {
      provider,
      hasLiveKey: Boolean(geminiKey || openaiKey),
      geminiConfigured: Boolean(geminiKey),
      geminiMasked: maskSecret(geminiKey),
      geminiModel,
      openaiConfigured: Boolean(openaiKey),
      openaiMasked: maskSecret(openaiKey),
      openaiModel,
    },
  };
}
