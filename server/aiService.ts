import 'dotenv/config';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import dns from 'node:dns';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { providerManager } from './providerManager.ts';
import { getGeneratedImagesDir } from './runtimePaths.ts';
import type { ProviderId } from '../src/types/index.ts';

try {
  dns.setDefaultResultOrder('ipv4first');
} catch {
  // Ignore if unsupported
}

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_FAST_MODEL = 'qwen/qwen3.8-27b';
const GROQ_SMART_MODEL = 'openai/gpt-oss-120b';
const GROQ_BACKUP_MODEL = 'openai/gpt-oss-20b';

let aiInstance: GoogleGenAI | null = null;

function getAI(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!aiInstance) {
    aiInstance = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiInstance;
}

function getGroqApiKey(): string {
  return (process.env.GROQ_API_KEY || '').trim();
}

// Pre-warm SDK client & upstream TLS sockets on startup for instant first-token latency
if (process.env.GEMINI_API_KEY) {
  getAI();
  fetch('https://generativelanguage.googleapis.com/', {
    method: 'HEAD',
    signal: AbortSignal.timeout(4000),
  }).catch(() => {});
}
if (getGroqApiKey()) {
  fetch('https://api.groq.com/', {
    method: 'HEAD',
    signal: AbortSignal.timeout(4000),
  }).catch(() => {});
}

export interface GenerationResult {
  text: string;
  inputTokens: number;
  outputTokens: number;
  citations?: { title: string; url: string; snippet: string }[];
  modelUsed: string;
}

export interface FriendlyAIError {
  isFriendlyError: true;
  code: string;
  title: string;
  message: string;
  canRetry: boolean;
  suggestModelSwitch: boolean;
  currentModel: string;
}

// Convert provider/HTTP exceptions into human-friendly explanations
export function formatFriendlyError(error: unknown, model: string): FriendlyAIError {
  const errStr = error instanceof Error ? error.message : String(error);
  const lower = errStr.toLowerCase();

  if (lower.includes('429') || lower.includes('quota') || lower.includes('resource_exhausted')) {
    return {
      isFriendlyError: true,
      code: 'RATE_LIMITED',
      title: 'Gemi AI is temporarily busy',
      message: "Gemi AI couldn't generate a response right now due to high server volume. Please try again in a moment.",
      canRetry: true,
      suggestModelSwitch: false,
      currentModel: model,
    };
  }

  if (
    lower.includes('503') ||
    lower.includes('502') ||
    lower.includes('unavailable') ||
    lower.includes('overloaded') ||
    lower.includes('high demand')
  ) {
    return {
      isFriendlyError: true,
      code: 'SERVICE_UNAVAILABLE',
      title: 'Gemi AI is busy',
      message: "Gemi AI couldn't generate a response right now. Please try again in a moment.",
      canRetry: true,
      suggestModelSwitch: false,
      currentModel: model,
    };
  }

  if (lower.includes('timeout') || lower.includes('408') || lower.includes('deadline')) {
    return {
      isFriendlyError: true,
      code: 'TIMEOUT',
      title: 'Request timed out',
      message: 'Gemi AI took longer than expected to process your request. Please try again.',
      canRetry: true,
      suggestModelSwitch: false,
      currentModel: model,
    };
  }

  if (lower.includes('401') || lower.includes('403') || lower.includes('api_key') || lower.includes('permission')) {
    return {
      isFriendlyError: true,
      code: 'AUTH_REQUIRED',
      title: 'API configuration issue',
      message: 'Unable to verify AI service credentials. Please check your system configuration.',
      canRetry: false,
      suggestModelSwitch: false,
      currentModel: model,
    };
  }

  return {
    isFriendlyError: true,
    code: 'GENERAL_ERROR',
    title: "Gemi AI couldn't complete that request",
    message: 'Gemi AI may be temporarily busy. Please try again in a few moments.',
    canRetry: true,
    suggestModelSwitch: false,
    currentModel: model,
  };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Normalize any legacy, deprecated, or alias model IDs to active supported Gemini models
export function normalizeModel(model?: string): string {
  const m = (model || '').trim().toLowerCase();
  if (!m) return 'gemini-3.1-flash-lite';
  if (m === 'gemini-3.1-flash-lite' || m === 'gemini-4-hydrogen') return m;
  if (
    m.includes('hydrogen') ||
    m.includes('pro') ||
    m.includes('argon') ||
    m.includes('carbon') ||
    m === 'gemini-4'
  ) {
    return 'gemini-4-hydrogen';
  }
  return 'gemini-3.1-flash-lite';
}

function isCodingOrDebugPrompt(messages: { role: string; content: string }[]): boolean {
  const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
  return /(```|bug|debug|fix\s+(this|my|the)?\s*code|error|exception|stack\s*trace|typescript|javascript|python|react|html|css|sql|function\s*\(|const\s+\w+\s*=|class\s+\w+|import\s+.+from)/i.test(
    lastUser
  );
}

// Build per-model Gemini request config avoiding unsupported params & minimizing thinking latency
function buildGeminiConfig(
  model: string,
  baseConfig: Record<string, unknown>,
  options: { fastMode: boolean; isDeepThink: boolean; temperature?: number }
): Record<string, unknown> {
  const cfg: Record<string, unknown> = { ...baseConfig };
  const isGemini4 = model.startsWith('gemini-4');

  if (model.includes('flash-lite')) {
    cfg.thinkingConfig = {
      thinkingLevel: options.isDeepThink ? ThinkingLevel.MEDIUM : ThinkingLevel.MINIMAL,
    };
  } else if (isGemini4) {
    cfg.thinkingConfig = {
      thinkingLevel: options.isDeepThink ? ThinkingLevel.HIGH : ThinkingLevel.LOW,
    };
  } else if (model.includes('gemini-3')) {
    cfg.thinkingConfig = {
      thinkingLevel: options.isDeepThink ? ThinkingLevel.HIGH : ThinkingLevel.LOW,
    };
  }

  // Gemini 4 series rejects/deprecates sampling parameters like temperature
  if (!isGemini4) {
    cfg.temperature = options.isDeepThink
      ? 0.5
      : options.fastMode
      ? 0.35
      : (options.temperature ?? 0.65);
  }

  return cfg;
}

function getCurrentISTContext(): string {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).formatToParts(now);

  const get = (type: string) => parts.find((p) => p.type === type)?.value || '';
  const weekday = get('weekday');
  const day = get('day');
  const month = get('month');
  const year = get('year');
  const time = `${get('hour')}:${get('minute')}:${get('second')} ${get('dayPeriod').toUpperCase()}`;

  return `CURRENT LIVE DATE & TIME (Asia/Kolkata, IST, UTC+05:30): ${weekday}, ${day} ${month} ${year}, ${time} IST. Treat this live timestamp as exact ground truth for today's date, weekday, month, year, and current time. Mention the date or time only when the user asks or when relevant.`;
}

// Context-optimized prompt preparation for instant response across Groq & Gemini
function prepareChatPayload(params: {
  messages: { role: 'user' | 'assistant' | 'system'; content: string }[];
  temperature?: number;
  memoryContext?: string[];
  enableWebSearch?: boolean;
  fastMode?: boolean;
  isDeepThink?: boolean;
}) {
  const isDeepThink = Boolean(params.isDeepThink);
  const isCoding = isCodingOrDebugPrompt(params.messages);
  const isFast = params.fastMode !== false && !isDeepThink;

  const systemInstructions = [
    'You are Gemi AI — an ultra-fast, intelligent, helpful AI assistant.',
    'Reply immediately with clear, accurate, well-structured mobile-friendly markdown.',
    'For coding, debugging, and code fixing requests: identify the exact root cause concisely, provide clean working bug-free code in properly fenced language code blocks, and avoid unnecessary filler.',
    getCurrentISTContext(),
    'CRITICAL IDENTITY RULES:',
    '- Always identify simply as Gemi AI. Never mention underlying providers or model routing.',
    '- ONLY if the user explicitly asks about the founder, owner, creator, or pricing: state that the founder and owner is Chandan Shanbhag, managed by CAS, and the platform is completely free for all. Never bring this up unprompted.',
  ];

  if (isDeepThink) {
    systemInstructions.push(
      'DEEP REASONING MODE: Break down complex questions, math, architecture, or debugging systematically with clear step-by-step analysis.'
    );
  }

  if (isCoding) {
    systemInstructions.push(
      'CODE PRECISION: Ensure all code snippets are complete, syntactically valid, and ready to run.'
    );
  }

  if (params.memoryContext && params.memoryContext.length > 0) {
    systemInstructions.push('USER CONTEXT & MEMORY:');
    params.memoryContext.forEach((ctx) => systemInstructions.push(`- ${ctx}`));
  }

  // Extract any caller-supplied system prompt messages cleanly
  const extraSystemPrompts = params.messages
    .filter((m) => m && m.role === 'system' && m.content?.trim())
    .map((m) => m.content.trim());

  const fullSystemInstruction = [...extraSystemPrompts, ...systemInstructions].join('\n');

  const conversationalMessages = params.messages.filter(
    (m) => m && m.role !== 'system' && m.content && m.content.trim().length > 0
  );
  const maxHistory = isFast && !isCoding ? 8 : 14;
  const recentMessages =
    conversationalMessages.length > 0
      ? conversationalMessages.slice(-maxHistory)
      : [{ role: 'user' as const, content: 'Hello' }];

  const geminiContents = recentMessages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  const groqMessages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
    { role: 'system', content: fullSystemInstruction },
    ...recentMessages.map((m) => ({
      role: (m.role === 'assistant' ? 'assistant' : 'user') as 'user' | 'assistant',
      content: m.content,
    })),
  ];

  const geminiBaseConfig: Record<string, unknown> = {
    systemInstruction: fullSystemInstruction,
  };

  if (params.enableWebSearch) {
    geminiBaseConfig.tools = [{ googleSearch: {} }];
  }

  return {
    geminiContents,
    geminiBaseConfig,
    groqMessages,
    recentMessages,
    isFast,
    isDeepThink,
    isCoding,
  };
}

interface ProviderAttempt {
  provider: 'groq' | 'gemini' | 'external';
  providerId: ProviderId;
  model: string;
  firstTokenTimeoutMs: number;
  delayMs: number;
  endpoint?: string;
  kind?: 'openai' | 'anthropic';
}

function buildProviderPlan(options: {
  hasGroq: boolean;
  hasGemini: boolean;
  enableWebSearch: boolean;
  isDeepThink: boolean;
  isCoding: boolean;
  hasVisionInput?: boolean;
  isDocumentTask?: boolean;
}): ProviderAttempt[] {
  const plan: ProviderAttempt[] = [];
  const groqAllowed = options.hasGroq && providerManager.isProviderHealthyForRouting('groq');
  const geminiAllowed = options.hasGemini && providerManager.isProviderHealthyForRouting('google-gemini');

  const pushGroq = (model: string, firstTokenTimeoutMs: number, delayMs = 0) => {
    if (groqAllowed && providerManager.isProviderHealthyForRouting('groq', model)) {
      plan.push({ provider: 'groq', providerId: 'groq', model, firstTokenTimeoutMs, delayMs });
    }
  };

  const pushGemini = (model: string, firstTokenTimeoutMs: number, delayMs = 0) => {
    if (geminiAllowed && providerManager.isProviderHealthyForRouting('google-gemini', model)) {
      plan.push({ provider: 'gemini', providerId: 'google-gemini', model, firstTokenTimeoutMs, delayMs });
    }
  };

  const appendExternalFallbacks = () => {
    const task: 'chat' | 'coding' | 'reasoning' | 'document' = options.isDocumentTask
      ? 'document'
      : options.isDeepThink
      ? 'reasoning'
      : options.isCoding
      ? 'coding'
      : 'chat';
    const externalRoutes = providerManager.getHealthyExternalChatRoutes(task);
    for (const route of externalRoutes) {
      plan.push({
        provider: 'external',
        providerId: route.providerId,
        model: route.modelId,
        firstTokenTimeoutMs: 6000,
        delayMs: 0,
        endpoint: route.endpoint,
        kind: route.kind,
      });
    }
  };

  if (options.hasVisionInput) {
    // Vision / image understanding: route strictly to verified multimodal vision-capable models
    pushGemini('gemini-3.1-flash-lite', 5500, 0);
    pushGemini('gemini-4-hydrogen', 8000, 0);
    return plan;
  }

  if (options.isDocumentTask) {
    // Document analysis: prefer verified document-capable multimodal models first, then compatible fallbacks
    pushGemini('gemini-3.1-flash-lite', 4500, 0);
    pushGemini('gemini-4-hydrogen', 7000, 0);
    pushGroq(GROQ_SMART_MODEL, 4000, 0);
    appendExternalFallbacks();
    return plan;
  }

  if (options.enableWebSearch) {
    // Web search grounding requires Gemini first, then instant fallback to Groq if slow/busy
    pushGemini('gemini-3.1-flash-lite', 4500, 0);
    pushGemini('gemini-4-hydrogen', 7000, 0);
    pushGroq(GROQ_FAST_MODEL, 3500, 0);
    pushGroq(GROQ_SMART_MODEL, 5000, 0);
    appendExternalFallbacks();
    return plan;
  }

  if (options.isDeepThink) {
    // Deep reasoning: high-intelligence Groq 120B first (fast!), auto-switch to Gemini 4 & fast models if slow
    pushGroq(GROQ_SMART_MODEL, 3500, 0);
    pushGemini('gemini-4-hydrogen', 5500, 0);
    pushGroq(GROQ_FAST_MODEL, 3000, 0);
    pushGemini('gemini-3.1-flash-lite', 6000, 0);
    appendExternalFallbacks();
    return plan;
  }

  if (options.isCoding) {
    // Coding & debugging: Qwen 3.8 27B (~170ms TTFT) -> GPT-OSS-20B (~180ms) -> GPT-OSS-120B -> Gemini 3.1 Flash Lite -> Gemini 4 Hydrogen
    pushGroq(GROQ_FAST_MODEL, 3500, 0);
    pushGroq(GROQ_BACKUP_MODEL, 3500, 0);
    pushGroq(GROQ_SMART_MODEL, 4500, 0);
    pushGemini('gemini-3.1-flash-lite', 4500, 0);
    pushGemini('gemini-4-hydrogen', 7000, 0);
    appendExternalFallbacks();
    return plan;
  }

  // Standard fast chat: Groq Qwen 3.8 27B (~165ms TTFT) -> Groq GPT-OSS-20B (~180ms) -> Gemini 3.1 Flash Lite -> Groq 120B -> Gemini 4 Hydrogen
  pushGroq(GROQ_FAST_MODEL, 3200, 0);
  pushGroq(GROQ_BACKUP_MODEL, 3200, 0);
  pushGemini('gemini-3.1-flash-lite', 3800, 0);
  pushGroq(GROQ_SMART_MODEL, 4200, 0);
  pushGemini('gemini-4-hydrogen', 6500, 0);
  appendExternalFallbacks();

  return plan;
}

// Stream directly from Groq OpenAI-compatible SSE API
async function streamGroqAttempt(params: {
  model: string;
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[];
  temperature: number;
  signal: AbortSignal;
  onFirstChunk: () => void;
  onChunk: (text: string) => void;
}): Promise<string> {
  const groqKey = getGroqApiKey();
  if (!groqKey) throw new Error('GROQ_API_KEY not configured');

  const response = await fetch(GROQ_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${groqKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: params.model,
      messages: params.messages,
      temperature: params.temperature,
      stream: true,
    }),
    signal: params.signal,
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Groq HTTP ${response.status}: ${errText.slice(0, 200)}`);
  }

  if (!response.body) {
    throw new Error('Groq stream body unavailable');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let accumulated = '';
  let gotFirst = false;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;

        try {
          const parsed = JSON.parse(payload);
          const contentChunk: string = parsed?.choices?.[0]?.delta?.content || '';
          if (contentChunk) {
            if (!gotFirst) {
              gotFirst = true;
              params.onFirstChunk();
            }
            accumulated += contentChunk;
            params.onChunk(contentChunk);
          }
        } catch {
          // Ignore partial JSON frames
        }
      }
    }

    // Flush any remaining buffered SSE line when stream closes
    const finalTrimmed = buffer.trim();
    if (finalTrimmed.startsWith('data:')) {
      const payload = finalTrimmed.slice(5).trim();
      if (payload && payload !== '[DONE]') {
        try {
          const parsed = JSON.parse(payload);
          const contentChunk: string = parsed?.choices?.[0]?.delta?.content || '';
          if (contentChunk) {
            if (!gotFirst) {
              gotFirst = true;
              params.onFirstChunk();
            }
            accumulated += contentChunk;
            params.onChunk(contentChunk);
          }
        } catch {
          // Ignore
        }
      }
    }
  } finally {
    reader.releaseLock();
  }

  return accumulated;
}

// Non-streaming Groq call
async function generateGroqAttempt(params: {
  model: string;
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[];
  temperature: number;
  signal: AbortSignal;
}): Promise<string> {
  const groqKey = getGroqApiKey();
  if (!groqKey) throw new Error('GROQ_API_KEY not configured');

  const response = await fetch(GROQ_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${groqKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: params.model,
      messages: params.messages,
      temperature: params.temperature,
      stream: false,
    }),
    signal: params.signal,
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Groq HTTP ${response.status}: ${errText.slice(0, 200)}`);
  }

  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  return data?.choices?.[0]?.message?.content?.trim() || '';
}

export async function generateChatResponseStream(params: {
  messages: { role: 'user' | 'assistant' | 'system'; content: string }[];
  model?: string;
  temperature?: number;
  memoryContext?: string[];
  enableWebSearch?: boolean;
  fastMode?: boolean;
  isDeepThink?: boolean;
  isDocumentTask?: boolean;
  imageAttachments?: { mimeType: string; data: string }[];
  onChunk: (chunkText: string) => void;
  signal?: AbortSignal;
}): Promise<GenerationResult> {
  const {
    geminiContents,
    geminiBaseConfig,
    groqMessages,
    recentMessages,
    isFast,
    isDeepThink,
    isCoding,
  } = prepareChatPayload(params);

  const hasVisionInput = Boolean(params.imageAttachments && params.imageAttachments.length > 0);
  const effectiveGeminiContents = hasVisionInput
    ? geminiContents.map((entry, idx) => {
        if (idx === geminiContents.length - 1 && entry.role === 'user') {
          return {
            ...entry,
            parts: [
              ...params.imageAttachments!.map((img) => ({
                inlineData: { mimeType: img.mimeType, data: img.data },
              })),
              ...entry.parts,
            ],
          };
        }
        return entry;
      })
    : geminiContents;

  const ai = getAI();
  const hasGroq = Boolean(getGroqApiKey());
  const hasGemini = Boolean(ai);

  const attemptPlan = buildProviderPlan({
    hasGroq,
    hasGemini,
    enableWebSearch: Boolean(params.enableWebSearch),
    isDeepThink,
    isCoding,
    hasVisionInput,
    isDocumentTask: Boolean(params.isDocumentTask),
  });

  if (attemptPlan.length === 0) {
    throw formatFriendlyError(new Error('API_KEY missing: configure GROQ_API_KEY or GEMINI_API_KEY'), 'gemi-ai');
  }

  let accumulatedText = '';
  const citations: { title: string; url: string; snippet: string }[] = [];
  let lastError: unknown = null;

  for (const attempt of attemptPlan) {
    if (params.signal?.aborted) break;

    if (attempt.delayMs > 0) {
      await sleep(attempt.delayMs);
      if (params.signal?.aborted) break;
    }

    accumulatedText = '';
    const attemptController = new AbortController();
    const onClientAbort = () => attemptController.abort();
    if (params.signal) {
      if (params.signal.aborted) break;
      params.signal.addEventListener('abort', onClientAbort, { once: true });
    }

    let gotFirstChunk = false;
    const firstTokenTimer = setTimeout(() => {
      if (!gotFirstChunk) {
        attemptController.abort();
      }
    }, attempt.firstTokenTimeoutMs);

    const attemptStartMs = performance.now();
    try {
      if (attempt.provider === 'groq') {
        const text = await streamGroqAttempt({
          model: attempt.model,
          messages: groqMessages,
          temperature: isCoding ? 0.25 : isDeepThink ? 0.5 : (params.temperature ?? 0.45),
          signal: attemptController.signal,
          onFirstChunk: () => {
            gotFirstChunk = true;
            clearTimeout(firstTokenTimer);
          },
          onChunk: (chunkText) => {
            accumulatedText += chunkText;
            params.onChunk(chunkText);
          },
        });
        accumulatedText = text;
        if (accumulatedText.length > 0) {
          providerManager.recordProviderSuccess('groq', performance.now() - attemptStartMs, attempt.model);
        }
      } else if (attempt.provider === 'external' && attempt.endpoint && attempt.kind) {
        const text = await providerManager.streamExternalChatProvider({
          providerId: attempt.providerId,
          modelId: attempt.model,
          endpoint: attempt.endpoint,
          kind: attempt.kind,
          messages: groqMessages,
          temperature: isCoding ? 0.25 : isDeepThink ? 0.5 : (params.temperature ?? 0.45),
          signal: attemptController.signal,
          onFirstChunk: () => {
            gotFirstChunk = true;
            clearTimeout(firstTokenTimer);
          },
          onChunk: (chunkText) => {
            accumulatedText += chunkText;
            params.onChunk(chunkText);
          },
        });
        accumulatedText = text;
      } else if (ai) {
        const modelConfig = buildGeminiConfig(attempt.model, geminiBaseConfig, {
          fastMode: isFast,
          isDeepThink,
          temperature: isCoding ? 0.25 : params.temperature,
        });

        const responseStream = await ai.models.generateContentStream({
          model: attempt.model,
          contents: effectiveGeminiContents,
          config: {
            ...modelConfig,
            abortSignal: attemptController.signal,
          },
        });

        for await (const chunk of responseStream) {
          if (params.signal?.aborted) break;

          const textChunk = chunk.text || '';
          if (textChunk) {
            if (!gotFirstChunk) {
              gotFirstChunk = true;
              clearTimeout(firstTokenTimer);
            }
            accumulatedText += textChunk;
            params.onChunk(textChunk);
          }

          const candidate = chunk.candidates?.[0] as Record<string, unknown> | undefined;
          const groundingMetadata = candidate?.groundingMetadata as
            | { groundingChunks?: { web?: { title?: string; uri?: string } }[] }
            | undefined;

          if (groundingMetadata?.groundingChunks) {
            for (const gChunk of groundingMetadata.groundingChunks) {
              if (gChunk.web?.uri && !citations.some((c) => c.url === gChunk.web?.uri)) {
                citations.push({
                  title: gChunk.web.title || 'Source reference',
                  url: gChunk.web.uri,
                  snippet: 'Verified web search citation',
                });
              }
            }
          }
        }
        if (accumulatedText.length > 0) {
          providerManager.recordProviderSuccess('google-gemini', performance.now() - attemptStartMs, attempt.model);
        }
      }

      if (accumulatedText.length > 0 || params.signal?.aborted) {
        clearTimeout(firstTokenTimer);
        const estimatedInput = Math.round(
          recentMessages.reduce((acc, m) => acc + m.content.length / 3.8, 0) + 60
        );
        const estimatedOutput = Math.max(1, Math.round(accumulatedText.length / 3.8));

        return {
          text: accumulatedText || 'Response completed.',
          inputTokens: estimatedInput,
          outputTokens: estimatedOutput,
          citations: citations.length > 0 ? citations : undefined,
          modelUsed: 'gemi-ai',
        };
      }
    } catch (err: unknown) {
      clearTimeout(firstTokenTimer);
      if (params.signal?.aborted) {
        return {
          text: accumulatedText || '',
          inputTokens: 0,
          outputTokens: 0,
          modelUsed: 'gemi-ai',
        };
      }
      if (attempt.provider === 'groq') {
        providerManager.recordProviderFailure('groq', err, attempt.model);
      } else if (attempt.provider === 'gemini') {
        providerManager.recordProviderFailure('google-gemini', err, attempt.model);
      }
      lastError = err;
      // If partial text was already streamed to the user, return cleanly; otherwise seamlessly switch to next provider/model
      if (accumulatedText.length > 0) {
        return {
          text: accumulatedText,
          inputTokens: 100,
          outputTokens: Math.max(1, Math.round(accumulatedText.length / 3.8)),
          modelUsed: 'gemi-ai',
        };
      }
      continue;
    } finally {
      clearTimeout(firstTokenTimer);
      params.signal?.removeEventListener('abort', onClientAbort);
    }
  }

  if (params.signal?.aborted) {
    return {
      text: accumulatedText || '',
      inputTokens: 0,
      outputTokens: 0,
      modelUsed: 'gemi-ai',
    };
  }

  throw formatFriendlyError(lastError, 'gemi-ai');
}

export async function generateChatResponse(params: {
  messages: { role: 'user' | 'assistant' | 'system'; content: string }[];
  model?: string;
  temperature?: number;
  memoryContext?: string[];
  enableWebSearch?: boolean;
  fastMode?: boolean;
  isDeepThink?: boolean;
  isDocumentTask?: boolean;
  imageAttachments?: { mimeType: string; data: string }[];
}): Promise<GenerationResult> {
  const {
    geminiContents,
    geminiBaseConfig,
    groqMessages,
    recentMessages,
    isFast,
    isDeepThink,
    isCoding,
  } = prepareChatPayload(params);

  const hasVisionInput = Boolean(params.imageAttachments && params.imageAttachments.length > 0);
  const effectiveGeminiContents = hasVisionInput
    ? geminiContents.map((entry, idx) => {
        if (idx === geminiContents.length - 1 && entry.role === 'user') {
          return {
            ...entry,
            parts: [
              ...params.imageAttachments!.map((img) => ({
                inlineData: { mimeType: img.mimeType, data: img.data },
              })),
              ...entry.parts,
            ],
          };
        }
        return entry;
      })
    : geminiContents;

  const ai = getAI();
  const hasGroq = Boolean(getGroqApiKey());
  const hasGemini = Boolean(ai);

  const attemptPlan = buildProviderPlan({
    hasGroq,
    hasGemini,
    enableWebSearch: Boolean(params.enableWebSearch),
    isDeepThink,
    isCoding,
    hasVisionInput,
    isDocumentTask: Boolean(params.isDocumentTask),
  });

  if (attemptPlan.length === 0) {
    throw formatFriendlyError(new Error('API_KEY missing: configure GROQ_API_KEY or GEMINI_API_KEY'), 'gemi-ai');
  }

  let lastError: unknown = null;

  for (const attempt of attemptPlan) {
    if (attempt.delayMs > 0) {
      await sleep(attempt.delayMs);
    }

    const attemptController = new AbortController();
    // Non-streaming waits for complete response, so allow generous completion time after fast-switch threshold
    const timeoutMs = attempt.provider === 'groq' ? Math.max(6000, attempt.firstTokenTimeoutMs * 2) : Math.max(12000, attempt.firstTokenTimeoutMs * 2);
    const attemptTimeout = setTimeout(() => attemptController.abort(), timeoutMs);

    const attemptStartMs = performance.now();
    try {
      let text = '';
      const citations: { title: string; url: string; snippet: string }[] = [];

      if (attempt.provider === 'groq') {
        text = await generateGroqAttempt({
          model: attempt.model,
          messages: groqMessages,
          temperature: isCoding ? 0.25 : isDeepThink ? 0.5 : (params.temperature ?? 0.45),
          signal: attemptController.signal,
        });
        if (text) {
          providerManager.recordProviderSuccess('groq', performance.now() - attemptStartMs, attempt.model);
        }
      } else if (attempt.provider === 'external' && attempt.endpoint && attempt.kind) {
        text = await providerManager.generateExternalChatProvider({
          providerId: attempt.providerId,
          modelId: attempt.model,
          endpoint: attempt.endpoint,
          kind: attempt.kind,
          messages: groqMessages,
          temperature: isCoding ? 0.25 : isDeepThink ? 0.5 : (params.temperature ?? 0.45),
          signal: attemptController.signal,
        });
      } else if (ai) {
        const modelConfig = buildGeminiConfig(attempt.model, geminiBaseConfig, {
          fastMode: isFast,
          isDeepThink,
          temperature: isCoding ? 0.25 : params.temperature,
        });

        const response = await ai.models.generateContent({
          model: attempt.model,
          contents: effectiveGeminiContents,
          config: {
            ...modelConfig,
            abortSignal: attemptController.signal,
          },
        });

        text = response.text || '';
        if (text) {
          providerManager.recordProviderSuccess('google-gemini', performance.now() - attemptStartMs, attempt.model);
        }

        const candidate = response.candidates?.[0] as Record<string, unknown> | undefined;
        const groundingMetadata = candidate?.groundingMetadata as
          | { groundingChunks?: { web?: { title?: string; uri?: string } }[] }
          | undefined;

        if (groundingMetadata?.groundingChunks) {
          for (const chunk of groundingMetadata.groundingChunks) {
            if (chunk.web?.uri) {
              citations.push({
                title: chunk.web.title || 'Source reference',
                url: chunk.web.uri,
                snippet: 'Verified web search citation',
              });
            }
          }
        }
      }

      clearTimeout(attemptTimeout);

      if (text) {
        const estimatedInput = Math.round(
          recentMessages.reduce((acc, m) => acc + m.content.length / 3.8, 0) + 60
        );
        const estimatedOutput = Math.max(1, Math.round(text.length / 3.8));

        return {
          text,
          inputTokens: estimatedInput,
          outputTokens: estimatedOutput,
          citations: citations.length > 0 ? citations : undefined,
          modelUsed: 'gemi-ai',
        };
      }
    } catch (err: unknown) {
      clearTimeout(attemptTimeout);
      if (attempt.provider === 'groq') {
        providerManager.recordProviderFailure('groq', err, attempt.model);
      } else if (attempt.provider === 'gemini') {
        providerManager.recordProviderFailure('google-gemini', err, attempt.model);
      }
      lastError = err;
      continue;
    }
  }

  throw formatFriendlyError(lastError, 'gemi-ai');
}

export async function generateWriting(params: {
  tool: string;
  prompt: string;
  tone?: string;
  language?: string;
  length?: string;
}): Promise<GenerationResult> {
  const systemPrompt = `You are Gemi AI Writing Studio.
Task: ${params.tool}
Tone: ${params.tone || 'professional yet engaging'}
Language: ${params.language || 'English'}
Deliver polished, publication-ready copy optimized for mobile reading.`;

  return generateChatResponse({
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: params.prompt },
    ],
    fastMode: true,
    temperature: 0.7,
  });
}

export async function generateCode(params: {
  mode: 'generate' | 'debug' | 'explain';
  language: string;
  code?: string;
  prompt: string;
}): Promise<GenerationResult> {
  const systemPrompt = `You are Gemi AI Code Engine. Language target: ${params.language}. Provide production-grade, bug-free code with modern best practices, clean formatting, and clear explanations of any bugs fixed.`;

  let userPrompt = '';
  if (params.mode === 'generate') {
    userPrompt = `Generate clean ${params.language} code for:\n${params.prompt}`;
  } else if (params.mode === 'debug') {
    userPrompt = `Debug and fix this ${params.language} code:\n\`\`\`${params.language}\n${params.code || ''}\n\`\`\`\n\nIssue: ${params.prompt}`;
  } else {
    userPrompt = `Explain this ${params.language} code:\n\`\`\`${params.language}\n${params.code || ''}\n\`\`\`\n\nFocus: ${params.prompt}`;
  }

  return generateChatResponse({
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    fastMode: true,
    temperature: 0.2,
  });
}

const NANO_BANANA_DEFAULT_MODEL = 'gemini-3.1-flash-lite-image';
const NANO_BANANA_PRO_MODEL = 'gemini-nano-banana-2.1';
const GENERATED_IMAGES_DIR = getGeneratedImagesDir();
const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']);
const MAX_REFERENCE_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_REFERENCE_IMAGES = 4;

export interface ReferenceImageInput {
  name?: string;
  mimeType: string;
  data: string; // base64 string (raw or data URL)
}

export interface NanoBananaImageResult {
  imageUrl: string;
  caption: string;
  aspectRatio: string;
  size: string;
  modelUsed: string;
  providerUsed: ProviderId;
  durationMs: number;
  inputTokens: number;
  outputTokens: number;
}

function normalizeMimeType(mime: string): string {
  const clean = (mime || '').split(';')[0].trim().toLowerCase();
  if (clean === 'image/jpg') return 'image/jpeg';
  return clean;
}

function extFromMimeType(mime: string): string {
  const clean = normalizeMimeType(mime);
  if (clean === 'image/jpeg') return 'jpg';
  if (clean === 'image/webp') return 'webp';
  if (clean === 'image/gif') return 'gif';
  return 'png';
}

export function validateAndDecodeReferenceImage(
  input: ReferenceImageInput
): { mimeType: string; base64Data: string; buffer: Buffer } {
  let rawData = (input.data || '').trim();
  let mimeType = normalizeMimeType(input.mimeType || '');

  const dataUrlMatch = rawData.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s);
  if (dataUrlMatch) {
    if (!mimeType) mimeType = normalizeMimeType(dataUrlMatch[1]);
    rawData = dataUrlMatch[2].replace(/\s+/g, '');
  } else {
    rawData = rawData.replace(/\s+/g, '');
  }

  if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
    const err = new Error(`Unsupported image type: ${mimeType || 'unknown'}. Allowed: PNG, JPEG, WebP, GIF.`);
    (err as any).friendlyError = {
      isFriendlyError: true,
      code: 'INVALID_IMAGE_TYPE',
      title: 'Unsupported image format',
      message: 'Please upload a PNG, JPEG, WebP, or GIF image.',
      canRetry: false,
      suggestModelSwitch: false,
      currentModel: NANO_BANANA_DEFAULT_MODEL,
    };
    throw err;
  }

  if (!rawData) {
    const err = new Error('Empty reference image payload.');
    (err as any).friendlyError = {
      isFriendlyError: true,
      code: 'INVALID_IMAGE_DATA',
      title: 'Invalid image upload',
      message: 'The uploaded image appears to be empty. Please select another file.',
      canRetry: false,
      suggestModelSwitch: false,
      currentModel: NANO_BANANA_DEFAULT_MODEL,
    };
    throw err;
  }

  const buffer = Buffer.from(rawData, 'base64');
  if (buffer.length === 0 || buffer.length > MAX_REFERENCE_IMAGE_BYTES) {
    const err = new Error('Reference image exceeds 10 MB limit.');
    (err as any).friendlyError = {
      isFriendlyError: true,
      code: 'IMAGE_TOO_LARGE',
      title: 'Image file too large',
      message: 'Reference images must be 10 MB or smaller. Please choose a smaller image.',
      canRetry: false,
      suggestModelSwitch: false,
      currentModel: NANO_BANANA_DEFAULT_MODEL,
    };
    throw err;
  }

  return { mimeType, base64Data: rawData, buffer };
}

export async function saveImageBufferToDisk(
  buffer: Buffer,
  mimeType: string,
  prefix: 'img' | 'ref' = 'img'
): Promise<string> {
  if (!buffer || buffer.length === 0) {
    throw new Error('Cannot save empty image buffer to permanent storage.');
  }
  const ext = extFromMimeType(mimeType);
  const fileName = `${prefix}_${Date.now()}_${crypto.randomBytes(16).toString('hex')}.${ext}`;
  if (!fs.existsSync(GENERATED_IMAGES_DIR)) {
    await fs.promises.mkdir(GENERATED_IMAGES_DIR, { recursive: true });
  }
  const fullPath = path.join(GENERATED_IMAGES_DIR, fileName);
  await fs.promises.writeFile(fullPath, buffer);
  const stat = await fs.promises.stat(fullPath);
  if (!stat.isFile() || stat.size !== buffer.length) {
    throw new Error('Permanent image storage verification failed.');
  }
  return `/api/generated-images/${fileName}`;
}

export async function loadStoredImageInlineData(
  imageUrl: string
): Promise<{ mimeType: string; data: string } | null> {
  if (!imageUrl) return null;

  if (imageUrl.startsWith('data:image/')) {
    try {
      const decoded = validateAndDecodeReferenceImage({ mimeType: '', data: imageUrl });
      return { mimeType: decoded.mimeType, data: decoded.base64Data };
    } catch {
      return null;
    }
  }

  const match = imageUrl.match(/^\/api\/generated-images\/((?:img|ref)_[a-zA-Z0-9_-]+\.(?:png|jpg|jpeg|webp|gif))(?:\?.*)?$/);
  if (!match) return null;

  const safeName = path.basename(match[1]);
  const fullPath = path.join(GENERATED_IMAGES_DIR, safeName);
  if (!fs.existsSync(fullPath)) return null;

  try {
    const buffer = await fs.promises.readFile(fullPath);
    const ext = path.extname(safeName).slice(1).toLowerCase();
    const mimeType =
      ext === 'jpg' || ext === 'jpeg'
        ? 'image/jpeg'
        : ext === 'webp'
        ? 'image/webp'
        : ext === 'gif'
        ? 'image/gif'
        : 'image/png';
    return { mimeType, data: buffer.toString('base64') };
  } catch {
    return null;
  }
}

function parseImagePreferences(prompt: string, explicitAspectRatio?: string): {
  aspectRatio: string;
  imageSize?: '1K' | '2K' | '4K';
  requiresNanoBanana21: boolean;
} {
  const lower = (prompt || '').toLowerCase();
  let aspectRatio = explicitAspectRatio || '1:1';
  let requiresNanoBanana21 = false;

  if (!explicitAspectRatio) {
    if (/\b1:4\b/.test(lower)) {
      aspectRatio = '1:4';
      requiresNanoBanana21 = true;
    } else if (/\b1:8\b/.test(lower)) {
      aspectRatio = '1:8';
      requiresNanoBanana21 = true;
    } else if (/\b4:1\b/.test(lower)) {
      aspectRatio = '4:1';
      requiresNanoBanana21 = true;
    } else if (/\b8:1\b/.test(lower)) {
      aspectRatio = '8:1';
      requiresNanoBanana21 = true;
    } else if (/\b(16:9|widescreen|landscape|youtube\s+thumbnail|cinematic\s+wide)\b/.test(lower)) {
      aspectRatio = '16:9';
    } else if (/\b(9:16|portrait|vertical|phone\s+wallpaper|mobile\s+wallpaper|reel|story)\b/.test(lower)) {
      aspectRatio = '9:16';
    } else if (/\b4:3\b/.test(lower)) {
      aspectRatio = '4:3';
    } else if (/\b3:4\b/.test(lower)) {
      aspectRatio = '3:4';
    }
  } else if (['1:4', '1:8', '4:1', '8:1'].includes(explicitAspectRatio)) {
    requiresNanoBanana21 = true;
  }

  let imageSize: '1K' | '2K' | '4K' | undefined;
  if (/\b(4k|ultra\s*hd|uhd)\b/.test(lower)) {
    imageSize = '4K';
    requiresNanoBanana21 = true;
  } else if (/\b(2k|high[\s-]*res|high\s+resolution|qhd)\b/.test(lower)) {
    imageSize = '2K';
    requiresNanoBanana21 = true;
  }

  return { aspectRatio, imageSize, requiresNanoBanana21 };
}

export const IMAGE_UNAVAILABLE_MESSAGE =
  'Image generation is temporarily unavailable. Please try again shortly.';

function formatNanoBananaError(error: unknown, model: string): FriendlyAIError {
  const errStr = error instanceof Error ? error.message : String(error || '');
  const lower = errStr.toLowerCase();

  if (lower.includes('safety') || lower.includes('blocked') || lower.includes('policy')) {
    return {
      isFriendlyError: true,
      code: 'IMAGE_SAFETY_BLOCKED',
      title: 'Image request could not be completed',
      message: 'That image request could not be generated due to safety guidelines. Try rephrasing your description.',
      canRetry: false,
      suggestModelSwitch: false,
      currentModel: model,
    };
  }

  return {
    isFriendlyError: true,
    code: 'IMAGE_GENERATION_UNAVAILABLE',
    title: 'Image generation unavailable',
    message: IMAGE_UNAVAILABLE_MESSAGE,
    canRetry: true,
    suggestModelSwitch: false,
    currentModel: model,
  };
}

export async function generateNanoBananaImage(params: {
  prompt: string;
  referenceImages?: ReferenceImageInput[];
  conversationContext?: string;
  aspectRatio?: string;
  style?: string;
  enableWebSearch?: boolean;
  signal?: AbortSignal;
}): Promise<NanoBananaImageResult> {
  const startMs = performance.now();
  const ai = getAI();

  const cleanPrompt = (params.prompt || '').trim();
  if (!cleanPrompt) {
    const err = new Error('Image prompt is required.');
    (err as any).friendlyError = {
      isFriendlyError: true,
      code: 'INVALID_PROMPT',
      title: 'Prompt required',
      message: 'Please describe the image you want to generate or edit.',
      canRetry: false,
      suggestModelSwitch: false,
      currentModel: NANO_BANANA_DEFAULT_MODEL,
    };
    throw err;
  }

  const refs = (params.referenceImages || []).slice(0, MAX_REFERENCE_IMAGES);
  const decodedRefs = refs.map((ref) => validateAndDecodeReferenceImage(ref));
  const parts: Array<{ inlineData: { data: string; mimeType: string } } | { text: string }> = [];

  for (const decoded of decodedRefs) {
    parts.push({
      inlineData: {
        data: decoded.base64Data,
        mimeType: decoded.mimeType,
      },
    });
  }

  const promptWithStyle =
    params.style && params.style !== 'None' && params.style !== 'Nano Banana'
      ? `${cleanPrompt} (Style: ${params.style})`
      : cleanPrompt;

  const finalPromptText = params.conversationContext
    ? `${params.conversationContext}\n\nUser request: ${promptWithStyle}`
    : promptWithStyle;

  parts.push({ text: finalPromptText });

  const { aspectRatio, imageSize, requiresNanoBanana21 } = parseImagePreferences(
    cleanPrompt,
    params.aspectRatio
  );
  const useNanoBanana21 = requiresNanoBanana21 || Boolean(params.enableWebSearch);
  const primaryModel = useNanoBanana21 ? NANO_BANANA_PRO_MODEL : NANO_BANANA_DEFAULT_MODEL;
  const fallbackModel =
    primaryModel === NANO_BANANA_DEFAULT_MODEL ? NANO_BANANA_PRO_MODEL : NANO_BANANA_DEFAULT_MODEL;
  const modelsToTry = [primaryModel, fallbackModel];

  let lastError: unknown = null;

  // Step 1: Primary — Google Nano Banana via official @google/genai generateContent endpoint
  if (ai) {
    for (const model of modelsToTry) {
      if (params.signal?.aborted) {
        throw formatNanoBananaError(new Error('Request aborted'), model);
      }

      // Skip a Nano Banana model that is already marked unavailable/quota-limited in cooldown
      if (!providerManager.isProviderHealthyForRouting('google-gemini', model)) {
        continue;
      }

      const attemptController = new AbortController();
      const onAbort = () => attemptController.abort();
      params.signal?.addEventListener('abort', onAbort, { once: true });
      const timeoutId = setTimeout(() => attemptController.abort(), 55000);

      try {
        const imageConfig: Record<string, string> = {
          aspectRatio:
            model === NANO_BANANA_DEFAULT_MODEL && ['1:4', '1:8', '4:1', '8:1'].includes(aspectRatio)
              ? '1:1'
              : aspectRatio,
        };
        if (model === NANO_BANANA_PRO_MODEL && imageSize) {
          imageConfig.imageSize = imageSize;
        }

        const config: Record<string, unknown> = {
          imageConfig,
          abortSignal: attemptController.signal,
        };

        if (params.enableWebSearch && model === NANO_BANANA_PRO_MODEL) {
          config.tools = [
            {
              googleSearch: {
                searchTypes: {
                  webSearch: {},
                  imageSearch: {},
                },
              },
            },
          ];
        }

        const response = await ai.models.generateContent({
          model,
          contents: { parts },
          config,
        });

        clearTimeout(timeoutId);
        params.signal?.removeEventListener('abort', onAbort);

        const responseParts = response.candidates?.[0]?.content?.parts ?? [];
        let imageBase64: string | null = null;
        let imageMime = 'image/png';
        const captionChunks: string[] = [];

        for (const part of responseParts) {
          if (part.inlineData?.data && !imageBase64) {
            imageBase64 = part.inlineData.data;
            imageMime = normalizeMimeType(part.inlineData.mimeType || 'image/png') || 'image/png';
          } else if (part.text) {
            captionChunks.push(part.text.trim());
          }
        }

        if (!imageBase64) {
          const textExplanation = captionChunks.join('\n').trim();
          const err = new Error(textExplanation || 'Model returned no image output.');
          (err as any).friendlyError = {
            isFriendlyError: true,
            code: 'NO_IMAGE_RETURNED',
            title: 'No image generated',
            message:
              textExplanation ||
              'Could not produce an image for this description. Try adding more visual detail.',
            canRetry: true,
            suggestModelSwitch: false,
            currentModel: model,
          };
          throw err;
        }

        const buffer = Buffer.from(imageBase64, 'base64');
        const imageUrl = await saveImageBufferToDisk(buffer, imageMime, 'img');
        const durationMs = Math.round(performance.now() - startMs);
        providerManager.recordProviderSuccess('google-gemini', durationMs, model);

        return {
          imageUrl,
          caption: captionChunks.join('\n').trim(),
          aspectRatio: imageConfig.aspectRatio,
          size: imageSize || '1K',
          modelUsed: model,
          providerUsed: 'google-gemini',
          durationMs,
          inputTokens: 250,
          outputTokens: 850,
        };
      } catch (err: any) {
        clearTimeout(timeoutId);
        params.signal?.removeEventListener('abort', onAbort);
        lastError = err;

        if (err?.friendlyError?.code === 'NO_IMAGE_RETURNED') {
          throw err;
        }

        providerManager.recordProviderFailure('google-gemini', err, model);

        const errMsg = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
        // Only try alternate Nano Banana model on 404 / NOT_FOUND / 503 transient errors (avoid redundant quota calls)
        const canFallbackNanoModel =
          errMsg.includes('404') ||
          errMsg.includes('not_found') ||
          errMsg.includes('not found') ||
          errMsg.includes('503') ||
          errMsg.includes('unavailable');
        if (!canFallbackNanoModel) {
          break;
        }
      }
    }
  }

  // Step 2: Automatic ordered fallback -> 1. OpenAI Images -> 2. Black Forest Labs FLUX -> 3. fal.ai
  if (!params.signal?.aborted) {
    const firstRef = decodedRefs[0] || null;
    const externalImg = await providerManager.tryExternalImageFallback({
      prompt: promptWithStyle,
      aspectRatio,
      isEdit: Boolean(firstRef),
      referenceBase64: firstRef?.base64Data,
      referenceMimeType: firstRef?.mimeType,
      signal: params.signal,
    });
    if (externalImg) {
      const imageUrl = await saveImageBufferToDisk(externalImg.buffer, externalImg.mimeType, 'img');
      const durationMs = Math.round(performance.now() - startMs);
      return {
        imageUrl,
        caption: '',
        aspectRatio,
        size: imageSize || '1K',
        modelUsed: externalImg.modelUsed,
        providerUsed: externalImg.providerUsed,
        durationMs,
        inputTokens: 250,
        outputTokens: 850,
      };
    }
  }

  throw formatNanoBananaError(lastError, primaryModel);
}

export async function generateImageAI(params: {
  prompt: string;
  aspectRatio?: string;
  style?: string;
}): Promise<{ imageUrl: string; inputTokens: number; outputTokens: number }> {
  const result = await generateNanoBananaImage({
    prompt: params.prompt,
    aspectRatio: params.aspectRatio,
    style: params.style,
  });

  return {
    imageUrl: result.imageUrl,
    inputTokens: result.inputTokens,
    outputTokens: result.outputTokens,
  };
}

export async function generateSpeechTTS(params: {
  text: string;
  voice?: 'Kore' | 'Fenrir' | 'Puck' | 'Zephyr';
}): Promise<{ audioBase64?: string }> {
  try {
    const ai = getAI();
    if (!ai) return {};
    const ttsPromise = ai.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [{ role: 'user', parts: [{ text: params.text }] }],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: params.voice || 'Kore' },
          },
        },
      },
    });

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('TTS_TIMEOUT')), 1500)
    );

    const response = await Promise.race([ttsPromise, timeoutPromise]);
    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (base64Audio) {
      return { audioBase64: base64Audio };
    }
  } catch {
    // Graceful fallback to client SpeechSynthesis
  }
  return {};
}

export interface GeneratedSubjectQuizResult {
  subject: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  summary: string;
  questions: {
    id: string;
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }[];
  inputTokens: number;
  outputTokens: number;
}

function extractQuizJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = (raw || '').trim();
  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : cleaned;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace <= firstBrace) return null;
  try {
    return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
  } catch {
    return null;
  }
}

export async function generateSubjectQuizAI(params: {
  prompt: string;
  subject?: string;
  questionCount?: number;
  difficulty?: 'easy' | 'medium' | 'hard';
}): Promise<GeneratedSubjectQuizResult> {
  const count = Math.min(10, Math.max(3, Math.round(params.questionCount || 5)));
  const difficulty: 'easy' | 'medium' | 'hard' =
    params.difficulty === 'easy' || params.difficulty === 'hard' ? params.difficulty : 'medium';
  const subjectHint = (params.subject || 'General Knowledge').trim().slice(0, 80);

  const systemPrompt = `You are Gemi AI's interactive quiz generator. Generate an accurate, engaging multiple-choice quiz on the requested subject.
Return ONLY valid JSON matching this exact structure (no markdown fences, no commentary outside JSON):
{
  "subject": "Short subject name (e.g. Science, Python, World History)",
  "topic": "Specific engaging quiz title",
  "summary": "Friendly 1-sentence intro inviting the user to take the interactive quiz below.",
  "questions": [
    {
      "question": "Clear, unambiguous question text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "Concise 1-2 sentence explanation of why the answer is correct."
    }
  ]
}

Rules:
- Generate EXACTLY ${count} questions at ${difficulty} difficulty.
- Every question MUST have EXACTLY 4 distinct options.
- "correctIndex" MUST be an integer 0, 1, 2, or 3 corresponding to the right answer.
- Vary correctIndex across questions so answers are not all at the same index.
- Ensure factual accuracy.`;

  const userPrompt = `User request: "${params.prompt}"
Subject hint: ${subjectHint}
Requested question count: ${count}
Difficulty: ${difficulty}
Return strictly valid JSON.`;

  let parsed: Record<string, unknown> | null = null;
  let totalIn = 0;
  let totalOut = 0;

  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await generateChatResponse({
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content:
            attempt === 0
              ? userPrompt
              : `${userPrompt}\n\nIMPORTANT: Respond with ONLY a single raw JSON object starting with { and ending with }.`,
        },
      ],
      temperature: 0.35,
      fastMode: true,
    });
    totalIn += res.inputTokens;
    totalOut += res.outputTokens;
    parsed = extractQuizJsonObject(res.text);
    if (parsed && Array.isArray(parsed.questions) && parsed.questions.length > 0) {
      break;
    }
  }

  if (!parsed || !Array.isArray(parsed.questions) || parsed.questions.length === 0) {
    throw new Error('Failed to generate a valid structured quiz. Please try again.');
  }

  const normalizedQuestions = parsed.questions
    .slice(0, count)
    .map((rawQ, idx) => {
      const q = (rawQ || {}) as Record<string, unknown>;
      const questionText =
        typeof q.question === 'string' && q.question.trim()
          ? q.question.trim()
          : `Question ${idx + 1} on ${subjectHint}`;
      const rawOptions = Array.isArray(q.options)
        ? q.options.map((opt) => String(opt || '').trim()).filter(Boolean)
        : [];
      while (rawOptions.length < 4) {
        rawOptions.push(`Option ${String.fromCharCode(65 + rawOptions.length)}`);
      }
      const options = rawOptions.slice(0, 4);
      const rawIdx = typeof q.correctIndex === 'number' ? Math.round(q.correctIndex) : 0;
      const correctIndex = rawIdx >= 0 && rawIdx < options.length ? rawIdx : 0;
      const explanation =
        typeof q.explanation === 'string' && q.explanation.trim()
          ? q.explanation.trim()
          : `The correct answer is ${options[correctIndex]}.`;

      return {
        id: `q_${idx + 1}_${crypto.randomBytes(3).toString('hex')}`,
        question: questionText,
        options,
        correctIndex,
        explanation,
      };
    });

  const finalSubject =
    typeof parsed.subject === 'string' && parsed.subject.trim()
      ? parsed.subject.trim()
      : subjectHint;
  const finalTopic =
    typeof parsed.topic === 'string' && parsed.topic.trim()
      ? parsed.topic.trim()
      : `${finalSubject} Quiz`;
  const finalSummary =
    typeof parsed.summary === 'string' && parsed.summary.trim()
      ? parsed.summary.trim()
      : `Here is your ${normalizedQuestions.length}-question ${difficulty} ${finalSubject} quiz—tap an option to check each answer.`;

  return {
    subject: finalSubject,
    topic: finalTopic,
    difficulty,
    summary: finalSummary,
    questions: normalizedQuestions,
    inputTokens: totalIn,
    outputTokens: totalOut,
  };
}

