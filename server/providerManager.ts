import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  ProviderId,
  ProviderStatus,
  ProviderTaskCategory,
  ProviderRecoveryState,
  ProviderModelInfo,
  ProviderErrorEntry,
  PartnerProviderPublic,
  PartnerProviderAdmin,
  ProvidersSummary,
} from '../src/types/index.ts';

type HealthCheckKind =
  | 'openai-models'
  | 'anthropic-models'
  | 'gemini-models'
  | 'bfl-probe'
  | 'fal-probe';

interface ProviderDefinition {
  id: ProviderId;
  order: number;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  isSpecialPartner?: boolean;
  specialBadge?: string;
  relationshipLabel: string;
  envVarName: string;
  logoFile: string;
  logoSourceUrl: string;
  healthCheckKind: HealthCheckKind;
  healthEndpoint: string;
  chatEndpoint?: string;
  imageEndpoint?: string;
  docsUrl: string;
  capabilities: string[];
  supportedTasks: ProviderTaskCategory[];
  models: Array<{
    id: string;
    label: string;
    tasks: ProviderTaskCategory[];
  }>;
  routingPriority: {
    chat?: number;
    coding?: number;
    reasoning?: number;
    vision?: number;
    document?: number;
    image?: number;
    imageEdit?: number;
  };
}

interface ProviderRuntimeState {
  status: ProviderStatus;
  statusMessage: string;
  manualDisabled: boolean;
  lastCheckedAt: string | null;
  lastSuccessAt: string | null;
  lastRequestSuccessAt: string | null;
  /** Strictly tracks successful response latency only (never failed requests) */
  lastSuccessLatencyMs: number | null;
  successLatencySamples: number[];
  cooldownUntilMs: number | null;
  consecutiveFailures: number;
  totalChecks: number;
  successfulChecks: number;
  requestSuccessCount: number;
  requestFailureCount: number;
  disabledModels: Map<string, string>;
  errorHistory: ProviderErrorEntry[];
  inFlightCheck: Promise<PartnerProviderAdmin> | null;
}

const PARTNER_LOGOS_DIR = path.resolve(process.cwd(), 'public', 'partner-logos');

const PROVIDER_DEFINITIONS: ProviderDefinition[] = [
  {
    id: 'openrouter',
    order: 1,
    name: 'OpenRouter',
    shortName: 'OpenRouter',
    tagline: 'Unified multi-model API gateway',
    description:
      'Routes chat, coding, and reasoning requests across multiple frontier and open-weight models through a single OpenAI-compatible API.',
    relationshipLabel: 'Multi-Model API Integration',
    envVarName: 'OPENROUTER_API_KEY',
    logoFile: 'openrouter.png',
    logoSourceUrl: 'https://openrouter.ai/apple-touch-icon.png',
    healthCheckKind: 'openai-models',
    healthEndpoint: 'https://openrouter.ai/api/v1/models',
    chatEndpoint: 'https://openrouter.ai/api/v1/chat/completions',
    docsUrl: 'https://openrouter.ai/docs',
    capabilities: ['Multi-Model Routing', 'Streaming Chat', 'Code Generation', 'Reasoning Models'],
    supportedTasks: ['Multi-Model Routing', 'General Chat', 'Coding', 'Reasoning', 'Document Analysis'],
    models: [
      { id: 'openai/gpt-4o-mini', label: 'GPT-4o Mini (via OpenRouter)', tasks: ['General Chat', 'Coding', 'Multi-Model Routing', 'Document Analysis'] },
      { id: 'anthropic/claude-3.5-sonnet', label: 'Claude 3.5 Sonnet (via OpenRouter)', tasks: ['Coding', 'Reasoning', 'Multi-Model Routing', 'Document Analysis'] },
      { id: 'deepseek/deepseek-chat-v3-0324', label: 'DeepSeek V3 (via OpenRouter)', tasks: ['Coding', 'Reasoning', 'Multi-Model Routing'] },
    ],
    routingPriority: { chat: 50, coding: 45, reasoning: 45, document: 45 },
  },
  {
    id: 'chutes',
    order: 2,
    name: 'Chutes',
    shortName: 'Chutes',
    tagline: 'Serverless open-weight AI inference',
    description:
      'Serverless GPU inference platform providing OpenAI-compatible access to open-source reasoning, coding, and general chat models.',
    relationshipLabel: 'Serverless Inference Integration',
    envVarName: 'CHUTES_API_KEY',
    logoFile: 'chutes.png',
    logoSourceUrl: 'https://chutes.ai/apple-touch-icon.png',
    healthCheckKind: 'openai-models',
    healthEndpoint: 'https://llm.chutes.ai/v1/models',
    chatEndpoint: 'https://llm.chutes.ai/v1/chat/completions',
    docsUrl: 'https://chutes.ai/docs',
    capabilities: ['Multi-Model Routing', 'Open-Weight Inference', 'Streaming Chat', 'Coding'],
    supportedTasks: ['Multi-Model Routing', 'General Chat', 'Coding', 'Reasoning'],
    models: [
      { id: 'deepseek-ai/DeepSeek-V3-0324', label: 'DeepSeek V3 (Chutes)', tasks: ['General Chat', 'Coding', 'Multi-Model Routing'] },
      { id: 'deepseek-ai/DeepSeek-R1', label: 'DeepSeek R1 (Chutes)', tasks: ['Reasoning', 'Coding', 'Multi-Model Routing'] },
    ],
    routingPriority: { chat: 55, coding: 50, reasoning: 50 },
  },
  {
    id: 'bfl',
    order: 3,
    name: 'Black Forest Labs (FLUX)',
    shortName: 'FLUX (BFL)',
    tagline: 'High-fidelity image synthesis & editing',
    description:
      'Official Black Forest Labs API powering FLUX image generation and FLUX Kontext conversational image editing.',
    relationshipLabel: 'Image Generation Integration',
    envVarName: 'BFL_API_KEY',
    logoFile: 'bfl.png',
    logoSourceUrl: 'https://docs.bfl.ai/favicon.ico',
    healthCheckKind: 'bfl-probe',
    healthEndpoint: 'https://api.bfl.ai/v1/get_result?id=00000000-0000-0000-0000-000000000000',
    imageEndpoint: 'https://api.bfl.ai/v1/flux-pro-1.1',
    docsUrl: 'https://docs.bfl.ai',
    capabilities: ['Photorealistic Image Generation', 'FLUX Kontext Editing', 'Custom Aspect Ratios'],
    supportedTasks: ['Image Generation', 'Image Editing'],
    models: [
      { id: 'flux-pro-1.1', label: 'FLUX 1.1 Pro', tasks: ['Image Generation'] },
      { id: 'flux-kontext-pro', label: 'FLUX Kontext Pro', tasks: ['Image Generation', 'Image Editing'] },
    ],
    routingPriority: { image: 15, imageEdit: 18 },
  },
  {
    id: 'fal',
    order: 4,
    name: 'fal.ai',
    shortName: 'fal.ai',
    tagline: 'Low-latency generative media inference',
    description:
      'High-speed generative media platform hosting FLUX and diffusion image endpoints with real-time inference.',
    relationshipLabel: 'Generative Media Integration',
    envVarName: 'FAL_KEY',
    logoFile: 'fal.svg',
    logoSourceUrl: 'https://fal.ai/docs/favicon.svg',
    healthCheckKind: 'fal-probe',
    healthEndpoint: 'https://api.fal.ai/v1/models?limit=1',
    imageEndpoint: 'https://fal.run/fal-ai/flux/schnell',
    docsUrl: 'https://docs.fal.ai',
    capabilities: ['Fast Image Generation', 'FLUX Schnell & Dev', 'High-Throughput Media API'],
    supportedTasks: ['Image Generation'],
    models: [
      { id: 'fal-ai/flux/schnell', label: 'FLUX.1 Schnell (fal.ai)', tasks: ['Image Generation'] },
      { id: 'fal-ai/flux/dev', label: 'FLUX.1 Dev (fal.ai)', tasks: ['Image Generation'] },
    ],
    routingPriority: { image: 20 },
  },
  {
    id: 'openai',
    order: 5,
    name: 'OpenAI',
    shortName: 'OpenAI',
    tagline: 'General, coding, vision & image models',
    description:
      'OpenAI Platform API supporting GPT-4o, o-series reasoning models, vision understanding, document analysis, and GPT Image generation.',
    relationshipLabel: 'Model Provider Integration',
    envVarName: 'OPENAI_API_KEY',
    logoFile: 'openai.svg',
    logoSourceUrl: 'https://openai.com/favicon.svg',
    healthCheckKind: 'openai-models',
    healthEndpoint: 'https://api.openai.com/v1/models',
    chatEndpoint: 'https://api.openai.com/v1/chat/completions',
    imageEndpoint: 'https://api.openai.com/v1/images/generations',
    docsUrl: 'https://platform.openai.com/docs',
    capabilities: ['Streaming Chat', 'Code Generation', 'Structured Reasoning', 'Image Understanding', 'OpenAI Images'],
    supportedTasks: ['General Chat', 'Coding', 'Reasoning', 'Image Generation', 'Image Understanding', 'Document Analysis'],
    models: [
      { id: 'gpt-4o-mini', label: 'GPT-4o Mini', tasks: ['General Chat', 'Coding', 'Image Understanding', 'Document Analysis'] },
      { id: 'gpt-4o', label: 'GPT-4o', tasks: ['General Chat', 'Coding', 'Image Understanding', 'Document Analysis'] },
      { id: 'o3-mini', label: 'o3-mini', tasks: ['Reasoning', 'Coding'] },
      { id: 'gpt-image-1', label: 'GPT Image 1', tasks: ['Image Generation'] },
    ],
    routingPriority: { chat: 30, coding: 24, reasoning: 24, vision: 20, document: 22, image: 12 },
  },
  {
    id: 'google-gemini',
    order: 6,
    name: 'Google Gemini',
    shortName: 'Google Gemini',
    tagline: 'Multimodal chat, search grounding & Nano Banana',
    description:
      'Secondary streaming chat engine, live Google Search grounding provider, document & vision understanding, voice TTS, and Nano Banana image generation/editing.',
    relationshipLabel: 'Core Multimodal Integration',
    envVarName: 'GEMINI_API_KEY',
    logoFile: 'google-gemini.svg',
    logoSourceUrl: 'https://www.gstatic.com/lamda/images/gemini_sparkle_v002_d4735304ff6292a690345.svg',
    healthCheckKind: 'gemini-models',
    healthEndpoint: 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=20',
    docsUrl: 'https://ai.google.dev/gemini-api/docs',
    capabilities: ['Streaming Chat', 'Google Search Grounding', 'Nano Banana Image Gen & Edit', 'Vision & Document Analysis'],
    supportedTasks: ['General Chat', 'Reasoning', 'Coding', 'Image Generation', 'Image Editing', 'Image Understanding', 'Document Analysis'],
    models: [
      { id: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash Lite', tasks: ['General Chat', 'Coding', 'Image Understanding', 'Document Analysis'] },
      { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', tasks: ['Reasoning', 'Coding', 'General Chat', 'Document Analysis'] },
      { id: 'gemini-3.1-flash-lite-image', label: 'Nano Banana (Flash Image)', tasks: ['Image Generation', 'Image Editing'] },
      { id: 'gemini-nano-banana-2.1', label: 'Nano Banana 2.1', tasks: ['Image Generation', 'Image Editing'] },
    ],
    routingPriority: { chat: 10, coding: 12, reasoning: 12, vision: 10, document: 10, image: 10, imageEdit: 10 },
  },
  {
    id: 'google-ai-studio',
    order: 7,
    name: 'Google AI Studio',
    shortName: 'Google AI Studio',
    tagline: 'Special technology build & developer platform',
    description:
      'Special technology platform used to build, host, and verify Gemi AI integrations with official Gemini API developer tooling.',
    isSpecialPartner: true,
    specialBadge: 'Special Technology Platform',
    relationshipLabel: 'Special Technology Platform',
    envVarName: 'GEMINI_API_KEY',
    logoFile: 'google-ai-studio.png',
    logoSourceUrl: 'https://www.gstatic.com/aistudio/ai_studio_favicon_2_64x64.png',
    healthCheckKind: 'gemini-models',
    healthEndpoint: 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=20',
    docsUrl: 'https://aistudio.google.com',
    capabilities: ['Gemini API Access', 'Multimodal Prototyping', 'Search Grounding', 'Developer Tooling'],
    supportedTasks: ['Platform & Tooling', 'General Chat', 'Image Understanding', 'Document Analysis'],
    models: [
      { id: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash Lite', tasks: ['General Chat', 'Coding', 'Image Understanding', 'Document Analysis'] },
      { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', tasks: ['Reasoning', 'Coding', 'General Chat'] },
    ],
    routingPriority: {},
  },
  {
    id: 'anthropic',
    order: 8,
    name: 'Anthropic (Claude)',
    shortName: 'Anthropic (Claude)',
    tagline: 'High-precision coding, vision & document reasoning',
    description:
      'Anthropic Messages API offering Claude models engineered for software engineering, long-context document analysis, nuanced reasoning, and vision comprehension.',
    relationshipLabel: 'Model Provider Integration',
    envVarName: 'ANTHROPIC_API_KEY',
    logoFile: 'anthropic.png',
    logoSourceUrl: 'https://www.anthropic.com/images/icons/apple-touch-icon.png',
    healthCheckKind: 'anthropic-models',
    healthEndpoint: 'https://api.anthropic.com/v1/models',
    chatEndpoint: 'https://api.anthropic.com/v1/messages',
    docsUrl: 'https://docs.anthropic.com',
    capabilities: ['Code Generation & Debugging', 'Deep Reasoning', 'Document Analysis', 'Image Understanding'],
    supportedTasks: ['Coding', 'Reasoning', 'General Chat', 'Image Understanding', 'Document Analysis'],
    models: [
      { id: 'claude-3-5-haiku-latest', label: 'Claude 3.5 Haiku', tasks: ['General Chat', 'Coding', 'Document Analysis'] },
      { id: 'claude-3-7-sonnet-latest', label: 'Claude 3.7 Sonnet', tasks: ['Coding', 'Reasoning', 'Image Understanding', 'Document Analysis'] },
    ],
    routingPriority: { chat: 32, coding: 18, reasoning: 20, vision: 24, document: 18 },
  },
  {
    id: 'deepseek',
    order: 9,
    name: 'DeepSeek',
    shortName: 'DeepSeek',
    tagline: 'Specialized coding & chain-of-thought reasoning',
    description:
      'DeepSeek API providing high-efficiency coding synthesis and step-by-step mathematical and algorithmic reasoning.',
    relationshipLabel: 'Model Provider Integration',
    envVarName: 'DEEPSEEK_API_KEY',
    logoFile: 'deepseek.png',
    logoSourceUrl: 'https://cdn.deepseek.com/chat/icon.png',
    healthCheckKind: 'openai-models',
    healthEndpoint: 'https://api.deepseek.com/models',
    chatEndpoint: 'https://api.deepseek.com/chat/completions',
    docsUrl: 'https://api-docs.deepseek.com',
    capabilities: ['Step-by-Step Reasoning', 'Code Synthesis', 'Streaming Chat'],
    supportedTasks: ['Coding', 'Reasoning', 'General Chat'],
    models: [
      { id: 'deepseek-chat', label: 'DeepSeek Chat (V3)', tasks: ['General Chat', 'Coding'] },
      { id: 'deepseek-reasoner', label: 'DeepSeek Reasoner (R1)', tasks: ['Reasoning', 'Coding'] },
    ],
    routingPriority: { chat: 36, coding: 20, reasoning: 18 },
  },
  {
    id: 'groq',
    order: 10,
    name: 'Groq',
    shortName: 'Groq',
    tagline: 'Ultra-low-latency primary streaming inference',
    description:
      'Primary high-speed LPU inference engine powering Gemi AI sub-second first-token streaming for general chat, coding, and deep reasoning.',
    relationshipLabel: 'Primary Core Integration',
    envVarName: 'GROQ_API_KEY',
    logoFile: 'groq.png',
    logoSourceUrl: 'https://groq.com/apple-touch-icon.png',
    healthCheckKind: 'openai-models',
    healthEndpoint: 'https://api.groq.com/openai/v1/models',
    chatEndpoint: 'https://api.groq.com/openai/v1/chat/completions',
    docsUrl: 'https://console.groq.com/docs',
    capabilities: ['Sub-Second Streaming', 'Fast General Chat', 'Code Generation', 'Deep Reasoning'],
    supportedTasks: ['General Chat', 'Coding', 'Reasoning'],
    models: [
      { id: 'qwen/qwen3.8-27b', label: 'Qwen 3.8 27B (Fast)', tasks: ['General Chat', 'Coding'] },
      { id: 'openai/gpt-oss-120b', label: 'GPT-OSS 120B (Smart)', tasks: ['Reasoning', 'Coding', 'General Chat'] },
      { id: 'openai/gpt-oss-20b', label: 'GPT-OSS 20B (Backup)', tasks: ['General Chat'] },
    ],
    routingPriority: { chat: 1, coding: 1, reasoning: 1 },
  },
  {
    id: 'mistral',
    order: 11,
    name: 'Mistral AI',
    shortName: 'Mistral AI',
    tagline: 'Multilingual chat & Codestral engineering models',
    description:
      'Mistral AI La Plateforme API delivering fast multilingual chat, document processing, and dedicated Codestral models for software development.',
    relationshipLabel: 'Model Provider Integration',
    envVarName: 'MISTRAL_API_KEY',
    logoFile: 'mistral.svg',
    logoSourceUrl: 'https://docs.mistral.ai/img/logo.svg',
    healthCheckKind: 'openai-models',
    healthEndpoint: 'https://api.mistral.ai/v1/models',
    chatEndpoint: 'https://api.mistral.ai/v1/chat/completions',
    docsUrl: 'https://docs.mistral.ai',
    capabilities: ['Codestral Coding', 'Multilingual Chat', 'Reasoning', 'Document Analysis'],
    supportedTasks: ['Coding', 'General Chat', 'Reasoning', 'Document Analysis'],
    models: [
      { id: 'mistral-small-latest', label: 'Mistral Small', tasks: ['General Chat', 'Document Analysis'] },
      { id: 'codestral-latest', label: 'Codestral', tasks: ['Coding'] },
      { id: 'mistral-large-latest', label: 'Mistral Large', tasks: ['Reasoning', 'Coding', 'General Chat', 'Document Analysis'] },
    ],
    routingPriority: { chat: 38, coding: 28, reasoning: 34, document: 36 },
  },
  {
    id: 'sambanova',
    order: 12,
    name: 'SambaNova',
    shortName: 'SambaNova',
    tagline: 'High-throughput RDU inference fallback',
    description:
      'SambaNova Cloud API offering rapid open-weight inference designed as an optional high-speed chat, coding, and reasoning fallback.',
    relationshipLabel: 'Optional Fallback Integration',
    envVarName: 'SAMBANOVA_API_KEY',
    logoFile: 'sambanova.png',
    logoSourceUrl: 'https://23945802.fs1.hubspotusercontent-na1.net/hubfs/23945802/sambanova-favicon.png',
    healthCheckKind: 'openai-models',
    healthEndpoint: 'https://api.sambanova.ai/v1/models',
    chatEndpoint: 'https://api.sambanova.ai/v1/chat/completions',
    docsUrl: 'https://docs.sambanova.ai',
    capabilities: ['High-Speed Inference', 'Streaming Chat', 'Code Assistance', 'Fallback Resilience'],
    supportedTasks: ['General Chat', 'Coding', 'Reasoning'],
    models: [
      { id: 'Meta-Llama-3.3-70B-Instruct', label: 'Llama 3.3 70B Instruct', tasks: ['General Chat', 'Coding'] },
      { id: 'DeepSeek-R1-Distill-Llama-70B', label: 'DeepSeek R1 Distill 70B', tasks: ['Reasoning', 'Coding'] },
    ],
    routingPriority: { chat: 42, coding: 42, reasoning: 42 },
  },
];

const DEFINITIONS_BY_ID = new Map<ProviderId, ProviderDefinition>(
  PROVIDER_DEFINITIONS.map((def) => [def.id, def])
);

const MAX_ERROR_HISTORY = 20;
const MAX_LATENCY_SAMPLES = 20;
const HEALTH_CHECK_TIMEOUT_MS = 6500;
const RATE_LIMIT_COOLDOWN_MS = 45_000;
const QUOTA_COOLDOWN_MS = 5 * 60_000;
const OFFLINE_COOLDOWN_MS = 60_000;
const RECOVERY_INTERVAL_MS = 90_000;

function sanitizeErrorText(raw: string): string {
  const cleaned = String(raw || 'Unknown upstream error')
    .replace(/(Bearer|Key)\s+[A-Za-z0-9._-]{8,}/gi, '$1 [REDACTED]')
    .replace(/\b(?:sk-or|sk-ant|sk-proj|sk|gsk|AIza|fal|bfl)[-_][a-zA-Z0-9._-]{10,}\b/g, '[REDACTED_KEY]')
    .replace(/([?&](?:key|api_key|token)=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.slice(0, 220) || 'Provider request failed';
}

function getApiKeyForProvider(def: ProviderDefinition): string {
  return (process.env[def.envVarName] || '').trim();
}

function isProviderConfigured(def: ProviderDefinition): boolean {
  return getApiKeyForProvider(def).length > 0;
}

function verifyLocalLogoAsset(def: ProviderDefinition): {
  logoUrl: string | null;
  logoSourceUrl: string | null;
  logoVerified: boolean;
} {
  try {
    const filePath = path.join(PARTNER_LOGOS_DIR, def.logoFile);
    const stat = fs.statSync(filePath);
    if (stat.isFile() && stat.size >= 80) {
      return {
        logoUrl: `/partner-logos/${def.logoFile}`,
        logoSourceUrl: def.logoSourceUrl,
        logoVerified: true,
      };
    }
  } catch {
    // Missing or unreadable logo asset -> honestly report unverified
  }
  return {
    logoUrl: null,
    logoSourceUrl: null,
    logoVerified: false,
  };
}

class ProviderManager {
  private states = new Map<ProviderId, ProviderRuntimeState>();
  private logoVerificationCache = new Map<
    ProviderId,
    { logoUrl: string | null; logoSourceUrl: string | null; logoVerified: boolean }
  >();
  private initialCheckStarted = false;
  private recoveryTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    for (const def of PROVIDER_DEFINITIONS) {
      const configured = isProviderConfigured(def);
      this.logoVerificationCache.set(def.id, verifyLocalLogoAsset(def));
      this.states.set(def.id, {
        status: configured ? 'CHECKING' : 'NOT CONFIGURED',
        statusMessage: configured
          ? 'Awaiting initial live API verification'
          : `No server API credentials configured (${def.envVarName})`,
        manualDisabled: false,
        lastCheckedAt: null,
        lastSuccessAt: null,
        lastRequestSuccessAt: null,
        lastSuccessLatencyMs: null,
        successLatencySamples: [],
        cooldownUntilMs: null,
        consecutiveFailures: 0,
        totalChecks: 0,
        successfulChecks: 0,
        requestSuccessCount: 0,
        requestFailureCount: 0,
        disabledModels: new Map(),
        errorHistory: [],
        inFlightCheck: null,
      });
    }

    this.startRecoveryLoop();
  }

  private startRecoveryLoop() {
    if (this.recoveryTimer) return;
    this.recoveryTimer = setInterval(() => {
      const now = Date.now();
      for (const def of PROVIDER_DEFINITIONS) {
        if (!isProviderConfigured(def)) continue;
        const st = this.states.get(def.id)!;
        if (st.manualDisabled || st.inFlightCheck) continue;
        const needsRecovery =
          st.status === 'OFFLINE' ||
          st.status === 'MODEL UNAVAILABLE' ||
          st.status === 'INVALID KEY';

        if (needsRecovery && (!st.cooldownUntilMs || now >= st.cooldownUntilMs)) {
          this.verifyProvider(def.id).catch(() => {});
        }
      }
    }, RECOVERY_INTERVAL_MS);

    if (typeof this.recoveryTimer.unref === 'function') {
      this.recoveryTimer.unref();
    }
  }

  public isValidProviderId(id: string): id is ProviderId {
    return DEFINITIONS_BY_ID.has(id as ProviderId);
  }

  public getDefinition(id: ProviderId): ProviderDefinition | undefined {
    return DEFINITIONS_BY_ID.get(id);
  }

  public ensureInitialVerification(): void {
    if (this.initialCheckStarted) return;
    this.initialCheckStarted = true;
    this.verifyAllConfiguredProviders().catch(() => {});
  }

  private pushError(
    state: ProviderRuntimeState,
    status: ProviderStatus,
    code: string,
    message: string,
    modelId?: string
  ) {
    state.errorHistory.unshift({
      id: `err_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      timestamp: new Date().toISOString(),
      status,
      code,
      message: sanitizeErrorText(message),
      modelId,
    });
    if (state.errorHistory.length > MAX_ERROR_HISTORY) {
      state.errorHistory.length = MAX_ERROR_HISTORY;
    }
  }

  /** Record latency ONLY on verified successful responses — never failed requests */
  private recordSuccessLatency(state: ProviderRuntimeState, latencyMs: number) {
    const rounded = Math.max(1, Math.round(latencyMs));
    state.lastSuccessLatencyMs = rounded;
    state.successLatencySamples.push(rounded);
    if (state.successLatencySamples.length > MAX_LATENCY_SAMPLES) {
      state.successLatencySamples.shift();
    }
  }

  private computeAvgSuccessLatency(state: ProviderRuntimeState): number | null {
    if (state.successLatencySamples.length === 0) return null;
    const sum = state.successLatencySamples.reduce((a, b) => a + b, 0);
    return Math.round(sum / state.successLatencySamples.length);
  }

  private computeUptimePercent(state: ProviderRuntimeState): number | null {
    const totalEvents = state.totalChecks + state.requestSuccessCount + state.requestFailureCount;
    if (totalEvents === 0) return null;
    const totalSuccess = state.successfulChecks + state.requestSuccessCount;
    return Math.round((totalSuccess / totalEvents) * 1000) / 10;
  }

  private computeRecoveryState(def: ProviderDefinition, state: ProviderRuntimeState): ProviderRecoveryState {
    if (!isProviderConfigured(def)) return 'not-configured';
    if (state.manualDisabled) return 'manual-disabled';
    if (state.status === 'CHECKING' || state.inFlightCheck) return 'recovering';
    if (
      state.cooldownUntilMs !== null ||
      state.status === 'OFFLINE' ||
      state.status === 'INVALID KEY' ||
      state.status === 'QUOTA EXCEEDED' ||
      state.status === 'MODEL UNAVAILABLE'
    ) {
      return 'scheduled';
    }
    return 'healthy';
  }

  private classifyHttpFailure(
    httpStatus: number,
    bodyText: string,
    retryAfterHeader?: string | null
  ): { status: ProviderStatus; code: string; message: string; cooldownMs: number | null; modelOnly?: boolean } {
    const lower = bodyText.toLowerCase();

    if (
      httpStatus === 401 ||
      httpStatus === 403 ||
      lower.includes('invalid api key') ||
      lower.includes('api_key_invalid') ||
      lower.includes('unauthorized')
    ) {
      return {
        status: 'INVALID KEY',
        code: `HTTP_${httpStatus}`,
        message: 'API authentication failed. Verify server credentials.',
        cooldownMs: 3 * 60_000,
      };
    }

    if (
      httpStatus === 402 ||
      (httpStatus === 429 &&
        (lower.includes('quota') ||
          lower.includes('billing') ||
          lower.includes('credit') ||
          lower.includes('insufficient') ||
          lower.includes('exhausted')))
    ) {
      return {
        status: 'QUOTA EXCEEDED',
        code: `HTTP_${httpStatus}_QUOTA`,
        message: 'Provider quota or billing limit reached.',
        cooldownMs: QUOTA_COOLDOWN_MS,
      };
    }

    if (httpStatus === 429 || lower.includes('rate limit') || lower.includes('too many requests')) {
      const retrySec = retryAfterHeader ? Number(retryAfterHeader) : NaN;
      const cooldownMs =
        Number.isFinite(retrySec) && retrySec > 0 && retrySec <= 600
          ? retrySec * 1000
          : RATE_LIMIT_COOLDOWN_MS;
      return {
        status: 'OFFLINE',
        code: 'HTTP_429_RATE_LIMIT',
        message: `Rate limit reached; automatic retry scheduled after ${Math.round(cooldownMs / 1000)}s.`,
        cooldownMs,
      };
    }

    if (
      httpStatus === 404 ||
      lower.includes('model_not_found') ||
      lower.includes('model not found') ||
      lower.includes('unsupported model') ||
      lower.includes('does not exist')
    ) {
      return {
        status: 'MODEL UNAVAILABLE',
        code: `HTTP_${httpStatus}_MODEL`,
        message: 'Selected model is unavailable for this account or region.',
        cooldownMs: 2 * 60_000,
        modelOnly: true,
      };
    }

    if (httpStatus >= 500) {
      return {
        status: 'OFFLINE',
        code: `HTTP_${httpStatus}`,
        message: `Upstream server error (HTTP ${httpStatus}).`,
        cooldownMs: OFFLINE_COOLDOWN_MS,
      };
    }

    return {
      status: 'OFFLINE',
      code: `HTTP_${httpStatus}`,
      message: sanitizeErrorText(bodyText || `Unexpected response (HTTP ${httpStatus})`),
      cooldownMs: OFFLINE_COOLDOWN_MS,
    };
  }

  public recordProviderSuccess(id: ProviderId, latencyMs: number, modelId?: string): void {
    const def = DEFINITIONS_BY_ID.get(id);
    const state = this.states.get(id);
    if (!def || !state) return;

    const nowIso = new Date().toISOString();
    state.status = 'ACTIVE';
    state.statusMessage = 'Verified live API connection';
    state.lastSuccessAt = nowIso;
    state.lastRequestSuccessAt = nowIso;
    state.lastCheckedAt = nowIso;
    state.cooldownUntilMs = null;
    state.consecutiveFailures = 0;
    state.requestSuccessCount += 1;
    this.recordSuccessLatency(state, latencyMs);

    if (modelId) {
      state.disabledModels.delete(modelId);
    }
  }

  public recordProviderFailure(
    id: ProviderId,
    errorOrStatus: unknown,
    modelId?: string
  ): void {
    const def = DEFINITIONS_BY_ID.get(id);
    const state = this.states.get(id);
    if (!def || !state) return;

    if (!isProviderConfigured(def)) {
      state.status = 'NOT CONFIGURED';
      state.statusMessage = `No server API credentials configured (${def.envVarName})`;
      return;
    }

    const rawMsg =
      errorOrStatus instanceof Error
        ? errorOrStatus.message
        : typeof errorOrStatus === 'string'
        ? errorOrStatus
        : String(errorOrStatus || 'Provider request failed');
    const lower = rawMsg.toLowerCase();

    const httpMatch = rawMsg.match(/\b(401|402|403|404|408|429|500|502|503|504)\b/);
    const httpStatus = httpMatch ? Number(httpMatch[1]) : 0;

    state.lastCheckedAt = new Date().toISOString();
    state.consecutiveFailures += 1;
    state.requestFailureCount += 1;
    // NOTE: Deliberately do NOT record failed request duration as successful response latency.

    // 404 / unsupported / unavailable model disables ONLY that specific model route
    if (
      modelId &&
      (httpStatus === 404 ||
        lower.includes('model_not_found') ||
        lower.includes('model not found') ||
        lower.includes('model_not_available') ||
        lower.includes('currently not available') ||
        lower.includes('unsupported model') ||
        lower.includes('not_found'))
    ) {
      state.disabledModels.set(modelId, 'Model unavailable on this account');
      this.pushError(state, 'MODEL UNAVAILABLE', 'MODEL_UNAVAILABLE', `${modelId}: ${rawMsg}`, modelId);
      const anyRemaining = def.models.some((m) => !state.disabledModels.has(m.id));
      if (!anyRemaining) {
        state.status = 'MODEL UNAVAILABLE';
        state.statusMessage = 'Configured models are currently unavailable.';
      }
      return;
    }

    // Quota / billing / credit exhaustion (checked BEFORE 401/403 so 403 Exhausted balance or 400 credit balance classify accurately)
    const isBillingOrQuotaFailure =
      httpStatus === 402 ||
      lower.includes('insufficient credits') ||
      lower.includes('insufficient balance') ||
      lower.includes('exhausted balance') ||
      lower.includes('credit balance is too low') ||
      lower.includes('no credits remaining') ||
      lower.includes('out of credits') ||
      ((httpStatus === 429 || lower.includes('resource_exhausted')) &&
        (lower.includes('quota') ||
          lower.includes('billing') ||
          lower.includes('credit') ||
          lower.includes('paid') ||
          lower.includes('exhausted')));

    if (isBillingOrQuotaFailure) {
      // Isolate paid-tier image model quota without taking down working text models
      if (
        id === 'google-gemini' &&
        modelId &&
        (modelId.includes('image') || modelId.includes('nano-banana'))
      ) {
        state.disabledModels.set(modelId, 'Billing or quota required for image generation');
        this.pushError(state, 'QUOTA EXCEEDED', 'IMAGE_QUOTA', `${modelId}: ${rawMsg}`, modelId);
        return;
      }

      state.status = 'QUOTA EXCEEDED';
      state.statusMessage = 'Provider quota or credit balance exhausted; excluded until recovery.';
      state.cooldownUntilMs = Date.now() + QUOTA_COOLDOWN_MS;
      this.pushError(state, 'QUOTA EXCEEDED', 'QUOTA_EXCEEDED', rawMsg, modelId);
      return;
    }

    // 401 / 403 invalid credentials -> disable affected provider routing (retain credentials)
    if (
      httpStatus === 401 ||
      httpStatus === 403 ||
      lower.includes('api_key_invalid') ||
      lower.includes('invalid api key') ||
      lower.includes('unauthorized') ||
      lower.includes('permission_denied')
    ) {
      state.status = 'INVALID KEY';
      state.statusMessage = 'Authentication failed. Routing excluded until verified.';
      state.cooldownUntilMs = Date.now() + 3 * 60_000;
      this.pushError(state, 'INVALID KEY', 'AUTH_FAILED', rawMsg, modelId);
      return;
    }

    // 429 transient rate limit -> temporary cooldown
    if (httpStatus === 429 || lower.includes('rate limit') || lower.includes('too many requests')) {
      state.status = 'OFFLINE';
      state.statusMessage = 'Rate limited; cooling down before automatic retry.';
      state.cooldownUntilMs = Date.now() + RATE_LIMIT_COOLDOWN_MS;
      this.pushError(state, 'OFFLINE', 'RATE_LIMITED', rawMsg, modelId);
      return;
    }

    // Timeout or 5xx server error -> log & apply temporary exclusion with automatic fallback
    const isTimeout = lower.includes('timeout') || lower.includes('abort') || httpStatus === 408;
    this.pushError(
      state,
      'OFFLINE',
      isTimeout ? 'TIMEOUT' : httpStatus >= 500 ? `HTTP_${httpStatus}` : 'UPSTREAM_ERROR',
      rawMsg,
      modelId
    );

    if (state.consecutiveFailures >= 2 || httpStatus >= 500) {
      state.status = 'OFFLINE';
      state.statusMessage = isTimeout
        ? 'Provider request timed out; failing over to healthy providers.'
        : 'Upstream server error; temporarily excluded with fallback active.';
      state.cooldownUntilMs = Date.now() + OFFLINE_COOLDOWN_MS;
    }
  }

  public isProviderHealthyForRouting(id: ProviderId, modelId?: string): boolean {
    const def = DEFINITIONS_BY_ID.get(id);
    const state = this.states.get(id);
    if (!def || !state) return false;
    if (!isProviderConfigured(def)) return false;
    if (state.manualDisabled) return false;

    if (modelId && state.disabledModels.has(modelId)) {
      return false;
    }

    const now = Date.now();
    if (state.cooldownUntilMs !== null && now < state.cooldownUntilMs) {
      return false;
    }

    if (
      state.status === 'INVALID KEY' ||
      state.status === 'QUOTA EXCEEDED' ||
      state.status === 'MODEL UNAVAILABLE'
    ) {
      return state.cooldownUntilMs !== null && now >= state.cooldownUntilMs;
    }

    return true;
  }

  public setProviderEnabled(id: ProviderId, enabled: boolean): PartnerProviderAdmin {
    const def = DEFINITIONS_BY_ID.get(id);
    const state = this.states.get(id);
    if (!def || !state) {
      throw new Error(`Unknown provider: ${id}`);
    }

    state.manualDisabled = !enabled;
    if (enabled) {
      state.cooldownUntilMs = null;
      state.consecutiveFailures = 0;
      if (isProviderConfigured(def)) {
        state.status = 'CHECKING';
        state.statusMessage = 'Re-enabled; running live verification...';
        this.verifyProvider(id).catch(() => {});
      } else {
        state.status = 'NOT CONFIGURED';
        state.statusMessage = `No server API credentials configured (${def.envVarName})`;
      }
    } else {
      state.statusMessage = 'Manually disabled by administrator (credentials preserved)';
    }

    return this.buildAdminRecord(def);
  }

  public async verifyProvider(id: ProviderId): Promise<PartnerProviderAdmin> {
    const def = DEFINITIONS_BY_ID.get(id);
    const state = this.states.get(id);
    if (!def || !state) {
      throw new Error(`Unknown provider: ${id}`);
    }

    if (state.inFlightCheck) {
      return state.inFlightCheck;
    }

    const runCheck = async (): Promise<PartnerProviderAdmin> => {
      const apiKey = getApiKeyForProvider(def);
      state.lastCheckedAt = new Date().toISOString();

      if (!apiKey) {
        state.status = 'NOT CONFIGURED';
        state.statusMessage = `No server API credentials configured (${def.envVarName})`;
        state.cooldownUntilMs = null;
        return this.buildAdminRecord(def);
      }

      state.status = 'CHECKING';
      state.statusMessage = 'Running live API verification...';
      state.totalChecks += 1;

      const startMs = performance.now();

      try {
        let headers: Record<string, string> = { Accept: 'application/json' };
        const endpoint = def.healthEndpoint;

        if (def.healthCheckKind === 'openai-models') {
          headers = {
            ...headers,
            Authorization: `Bearer ${apiKey}`,
          };
        } else if (def.healthCheckKind === 'anthropic-models') {
          headers = {
            ...headers,
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
          };
        } else if (def.healthCheckKind === 'gemini-models') {
          headers = {
            ...headers,
            'x-goog-api-key': apiKey,
          };
        } else if (def.healthCheckKind === 'bfl-probe') {
          headers = {
            ...headers,
            'x-key': apiKey,
          };
        } else if (def.healthCheckKind === 'fal-probe') {
          headers = {
            ...headers,
            Authorization: `Key ${apiKey}`,
          };
        }

        const response = await fetch(endpoint, {
          method: 'GET',
          headers,
          signal: AbortSignal.timeout(HEALTH_CHECK_TIMEOUT_MS),
        });

        const latencyMs = performance.now() - startMs;
        const bodyText = await response.text().catch(() => '');

        const isBflValidAuthProbe =
          def.healthCheckKind === 'bfl-probe' &&
          (response.ok || response.status === 400 || response.status === 404 || response.status === 422);

        if (response.ok || isBflValidAuthProbe) {
          let verifiedNote = 'Verified live API connection';
          if (response.ok && (def.healthCheckKind === 'openai-models' || def.healthCheckKind === 'gemini-models')) {
            try {
              const json = JSON.parse(bodyText);
              const returnedIds = new Set<string>();
              if (Array.isArray(json?.data)) {
                for (const item of json.data) {
                  if (typeof item?.id === 'string') returnedIds.add(item.id);
                }
              } else if (Array.isArray(json?.models)) {
                for (const item of json.models) {
                  if (typeof item?.name === 'string') {
                    returnedIds.add(item.name.replace(/^models\//, ''));
                  }
                }
              }

              if (returnedIds.size > 0) {
                let matchedCount = 0;
                for (const m of def.models) {
                  if (returnedIds.has(m.id)) {
                    matchedCount += 1;
                    state.disabledModels.delete(m.id);
                  }
                }
                if (matchedCount > 0) {
                  verifiedNote = `Verified live API (${matchedCount}/${def.models.length} models confirmed)`;
                }
              }
            } catch {
              // HTTP 200 still confirms live authenticated API access
            }
          }

          const nowIso = new Date().toISOString();
          state.status = 'ACTIVE';
          state.statusMessage = state.manualDisabled
            ? 'API reachable (manually disabled for routing)'
            : verifiedNote;
          state.lastSuccessAt = nowIso;
          state.cooldownUntilMs = null;
          state.consecutiveFailures = 0;
          state.successfulChecks += 1;
          // Record latency ONLY on verified success
          this.recordSuccessLatency(state, latencyMs);

          state.inFlightCheck = null;
          return this.buildAdminRecord(def);
        }

        // Failed check — NEVER record failed duration as successful response latency
        const classified = this.classifyHttpFailure(
          response.status,
          bodyText,
          response.headers.get('retry-after')
        );
        state.status = classified.status;
        state.statusMessage = classified.message;
        state.cooldownUntilMs = classified.cooldownMs ? Date.now() + classified.cooldownMs : null;
        state.consecutiveFailures += 1;
        this.pushError(state, classified.status, classified.code, classified.message);

        state.inFlightCheck = null;
        return this.buildAdminRecord(def);
      } catch (err: unknown) {
        // Failed check — NEVER record timeout/network duration as successful response latency
        const msg = err instanceof Error ? err.message : String(err);
        const isTimeout = /timeout|abort/i.test(msg);
        state.status = 'OFFLINE';
        state.statusMessage = isTimeout
          ? `Health check timed out after ${(HEALTH_CHECK_TIMEOUT_MS / 1000).toFixed(1)}s`
          : 'Unable to reach provider endpoint';
        state.cooldownUntilMs = Date.now() + OFFLINE_COOLDOWN_MS;
        state.consecutiveFailures += 1;
        this.pushError(state, 'OFFLINE', isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR', msg);

        state.inFlightCheck = null;
        return this.buildAdminRecord(def);
      } finally {
        state.inFlightCheck = null;
      }
    };

    state.inFlightCheck = runCheck();
    return state.inFlightCheck;
  }

  public async verifyAllConfiguredProviders(): Promise<PartnerProviderAdmin[]> {
    const checks = PROVIDER_DEFINITIONS.map((def) => {
      if (!isProviderConfigured(def)) {
        const st = this.states.get(def.id)!;
        st.status = 'NOT CONFIGURED';
        st.statusMessage = `No server API credentials configured (${def.envVarName})`;
        return Promise.resolve(this.buildAdminRecord(def));
      }
      return this.verifyProvider(def.id);
    });
    return Promise.all(checks);
  }

  private buildPublicRecord(def: ProviderDefinition): PartnerProviderPublic {
    const state = this.states.get(def.id)!;
    const logoInfo = this.logoVerificationCache.get(def.id) || verifyLocalLogoAsset(def);
    const configured = isProviderConfigured(def);
    const effectiveStatus: ProviderStatus = !configured ? 'NOT CONFIGURED' : state.status;
    const verifiedIntegration = configured && state.lastSuccessAt !== null && effectiveStatus === 'ACTIVE';

    const categoryBadge: PartnerProviderPublic['categoryBadge'] = def.isSpecialPartner
      ? 'Special Technology Platform'
      : verifiedIntegration
      ? 'Verified Integration'
      : configured
      ? 'Configured'
      : 'Unconfigured';

    const models: ProviderModelInfo[] = def.models.map((m) => {
      const disabledReason = state.disabledModels.get(m.id);
      return {
        id: m.id,
        label: m.label,
        tasks: m.tasks,
        available:
          configured &&
          !state.manualDisabled &&
          !disabledReason &&
          effectiveStatus !== 'INVALID KEY' &&
          effectiveStatus !== 'QUOTA EXCEEDED',
        disabledReason: !configured
          ? 'Provider not configured'
          : state.manualDisabled
          ? 'Manually disabled by administrator'
          : disabledReason || (effectiveStatus === 'INVALID KEY' ? 'Invalid API key' : undefined),
      };
    });

    return {
      id: def.id,
      order: def.order,
      name: def.name,
      shortName: def.shortName,
      tagline: def.tagline,
      description: def.description,
      isSpecialPartner: def.isSpecialPartner,
      specialBadge: def.specialBadge,
      relationshipLabel: def.relationshipLabel,
      categoryBadge,
      logoUrl: logoInfo.logoUrl,
      logoSourceUrl: logoInfo.logoSourceUrl,
      logoVerified: logoInfo.logoVerified,
      configured,
      verifiedIntegration,
      enabled: configured && !state.manualDisabled,
      status: effectiveStatus,
      statusMessage: !configured
        ? 'API credentials not configured on server'
        : state.manualDisabled
        ? 'Disabled by administrator'
        : state.statusMessage,
      capabilities: def.capabilities,
      supportedTasks: def.supportedTasks,
      models,
      docsUrl: def.docsUrl,
      lastCheckedAt: state.lastCheckedAt,
      lastSuccessAt: state.lastSuccessAt,
      lastLatencyMs: state.lastSuccessLatencyMs,
      avgLatencyMs: this.computeAvgSuccessLatency(state),
      requestSuccessCount: state.requestSuccessCount,
      requestFailureCount: state.requestFailureCount,
      uptimePercent: this.computeUptimePercent(state),
      lastError: state.errorHistory[0] || null,
    };
  }

  private buildAdminRecord(def: ProviderDefinition): PartnerProviderAdmin {
    const pub = this.buildPublicRecord(def);
    const state = this.states.get(def.id)!;
    return {
      ...pub,
      envVarName: def.envVarName,
      manualDisabled: state.manualDisabled,
      cooldownUntil: state.cooldownUntilMs ? new Date(state.cooldownUntilMs).toISOString() : null,
      autoRecoveryStatus: this.computeRecoveryState(def, state),
      lastRequestSuccessAt: state.lastRequestSuccessAt,
      consecutiveFailures: state.consecutiveFailures,
      totalChecks: state.totalChecks,
      successfulChecks: state.successfulChecks,
      errorHistory: [...state.errorHistory],
    };
  }

  private computeSummary(records: PartnerProviderPublic[]): ProvidersSummary {
    let configured = 0;
    let active = 0;
    let degraded = 0;
    let disabled = 0;
    let checking = 0;
    let verifiedLogos = 0;
    const activeLatencies: number[] = [];

    for (const p of records) {
      if (p.logoVerified) verifiedLogos += 1;
      if (p.configured) {
        configured += 1;
        if (!p.enabled) {
          disabled += 1;
        } else if (p.status === 'ACTIVE') {
          active += 1;
          if (p.avgLatencyMs !== null) activeLatencies.push(p.avgLatencyMs);
        } else if (p.status === 'CHECKING') {
          checking += 1;
        } else {
          degraded += 1;
        }
      }
    }

    const avgSuccessfulLatencyMs =
      activeLatencies.length > 0
        ? Math.round(activeLatencies.reduce((a, b) => a + b, 0) / activeLatencies.length)
        : null;

    return {
      total: records.length,
      configured,
      unconfigured: records.length - configured,
      active,
      degraded,
      disabled,
      checking,
      verifiedLogos,
      avgSuccessfulLatencyMs,
    };
  }

  public getPublicProviders(): { providers: PartnerProviderPublic[]; summary: ProvidersSummary; updatedAt: string } {
    const providers = PROVIDER_DEFINITIONS.map((def) => this.buildPublicRecord(def));
    return {
      providers,
      summary: this.computeSummary(providers),
      updatedAt: new Date().toISOString(),
    };
  }

  public getPublicProviderById(id: ProviderId): PartnerProviderPublic | null {
    const def = DEFINITIONS_BY_ID.get(id);
    if (!def) return null;
    return this.buildPublicRecord(def);
  }

  public getAdminProviders(): { providers: PartnerProviderAdmin[]; summary: ProvidersSummary; updatedAt: string } {
    const providers = PROVIDER_DEFINITIONS.map((def) => this.buildAdminRecord(def));
    return {
      providers,
      summary: this.computeSummary(providers),
      updatedAt: new Date().toISOString(),
    };
  }

  // ================= TASK-AWARE EXTERNAL ROUTING HELPERS =================

  public getHealthyExternalChatRoutes(
    task: 'chat' | 'coding' | 'reasoning' | 'document'
  ): Array<{ providerId: ProviderId; modelId: string; endpoint: string; kind: 'openai' | 'anthropic' }> {
    const candidates: Array<{
      priority: number;
      providerId: ProviderId;
      modelId: string;
      endpoint: string;
      kind: 'openai' | 'anthropic';
    }> = [];

    for (const def of PROVIDER_DEFINITIONS) {
      if (def.id === 'groq' || def.id === 'google-gemini' || def.id === 'google-ai-studio') continue;
      if (!def.chatEndpoint) continue;
      const priority = def.routingPriority[task];
      if (priority === undefined) continue;
      if (!this.isProviderHealthyForRouting(def.id)) continue;

      const preferredTaskLabel: ProviderTaskCategory =
        task === 'coding'
          ? 'Coding'
          : task === 'reasoning'
          ? 'Reasoning'
          : task === 'document'
          ? 'Document Analysis'
          : 'General Chat';

      const selectedModel =
        def.models.find(
          (m) => m.tasks.includes(preferredTaskLabel) && this.isProviderHealthyForRouting(def.id, m.id)
        ) || def.models.find((m) => this.isProviderHealthyForRouting(def.id, m.id));

      if (!selectedModel) continue;

      candidates.push({
        priority,
        providerId: def.id,
        modelId: selectedModel.id,
        endpoint: def.chatEndpoint,
        kind: def.healthCheckKind === 'anthropic-models' ? 'anthropic' : 'openai',
      });
    }

    candidates.sort((a, b) => a.priority - b.priority);
    return candidates.map(({ providerId, modelId, endpoint, kind }) => ({
      providerId,
      modelId,
      endpoint,
      kind,
    }));
  }

  public async streamExternalChatProvider(params: {
    providerId: ProviderId;
    modelId: string;
    endpoint: string;
    kind: 'openai' | 'anthropic';
    messages: { role: 'system' | 'user' | 'assistant'; content: string }[];
    temperature: number;
    signal: AbortSignal;
    onFirstChunk: () => void;
    onChunk: (text: string) => void;
  }): Promise<string> {
    const def = DEFINITIONS_BY_ID.get(params.providerId);
    if (!def) throw new Error(`Unknown provider: ${params.providerId}`);
    const apiKey = getApiKeyForProvider(def);
    if (!apiKey) throw new Error(`${def.envVarName} not configured`);

    const startMs = performance.now();

    try {
      if (params.kind === 'anthropic') {
        const systemText = params.messages
          .filter((m) => m.role === 'system')
          .map((m) => m.content)
          .join('\n');
        const userAssistant = params.messages
          .filter((m) => m.role !== 'system')
          .map((m) => ({ role: m.role, content: m.content }));

        const response = await fetch(params.endpoint, {
          method: 'POST',
          headers: {
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: params.modelId,
            max_tokens: 2048,
            system: systemText || undefined,
            messages: userAssistant,
            temperature: params.temperature,
            stream: true,
          }),
          signal: params.signal,
        });

        if (!response.ok) {
          const errText = await response.text().catch(() => '');
          throw new Error(`${def.name} HTTP ${response.status}: ${errText.slice(0, 200)}`);
        }
        if (!response.body) throw new Error(`${def.name} stream body unavailable`);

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
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';
            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed.startsWith('data:')) continue;
              const payload = trimmed.slice(5).trim();
              if (!payload) continue;
              try {
                const parsed = JSON.parse(payload);
                const chunkText = parsed?.delta?.text || '';
                if (chunkText) {
                  if (!gotFirst) {
                    gotFirst = true;
                    params.onFirstChunk();
                  }
                  accumulated += chunkText;
                  params.onChunk(chunkText);
                }
              } catch {
                // Ignore partial SSE frame
              }
            }
          }
        } finally {
          reader.releaseLock();
        }

        if (accumulated.length > 0) {
          this.recordProviderSuccess(params.providerId, performance.now() - startMs, params.modelId);
        }
        return accumulated;
      }

      // OpenAI-compatible SSE streaming (OpenRouter, Chutes, OpenAI, DeepSeek, Mistral, SambaNova)
      const headers: Record<string, string> = {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      };
      if (params.providerId === 'openrouter') {
        headers['X-Title'] = 'Gemi AI';
      }

      const response = await fetch(params.endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: params.modelId,
          messages: params.messages,
          temperature: params.temperature,
          stream: true,
        }),
        signal: params.signal,
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw new Error(`${def.name} HTTP ${response.status}: ${errText.slice(0, 200)}`);
      }
      if (!response.body) throw new Error(`${def.name} stream body unavailable`);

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
          const lines = buffer.split('\n');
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
              // Ignore partial JSON frame
            }
          }
        }
      } finally {
        reader.releaseLock();
      }

      if (accumulated.length > 0) {
        this.recordProviderSuccess(params.providerId, performance.now() - startMs, params.modelId);
      }
      return accumulated;
    } catch (err) {
      if (!params.signal.aborted) {
        this.recordProviderFailure(params.providerId, err, params.modelId);
      }
      throw err;
    }
  }

  public async generateExternalChatProvider(params: {
    providerId: ProviderId;
    modelId: string;
    endpoint: string;
    kind: 'openai' | 'anthropic';
    messages: { role: 'system' | 'user' | 'assistant'; content: string }[];
    temperature: number;
    signal: AbortSignal;
  }): Promise<string> {
    const def = DEFINITIONS_BY_ID.get(params.providerId);
    if (!def) throw new Error(`Unknown provider: ${params.providerId}`);
    const apiKey = getApiKeyForProvider(def);
    if (!apiKey) throw new Error(`${def.envVarName} not configured`);

    const startMs = performance.now();

    try {
      if (params.kind === 'anthropic') {
        const systemText = params.messages
          .filter((m) => m.role === 'system')
          .map((m) => m.content)
          .join('\n');
        const userAssistant = params.messages
          .filter((m) => m.role !== 'system')
          .map((m) => ({ role: m.role, content: m.content }));

        const response = await fetch(params.endpoint, {
          method: 'POST',
          headers: {
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: params.modelId,
            max_tokens: 2048,
            system: systemText || undefined,
            messages: userAssistant,
            temperature: params.temperature,
          }),
          signal: params.signal,
        });

        if (!response.ok) {
          const errText = await response.text().catch(() => '');
          throw new Error(`${def.name} HTTP ${response.status}: ${errText.slice(0, 200)}`);
        }

        const data = (await response.json()) as { content?: { type?: string; text?: string }[] };
        const text = (data?.content || [])
          .filter((b) => b.type === 'text' && b.text)
          .map((b) => b.text)
          .join('\n')
          .trim();
        if (text) {
          this.recordProviderSuccess(params.providerId, performance.now() - startMs, params.modelId);
        }
        return text;
      }

      const headers: Record<string, string> = {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      };
      if (params.providerId === 'openrouter') {
        headers['X-Title'] = 'Gemi AI';
      }

      const response = await fetch(params.endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: params.modelId,
          messages: params.messages,
          temperature: params.temperature,
          stream: false,
        }),
        signal: params.signal,
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw new Error(`${def.name} HTTP ${response.status}: ${errText.slice(0, 200)}`);
      }

      const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
      const text = data?.choices?.[0]?.message?.content?.trim() || '';
      if (text) {
        this.recordProviderSuccess(params.providerId, performance.now() - startMs, params.modelId);
      }
      return text;
    } catch (err) {
      if (!params.signal.aborted) {
        this.recordProviderFailure(params.providerId, err, params.modelId);
      }
      throw err;
    }
  }

  public async tryExternalImageFallback(params: {
    prompt: string;
    aspectRatio: string;
    isEdit: boolean;
    referenceBase64?: string;
    referenceMimeType?: string;
    signal?: AbortSignal;
  }): Promise<{ buffer: Buffer; mimeType: string; modelUsed: string; providerUsed: ProviderId } | null> {
    // 1. OpenAI Images (generation + verified /v1/images/edits when reference image is supplied)
    if (this.isProviderHealthyForRouting('openai', 'gpt-image-1')) {
      const openaiDef = DEFINITIONS_BY_ID.get('openai')!;
      const openaiKey = getApiKeyForProvider(openaiDef);
      if (openaiKey) {
        const startMs = performance.now();
        try {
          const sizeMap: Record<string, string> = {
            '16:9': '1536x1024',
            '9:16': '1024x1536',
            '1:1': '1024x1024',
          };
          const targetSize = sizeMap[params.aspectRatio] || '1024x1024';

          let res: Response;
          if (params.isEdit && params.referenceBase64) {
            const refMime = params.referenceMimeType || 'image/png';
            const refExt = refMime === 'image/jpeg' ? 'jpg' : refMime === 'image/webp' ? 'webp' : 'png';
            const form = new FormData();
            form.append('model', 'gpt-image-1');
            form.append('prompt', params.prompt);
            form.append('size', targetSize);
            form.append(
              'image',
              new Blob([Buffer.from(params.referenceBase64, 'base64')], { type: refMime }),
              `reference.${refExt}`
            );
            res = await fetch('https://api.openai.com/v1/images/edits', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${openaiKey}`,
              },
              body: form,
              signal: params.signal ?? AbortSignal.timeout(45_000),
            });
          } else {
            res = await fetch('https://api.openai.com/v1/images/generations', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${openaiKey}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                model: 'gpt-image-1',
                prompt: params.prompt,
                size: targetSize,
                n: 1,
              }),
              signal: params.signal ?? AbortSignal.timeout(45_000),
            });
          }

          if (!res.ok) {
            const errText = await res.text().catch(() => '');
            throw new Error(`OpenAI Images HTTP ${res.status}: ${errText.slice(0, 180)}`);
          }
          const data = (await res.json()) as { data?: { b64_json?: string; url?: string }[] };
          const first = data?.data?.[0];
          if (first?.b64_json) {
            this.recordProviderSuccess('openai', performance.now() - startMs, 'gpt-image-1');
            return {
              buffer: Buffer.from(first.b64_json, 'base64'),
              mimeType: 'image/png',
              modelUsed: 'gpt-image-1',
              providerUsed: 'openai',
            };
          }
          if (first?.url) {
            const imgRes = await fetch(first.url, { signal: params.signal ?? AbortSignal.timeout(20_000) });
            if (imgRes.ok) {
              const arrBuf = await imgRes.arrayBuffer();
              const mimeType = imgRes.headers.get('content-type')?.split(';')[0] || 'image/png';
              this.recordProviderSuccess('openai', performance.now() - startMs, 'gpt-image-1');
              return {
                buffer: Buffer.from(arrBuf),
                mimeType,
                modelUsed: 'gpt-image-1',
                providerUsed: 'openai',
              };
            }
          }
        } catch (err) {
          if (!params.signal?.aborted) {
            this.recordProviderFailure('openai', err, 'gpt-image-1');
          }
        }
      }
    }

    // 2. Black Forest Labs FLUX (generation + FLUX Kontext verified editing endpoint)
    if (this.isProviderHealthyForRouting('bfl')) {
      const bflDef = DEFINITIONS_BY_ID.get('bfl')!;
      const bflKey = getApiKeyForProvider(bflDef);
      if (bflKey) {
        const modelId = params.isEdit && params.referenceBase64 ? 'flux-kontext-pro' : 'flux-pro-1.1';
        if (this.isProviderHealthyForRouting('bfl', modelId)) {
          const startMs = performance.now();
          try {
            const endpoint =
              modelId === 'flux-kontext-pro'
                ? 'https://api.bfl.ai/v1/flux-kontext-pro'
                : 'https://api.bfl.ai/v1/flux-pro-1.1';
            const payload: Record<string, unknown> = {
              prompt: params.prompt,
              aspect_ratio: params.aspectRatio || '1:1',
            };
            if (modelId === 'flux-kontext-pro' && params.referenceBase64) {
              payload.input_image = params.referenceBase64;
            }

            const submitRes = await fetch(endpoint, {
              method: 'POST',
              headers: { 'x-key': bflKey, 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
              signal: params.signal ?? AbortSignal.timeout(30_000),
            });
            if (!submitRes.ok) {
              const errText = await submitRes.text().catch(() => '');
              throw new Error(`BFL HTTP ${submitRes.status}: ${errText.slice(0, 180)}`);
            }
            const job = (await submitRes.json()) as { id?: string; polling_url?: string };
            const pollUrl =
              job.polling_url || (job.id ? `https://api.bfl.ai/v1/get_result?id=${encodeURIComponent(job.id)}` : '');

            if (pollUrl) {
              for (let attempt = 0; attempt < 25; attempt++) {
                if (params.signal?.aborted) break;
                await new Promise((r) => setTimeout(r, 1200));
                const pollRes = await fetch(pollUrl, {
                  headers: { 'x-key': bflKey },
                  signal: params.signal ?? AbortSignal.timeout(15_000),
                });
                if (!pollRes.ok) continue;
                const pollData = (await pollRes.json()) as { status?: string; result?: { sample?: string } };
                if (pollData.status === 'Ready' && pollData.result?.sample) {
                  const imgRes = await fetch(pollData.result.sample, {
                    signal: params.signal ?? AbortSignal.timeout(20_000),
                  });
                  if (imgRes.ok) {
                    const arrBuf = await imgRes.arrayBuffer();
                    const mimeType = imgRes.headers.get('content-type')?.split(';')[0] || 'image/jpeg';
                    this.recordProviderSuccess('bfl', performance.now() - startMs, modelId);
                    return {
                      buffer: Buffer.from(arrBuf),
                      mimeType,
                      modelUsed: modelId,
                      providerUsed: 'bfl',
                    };
                  }
                } else if (pollData.status === 'Error' || pollData.status === 'Request Moderated') {
                  throw new Error(`BFL generation status: ${pollData.status}`);
                }
              }
            }
          } catch (err) {
            if (!params.signal?.aborted) {
              this.recordProviderFailure('bfl', err, modelId);
            }
          }
        }
      }
    }

    // 3. fal.ai FLUX Schnell (text-to-image only — never assumed for editing)
    if (!params.isEdit && this.isProviderHealthyForRouting('fal', 'fal-ai/flux/schnell')) {
      const falDef = DEFINITIONS_BY_ID.get('fal')!;
      const falKey = getApiKeyForProvider(falDef);
      if (falKey) {
        const startMs = performance.now();
        try {
          const res = await fetch('https://fal.run/fal-ai/flux/schnell', {
            method: 'POST',
            headers: {
              Authorization: `Key ${falKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              prompt: params.prompt,
              num_images: 1,
            }),
            signal: params.signal ?? AbortSignal.timeout(35_000),
          });
          if (!res.ok) {
            const errText = await res.text().catch(() => '');
            throw new Error(`fal.ai HTTP ${res.status}: ${errText.slice(0, 180)}`);
          }
          const data = (await res.json()) as { images?: { url?: string; content_type?: string }[] };
          const imgUrl = data?.images?.[0]?.url;
          if (imgUrl) {
            const imgRes = await fetch(imgUrl, { signal: params.signal ?? AbortSignal.timeout(20_000) });
            if (imgRes.ok) {
              const arrBuf = await imgRes.arrayBuffer();
              const mimeType =
                data?.images?.[0]?.content_type ||
                imgRes.headers.get('content-type')?.split(';')[0] ||
                'image/jpeg';
              this.recordProviderSuccess('fal', performance.now() - startMs, 'fal-ai/flux/schnell');
              return {
                buffer: Buffer.from(arrBuf),
                mimeType,
                modelUsed: 'fal-ai/flux/schnell',
                providerUsed: 'fal',
              };
            }
          }
        } catch (err) {
          if (!params.signal?.aborted) {
            this.recordProviderFailure('fal', err, 'fal-ai/flux/schnell');
          }
        }
      }
    }

    return null;
  }
}

export const providerManager = new ProviderManager();

// Run a non-blocking initial health verification for configured providers after startup readiness
setTimeout(() => {
  providerManager.ensureInitialVerification();
}, 1500).unref();
