export const DEFAULT_WAKE_WORD = 'Hey Gemi';

export const WAKE_WORD_PRESETS: ReadonlyArray<string> = [
  'Hey Gemi',
  'OK Gemi',
  'Hey Nova',
  'Hey Jarvis',
  'Hi Assistant',
];

const STORAGE_WAKE_WORD_KEY = 'gemi_wake_word';
const STORAGE_WAKE_WORD_ENABLED_KEY = 'gemi_wake_word_enabled';

export interface WakeWordSettings {
  wakeWord: string;
  enabled: boolean;
}

export function sanitizeWakeWord(raw: string): string {
  const cleaned = (raw || '')
    .replace(/[^\p{L}\p{N}\s'-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 32);
  return cleaned;
}

export function validateWakeWord(raw: string): { valid: boolean; cleaned: string; error?: string } {
  const cleaned = sanitizeWakeWord(raw);
  if (cleaned.length < 2) {
    return {
      valid: false,
      cleaned,
      error: 'Wake word must be at least 2 characters.',
    };
  }
  if (cleaned.length > 32) {
    return {
      valid: false,
      cleaned: cleaned.slice(0, 32),
      error: 'Wake word must be 32 characters or fewer.',
    };
  }
  return { valid: true, cleaned };
}

export function loadLocalWakeWordSettings(): WakeWordSettings {
  if (typeof window === 'undefined') {
    return { wakeWord: DEFAULT_WAKE_WORD, enabled: false };
  }
  try {
    const storedWord = localStorage.getItem(STORAGE_WAKE_WORD_KEY);
    const storedEnabled = localStorage.getItem(STORAGE_WAKE_WORD_ENABLED_KEY);
    const cleaned = storedWord ? sanitizeWakeWord(storedWord) : '';
    return {
      wakeWord: cleaned.length >= 2 ? cleaned : DEFAULT_WAKE_WORD,
      enabled: storedEnabled === 'true',
    };
  } catch {
    return { wakeWord: DEFAULT_WAKE_WORD, enabled: false };
  }
}

export function saveLocalWakeWordSettings(settings: WakeWordSettings): void {
  if (typeof window === 'undefined') return;
  try {
    const cleaned = sanitizeWakeWord(settings.wakeWord);
    localStorage.setItem(
      STORAGE_WAKE_WORD_KEY,
      cleaned.length >= 2 ? cleaned : DEFAULT_WAKE_WORD
    );
    localStorage.setItem(STORAGE_WAKE_WORD_ENABLED_KEY, settings.enabled ? 'true' : 'false');
  } catch {
    // Ignore storage quota errors
  }
}

function normalizeForMatch(text: string): string {
  return (text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export interface WakeWordMatchResult {
  matched: boolean;
  commandAfterWakeWord: string;
}

/**
 * Checks whether a live speech transcript contains the user's configured wake word,
 * returning any spoken command that follows it so voice dialogue can respond immediately.
 */
export function matchWakeWord(transcript: string, wakeWord: string): WakeWordMatchResult {
  const normalizedTranscript = normalizeForMatch(transcript);
  const normalizedWake = normalizeForMatch(wakeWord || DEFAULT_WAKE_WORD);
  if (!normalizedTranscript || normalizedWake.length < 2) {
    return { matched: false, commandAfterWakeWord: '' };
  }

  const candidates = [normalizedWake];
  // Common speech-to-text phonetic variants when using "gemi"
  if (normalizedWake.includes('gemi')) {
    candidates.push(
      normalizedWake.replace(/\bgemi\b/g, 'gemmy'),
      normalizedWake.replace(/\bgemi\b/g, 'jemmy'),
      normalizedWake.replace(/\bgemi\b/g, 'gemini'),
      normalizedWake.replace(/\bgemi\b/g, 'jimmy')
    );
  }
  if (normalizedWake.startsWith('ok ')) {
    candidates.push(normalizedWake.replace(/^ok\s+/, 'okay '));
  } else if (normalizedWake.startsWith('okay ')) {
    candidates.push(normalizedWake.replace(/^okay\s+/, 'ok '));
  }

  for (const phrase of candidates) {
    const pattern = new RegExp(`(?:^|\\s)${escapeRegExp(phrase)}(?:\\s+(.*))?$`, 'i');
    const match = normalizedTranscript.match(pattern);
    if (match) {
      const command = (match[1] || '').trim();
      return { matched: true, commandAfterWakeWord: command };
    }
  }

  return { matched: false, commandAfterWakeWord: '' };
}
