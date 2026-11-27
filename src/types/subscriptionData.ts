import type { SubscriptionPlan, CreditPack, SubscriptionTierId } from './index.ts';

export const SUBSCRIPTION_PLANS: Record<SubscriptionTierId, SubscriptionPlan> = {
  free: {
    id: 'free',
    name: 'Gemi Free',
    badge: '100% Free for All',
    tagline: 'Free unlimited access for everyone — conversations, ideas, coding, and writing.',
    monthlyPrice: 0,
    yearlyPrice: 0,
    monthlyCredits: 999999,
    storageBytes: 1073741824, // 1 GB
    formattedStorage: '1 GB',
    models: ['gemini-3.1-flash-lite'],
    generationLimits: {
      chats: 'Unlimited free messaging',
      images: 'Free image generation',
      video: 'Free video studio access',
      voiceMinutes: 'Free voice dialogue',
      music: 'Free music tracks',
      codeAndWriting: 'Free coding & writing',
    },
    features: [
      'Completely free for all users forever',
      'Smooth streaming responses',
      'Instant markdown formatting & syntax highlighted code',
      'Full conversation history & auto-sync',
      'Fast response speed',
    ],
  },
  premium: {
    id: 'premium',
    name: 'Gemi Plus (Free)',
    badge: 'Free Tier',
    tagline: 'Full everyday intelligence with live web grounding and fast speed — completely free for all.',
    monthlyPrice: 0,
    yearlyPrice: 0,
    monthlyCredits: 999999,
    storageBytes: 26843545600, // 25 GB
    formattedStorage: '25 GB',
    models: ['gemini-3.1-flash-lite', 'gemini-4-hydrogen'],
    generationLimits: {
      chats: 'Unlimited free messaging',
      images: 'Unlimited free image generation',
      video: 'Free video generation',
      voiceMinutes: 'Unlimited voice dialogue',
      music: 'Free music generation',
      codeAndWriting: 'Full coding & analysis',
    },
    features: [
      'Powered by Gemini 4 Flash (100% Free)',
      'Fast streaming response throughput',
      'Live real-time Web Search Grounding with citations',
      'Unlimited messages & extended context window',
      'File, code, video, and document uploads',
      '25 GB cloud storage — free for all',
    ],
    isPopular: false,
  },
  pro: {
    id: 'pro',
    name: 'Gemi Pro (Free for All)',
    badge: '100% Free',
    tagline: 'Flagship intelligence with Deep Think reasoning, images, video, and voice — completely free for everyone.',
    monthlyPrice: 0,
    yearlyPrice: 0,
    monthlyCredits: 999999,
    storageBytes: 268435456000, // 250 GB
    formattedStorage: '250 GB',
    models: ['gemini-3.1-flash-lite', 'gemini-4-hydrogen', 'gemini-3.1-pro-preview'],
    generationLimits: {
      chats: 'Highest priority unlimited free messaging',
      images: 'High-resolution AI Image Studio (Free)',
      video: 'Cinematic video generation (Free)',
      voiceMinutes: 'Unlimited low-latency voice (Free)',
      music: 'Studio synthesizer tracks (Free)',
      codeAndWriting: 'Deep architectural code reasoning (Free)',
    },
    features: [
      'Full access to Deep Reasoning & Thinking mode — $0',
      'Fastest priority responses with zero waitlists',
      'Photorealistic AI Image Studio unlocked for all',
      'Real-time low-latency conversational voice mode',
      'Live Web Search Grounding with verified sources',
      'Multi-document and multi-file project analysis',
      '250 GB high-speed storage — completely free',
      'Founded by Chandan Shanbhag • Free for everyone',
    ],
    isPopular: true,
  },
};

export const CREDIT_PACKS: CreditPack[] = [
  {
    id: 'pack_starter',
    name: 'Free Starter Booster',
    credits: 1500,
    price: 0,
    badge: 'Free',
    costPerCredit: '$0 / Free',
    description: 'Free instant top-up for chats and image renders.',
  },
  {
    id: 'pack_creator',
    name: 'Free Creator Pack',
    credits: 6000,
    price: 0,
    bonusText: '100% Free',
    badge: 'Free',
    costPerCredit: '$0 / Free',
    description: 'Free pack for multimedia projects, music, and voice chats.',
    popular: true,
  },
  {
    id: 'pack_studio',
    name: 'Free Studio Superpack',
    credits: 20000,
    price: 0,
    bonusText: '100% Free',
    badge: 'Free',
    costPerCredit: '$0 / Free',
    description: 'Free high-volume quota for creative suites and code.',
  },
  {
    id: 'pack_vault',
    name: 'Free Unlimited Vault',
    credits: 60000,
    price: 0,
    bonusText: '100% Free',
    badge: 'Free',
    costPerCredit: '$0 / Free',
    description: 'Completely free unlimited reserve for all users.',
  },
];

export const CREDIT_COSTS = {
  chat_flash_lite: 5,
  chat_flash: 10,
  chat_pro: 15,
  chat_research: 20,
  image_standard: 30,
  image_hd: 40,
  voice_minute: 15,
  music_track: 35,
  video_generation: 100,
  code_generation: 20,
  writing_assist: 15,
  document_analysis: 20,
} as const;

export function formatBytes(bytes: number, decimals = 1): string {
  if (bytes <= 0) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}
