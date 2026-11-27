export type SubscriptionTierId = 'free' | 'premium' | 'pro';

export interface UserSubscription {
  tier: SubscriptionTierId;
  tierName: string;
  status: 'active' | 'trialing' | 'canceled' | 'past_due';
  billingCycle: 'monthly' | 'yearly';
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  price: number;
}

export interface UserStorageQuota {
  usedBytes: number;
  maxBytes: number;
  percentUsed: number;
  formattedUsed: string;
  formattedMax: string;
}

export interface SubscriptionPlan {
  id: SubscriptionTierId;
  name: string;
  badge?: string;
  tagline: string;
  monthlyPrice: number;
  yearlyPrice: number;
  monthlyCredits: number;
  storageBytes: number;
  formattedStorage: string;
  models: string[];
  generationLimits: {
    chats: string;
    images: string;
    video: string;
    voiceMinutes: string;
    music: string;
    codeAndWriting: string;
  };
  features: string[];
  isPopular?: boolean;
}

export interface CreditPack {
  id: string;
  name: string;
  credits: number;
  price: number;
  bonusText?: string;
  badge?: string;
  costPerCredit: string;
  popular?: boolean;
  description: string;
}

export interface TransactionRecord {
  id: string;
  userId: string;
  type: 'subscription' | 'credit_pack';
  itemTitle: string;
  tier?: SubscriptionTierId;
  creditsAdded?: number;
  amount: number;
  currency: string;
  billingCycle?: 'monthly' | 'yearly';
  status: 'completed' | 'refunded' | 'failed';
  paymentMethod: string;
  timestamp: string;
  receiptNumber: string;
}

export interface User {
  id: string;
  email: string;
  name: string;
  avatar?: string;
  bio?: string;
  role: 'user' | 'admin';
  provider: 'google' | 'password';
  createdAt: string;
  settings: UserSettings;
  subscription?: UserSubscription;
}

export interface UserSettings {
  theme: 'dark' | 'oled' | 'cyber';
  accentColor: 'cyan' | 'purple' | 'emerald';
  voice: 'Kore' | 'Fenrir' | 'Puck' | 'Zephyr';
  voiceSpeed: number;
  voicePitch: number;
  defaultModel: string;
  temperature: number;
  memoryEnabled: boolean;
  rememberedContext: string[];
  optOutTraining: boolean;
  analyticsEnabled: boolean;
  customInstructions?: string;
  wakeWord?: string;
  wakeWordEnabled?: boolean;
}

export interface UserUsageStats {
  tokensUsed: {
    input: number;
    output: number;
    total: number;
  };
  totalGenerations: {
    chats: number;
    images: number;
    voiceMinutes: number;
    codeSnippets: number;
    documents: number;
    writing: number;
    videos: number;
    music?: number;
    total: number;
  };
  credits: {
    remaining: number;
    totalMax: number;
    monthlyAllowance?: number;
    purchasedCredits?: number;
    tier: string;
    resetDate: string;
  };
  storage?: UserStorageQuota;
  subscription?: UserSubscription;
  recentActivities: UserActivityLog[];
}

export interface UserActivityLog {
  id: string;
  type: 'chat' | 'image' | 'voice' | 'code' | 'writing' | 'document' | 'video' | 'music';
  title: string;
  tokens: number;
  creditsCost: number;
  timestamp: string;
}

export interface ResponseTiming {
  firstTokenMs?: number;
  totalMs: number;
  kind: 'text' | 'image' | 'builder' | 'quiz';
  streaming?: boolean;
  status?: 'completed' | 'cancelled' | 'error';
}

export interface SubjectQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface SubjectQuiz {
  id: string;
  subject: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  questions: SubjectQuizQuestion[];
  userAnswers?: Record<string, number>;
  completed?: boolean;
  score?: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  attachments?: {
    name: string;
    type: string;
    url?: string;
    size?: number;
  }[];
  isResearch?: boolean;
  citations?: {
    title: string;
    url: string;
    snippet: string;
  }[];
  tokens?: number;
  image?: GeneratedImage;
  imageErrorPrompt?: string;
  builderProject?: BuilderProjectSummary;
  subjectQuiz?: SubjectQuiz;
  responseTiming?: ResponseTiming;
  isDeepThink?: boolean;
  thoughtProcess?: string;
  thoughtDuration?: number;
  reactions?: string[];
  quizCard?: {
    title: string;
    description?: string;
    questions: {
      id: string;
      label: string;
      type: 'number' | 'percentage' | 'text' | 'select';
      options?: string[];
      placeholder?: string;
      defaultValue?: string | number;
    }[];
    status?: 'pending' | 'submitted';
    onSubmitPrompt?: string;
  };
}

export interface ChatSession {
  id: string;
  userId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  pinned: boolean;
  archived: boolean;
  messages: ChatMessage[];
  projectId?: string;
  activeBuilderProjectId?: string;
}

export interface GeneratedImage {
  id: string;
  userId: string;
  chatId?: string;
  prompt: string;
  imageUrl: string;
  aspectRatio: string;
  style: string;
  size: string;
  seed?: number;
  model?: string;
  provider?: string;
  createdAt: string;
  projectId?: string;
}

export interface GeneratedVideo {
  id: string;
  userId: string;
  prompt: string;
  videoUrl?: string;
  posterUrl?: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  duration: number;
  aspectRatio: string;
  quality: string;
  createdAt: string;
  projectId?: string;
}

export interface NotebookSource {
  id: string;
  title: string;
  type: 'doc' | 'note' | 'web' | 'pdf';
  content: string;
  charCount: number;
  addedAt: string;
}

export interface FlowVideoDialogueLine {
  speaker: 'Alex (Lead Host)' | 'Jordan (Co-Host)';
  text: string;
  sourceCitation?: string;
}

export interface FlowVideoScene {
  sceneNumber: number;
  title: string;
  narration: string;
  dialogue?: FlowVideoDialogueLine[];
  visualPrompt: string;
  cameraMotion: string;
  durationSeconds: number;
  imageUrl: string;
  audioBase64?: string;
  keyTakeaway?: string;
  sourceCitation?: string;
}

export interface FlowVideoProject {
  id: string;
  userId: string;
  title: string;
  synopsis: string;
  topic: string;
  style: string;
  format?: 'deep-dive-conversation' | 'cinematic-documentary' | 'thesis-brief';
  aspectRatio: string;
  narratorVoice: string;
  totalDurationSeconds: number;
  sources?: NotebookSource[];
  scenes: FlowVideoScene[];
  status: 'completed' | 'processing';
  createdAt: string;
  exportedVideoUrl?: string;
}

export interface ProjectItem {
  id: string;
  type: 'chat' | 'image' | 'video' | 'document' | 'code';
  refId: string;
  title: string;
  preview?: string;
  addedAt: string;
}

export interface Project {
  id: string;
  userId: string;
  title: string;
  description: string;
  color: string;
  createdAt: string;
  updatedAt: string;
  items: ProjectItem[];
}

export interface UserDocument {
  id: string;
  userId: string;
  name: string;
  size: number;
  type: string;
  contentSnippet?: string;
  summary?: string;
  keyInsights?: string[];
  createdAt: string;
  projectId?: string;
}

export interface AdminMetrics {
  totalUsers: number;
  activeUsers24h: number;
  totalTokensConsumed: number;
  totalGenerations: number;
  breakdownByType: Record<string, number>;
  systemHealth: {
    status: 'healthy' | 'degraded' | 'down';
    latencyMs: number;
    geminiStatus: 'operational' | 'rate-limited' | 'error';
    uptimePercent: number;
  };
  recentUsers: {
    id: string;
    name: string;
    email: string;
    createdAt: string;
    role: string;
    generationsCount: number;
  }[];
  systemErrors: {
    id: string;
    timestamp: string;
    endpoint: string;
    message: string;
  }[];
}

export interface GeneratedMusic {
  id: string;
  userId: string;
  title: string;
  prompt: string;
  genre: string;
  mood: string;
  duration: number;
  audioUrl: string;
  bpm?: number;
  key?: string;
  createdAt: string;
}

export type ProviderId =
  | 'openrouter'
  | 'chutes'
  | 'bfl'
  | 'fal'
  | 'openai'
  | 'google-gemini'
  | 'google-ai-studio'
  | 'anthropic'
  | 'deepseek'
  | 'groq'
  | 'mistral'
  | 'sambanova';

export type ProviderStatus =
  | 'ACTIVE'
  | 'OFFLINE'
  | 'INVALID KEY'
  | 'QUOTA EXCEEDED'
  | 'MODEL UNAVAILABLE'
  | 'NOT CONFIGURED'
  | 'CHECKING';

export type ProviderTaskCategory =
  | 'General Chat'
  | 'Coding'
  | 'Reasoning'
  | 'Image Generation'
  | 'Image Editing'
  | 'Image Understanding'
  | 'Document Analysis'
  | 'Multi-Model Routing'
  | 'Platform & Tooling';

export type ProviderRecoveryState =
  | 'healthy'
  | 'scheduled'
  | 'recovering'
  | 'manual-disabled'
  | 'not-configured';

export interface ProviderModelInfo {
  id: string;
  label: string;
  tasks: ProviderTaskCategory[];
  available: boolean;
  disabledReason?: string;
}

export interface ProviderErrorEntry {
  id: string;
  timestamp: string;
  status: ProviderStatus;
  code: string;
  message: string;
  modelId?: string;
}

export interface PartnerProviderPublic {
  id: ProviderId;
  order: number;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  isSpecialPartner?: boolean;
  specialBadge?: string;
  relationshipLabel: string;
  categoryBadge: 'Verified Integration' | 'Configured' | 'Unconfigured' | 'Special Technology Platform';
  logoUrl: string | null;
  logoSourceUrl: string | null;
  logoVerified: boolean;
  configured: boolean;
  verifiedIntegration: boolean;
  enabled: boolean;
  status: ProviderStatus;
  statusMessage: string;
  capabilities: string[];
  supportedTasks: ProviderTaskCategory[];
  models: ProviderModelInfo[];
  docsUrl: string;
  lastCheckedAt: string | null;
  lastSuccessAt: string | null;
  lastLatencyMs: number | null;
  avgLatencyMs: number | null;
  requestSuccessCount: number;
  requestFailureCount: number;
  uptimePercent: number | null;
  lastError: ProviderErrorEntry | null;
}

export interface PartnerProviderAdmin extends PartnerProviderPublic {
  envVarName: string;
  manualDisabled: boolean;
  cooldownUntil: string | null;
  autoRecoveryStatus: ProviderRecoveryState;
  lastRequestSuccessAt: string | null;
  consecutiveFailures: number;
  totalChecks: number;
  successfulChecks: number;
  errorHistory: ProviderErrorEntry[];
}

export interface ProvidersSummary {
  total: number;
  configured: number;
  unconfigured: number;
  active: number;
  degraded: number;
  disabled: number;
  checking: number;
  verifiedLogos: number;
  avgSuccessfulLatencyMs: number | null;
}

export interface PublicProvidersResponse {
  providers: PartnerProviderPublic[];
  summary: ProvidersSummary;
  updatedAt: string;
}

export interface AdminProvidersResponse {
  providers: PartnerProviderAdmin[];
  summary: ProvidersSummary;
  updatedAt: string;
}

// ============================================================================
// AI APP & GAME BUILDER TYPES
// ============================================================================

export type BuilderProjectType = 'app' | 'game';

export type BuilderFramework =
  | 'react'
  | 'html-canvas'
  | 'threejs'
  | 'phaser'
  | 'vanilla';

export type BuilderStageId =
  | 'understanding'
  | 'planning'
  | 'generating'
  | 'creating_files'
  | 'installing_deps'
  | 'running'
  | 'testing'
  | 'preparing_preview';

export type BuilderStageState = 'pending' | 'active' | 'completed' | 'error';

export interface BuilderStageProgress {
  id: BuilderStageId;
  label: string;
  status: BuilderStageState;
  detail?: string;
}

export interface BuilderLogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error' | 'success';
  stage: BuilderStageId;
  message: string;
}

export interface BuilderFile {
  path: string;
  content: string;
  language: string;
  size: number;
  updatedAt: string;
}

export interface BuilderAsset {
  id: string;
  name: string;
  mimeType: string;
  url: string;
  size: number;
  createdAt: string;
}

export interface BuilderProjectSummary {
  id: string;
  title: string;
  description: string;
  type: BuilderProjectType;
  framework: BuilderFramework;
  status: 'building' | 'ready' | 'failed';
  privacy: 'public' | 'private';
  version: number;
  previewUrl: string | null;
  previewToken?: string;
  fileCount: number;
  dependencies: string[];
  buildDurationMs?: number;
  lastError?: string | null;
  updatedAt: string;
}

export interface BuilderProject extends BuilderProjectSummary {
  userId: string;
  chatId?: string;
  prompt: string;
  files: BuilderFile[];
  assets: BuilderAsset[];
  buildLogs: BuilderLogEntry[];
  errorLogs: BuilderLogEntry[];
  createdAt: string;
}




