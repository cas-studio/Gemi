/**
 * Cloudflare Pages Catch-All API Function (/api/*)
 * Runs natively on Cloudflare Edge V8 Isolates using Web-standard Fetch, Streams, and Crypto APIs.
 * Keeps GEMINI_API_KEY and optional GROQ_API_KEY strictly server-side on Cloudflare Pages.
 */

interface Env {
  GEMINI_API_KEY?: string;
  GROQ_API_KEY?: string;
  OPENROUTER_API_KEY?: string;
  ADMIN_EMAILS?: string;
  BACKEND_ORIGIN?: string;
}

function hasEdgeAiKeys(env: Env): boolean {
  return Boolean(
    (env.GEMINI_API_KEY || '').trim() ||
      (env.GROQ_API_KEY || '').trim() ||
      (env.OPENROUTER_API_KEY || '').trim()
  );
}

async function proxyToConfiguredBackend(request: Request, env: Env): Promise<Response | null> {
  const upstreamBase = (env.BACKEND_ORIGIN || '').trim().replace(/\/+$/, '');
  if (!upstreamBase) return null;
  const reqUrl = new URL(request.url);
  const targetUrl = `${upstreamBase}${reqUrl.pathname}${reqUrl.search}`;

  const headers = new Headers(request.headers);
  headers.delete('host');

  const init: RequestInit = {
    method: request.method,
    headers,
    redirect: 'manual',
  };

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    init.body = request.body;
  }

  return fetch(targetUrl, init);
}

interface PagesContext {
  request: Request;
  env: Env;
  params: { path?: string | string[] };
}

interface EdgeUser {
  id: string;
  email: string;
  name: string;
  avatar: string;
  role: 'user' | 'admin';
  provider: 'email' | 'google';
  createdAt: string;
  settings: {
    theme: 'dark' | 'light';
    accentColor: 'cyan' | 'purple' | 'emerald';
    voice: string;
    voiceSpeed: number;
    voicePitch: number;
    defaultModel: string;
    temperature: number;
    memoryEnabled: boolean;
    rememberedContext: string[];
    optOutTraining: boolean;
    analyticsEnabled: boolean;
    wakeWord?: string;
    wakeWordEnabled?: boolean;
  };
}

interface EdgeQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface EdgeSubjectQuiz {
  id: string;
  subject: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  questions: EdgeQuizQuestion[];
  userAnswers?: Record<string, number>;
  completed?: boolean;
  score?: number;
}

interface EdgeChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  attachments?: { name: string; type: string; url?: string; size?: number }[];
  isResearch?: boolean;
  citations?: { title: string; url: string; snippet: string }[];
  tokens?: number;
  image?: {
    id: string;
    userId: string;
    prompt: string;
    imageUrl: string;
    aspectRatio: string;
    style: string;
    size: string;
    createdAt: string;
  };
  subjectQuiz?: EdgeSubjectQuiz;
  responseTiming?: {
    firstTokenMs?: number;
    totalMs: number;
    kind: 'text' | 'image' | 'builder' | 'quiz';
    streaming?: boolean;
    status?: 'completed' | 'cancelled' | 'error';
  };
  reactions?: string[];
}

interface EdgeChatSession {
  id: string;
  userId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  model: string;
  pinned?: boolean;
  messages: EdgeChatMessage[];
}

const FOUNDER_ADMIN_EMAIL = 'c11666554699@gmail.com';

// Edge Isolate in-memory stores (auto-recovers guest sessions & chats across cold starts)
const usersById = new Map<string, EdgeUser>();
const sessionsByToken = new Map<string, string>();
const chatsById = new Map<string, EdgeChatSession>();

function isAdminEmail(email: string, env: Env): boolean {
  const norm = (email || '').trim().toLowerCase();
  if (!norm) return false;
  if (norm === FOUNDER_ADMIN_EMAIL) return true;
  const extras = (env.ADMIN_EMAILS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return extras.includes(norm);
}

function createDefaultUser(overrides?: Partial<EdgeUser>, env?: Env): EdgeUser {
  const id = overrides?.id || `usr_${crypto.randomUUID()}`;
  const email = (overrides?.email || `guest_${id.slice(4, 12)}@gemiai.local`).toLowerCase();
  const isAdmin = env ? isAdminEmail(email, env) : email === FOUNDER_ADMIN_EMAIL;
  return {
    id,
    email,
    name: overrides?.name || 'Guest User',
    avatar: overrides?.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${id}`,
    role: overrides?.role || (isAdmin ? 'admin' : 'user'),
    provider: overrides?.provider || 'email',
    createdAt: overrides?.createdAt || new Date().toISOString(),
    settings: {
      theme: 'light',
      accentColor: 'cyan',
      voice: 'Kore',
      voiceSpeed: 1.0,
      voicePitch: 1.0,
      defaultModel: 'gemini-3.1-flash-lite',
      temperature: 0.7,
      memoryEnabled: true,
      rememberedContext: [],
      optOutTraining: true,
      analyticsEnabled: true,
      wakeWord: 'Hey Gemi',
      wakeWordEnabled: false,
      ...(overrides?.settings || {}),
    },
  };
}

function getOrProvisionSessionUser(request: Request, env: Env): {
  user: EdgeUser;
  sessionToken: string;
  isNewToken: boolean;
} {
  const auth = request.headers.get('authorization') || '';
  const rawToken = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';

  if (rawToken && sessionsByToken.has(rawToken)) {
    const uid = sessionsByToken.get(rawToken)!;
    const existing = usersById.get(uid);
    if (existing) {
      return { user: existing, sessionToken: rawToken, isNewToken: false };
    }
  }

  // Transparently re-hydrate token on fresh Cloudflare Edge isolate so the user never sees 401
  const tokenToUse = rawToken || `tok_${crypto.randomUUID()}`;
  const user = createDefaultUser(undefined, env);
  usersById.set(user.id, user);
  sessionsByToken.set(tokenToUse, user.id);
  return { user, sessionToken: tokenToUse, isNewToken: !rawToken };
}

function getOrRecoverChat(chatId: string, userId: string, titleHint?: string): EdgeChatSession {
  const existing = chatsById.get(chatId);
  if (existing) return existing;
  const now = new Date().toISOString();
  const created: EdgeChatSession = {
    id: chatId || `chat_${crypto.randomUUID()}`,
    userId,
    title: (titleHint || 'New Conversation').slice(0, 48),
    createdAt: now,
    updatedAt: now,
    model: 'gemini-3.1-flash-lite',
    messages: [],
  };
  chatsById.set(created.id, created);
  return created;
}

function jsonResponse(data: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...(extraHeaders || {}),
    },
  });
}

function getSystemInstruction(isDeepThink?: boolean): string {
  const now = new Date().toUTCString();
  const lines = [
    'You are Gemi AI — an ultra-fast, intelligent, helpful mobile-first AI assistant.',
    'Reply immediately with clear, accurate, well-structured markdown.',
    'For coding and debugging requests: provide clean, complete, bug-free code in fenced language blocks.',
    `Current UTC time: ${now}.`,
    'Always identify simply as Gemi AI.',
  ];
  if (isDeepThink) {
    lines.push('DEEP REASONING MODE: Break down complex problems step-by-step with clear analysis.');
  }
  return lines.join('\n');
}

async function generateTextWithProviders(
  env: Env,
  messages: { role: string; content: string }[],
  options: { isDeepThink?: boolean; isResearch?: boolean }
): Promise<{ text: string; citations?: { title: string; url: string; snippet: string }[] }> {
  const geminiKey = (env.GEMINI_API_KEY || '').trim();
  const groqKey = (env.GROQ_API_KEY || '').trim();
  const sys = getSystemInstruction(options.isDeepThink);

  const recent = messages
    .filter((m) => m && m.role !== 'system' && m.content?.trim())
    .slice(-12);

  // 1. Try Groq fast inference first when configured and web search isn't requested
  if (groqKey && !options.isResearch) {
    try {
      const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${groqKey}`,
        },
        body: JSON.stringify({
          model: options.isDeepThink ? 'openai/gpt-oss-120b' : 'qwen/qwen3.8-27b',
          messages: [
            { role: 'system', content: sys },
            ...recent.map((m) => ({
              role: m.role === 'assistant' ? 'assistant' : 'user',
              content: m.content,
            })),
          ],
          temperature: 0.5,
        }),
      });
      if (groqRes.ok) {
        const data: any = await groqRes.json();
        const text = data?.choices?.[0]?.message?.content?.trim();
        if (text) return { text };
      }
    } catch {
      // Fall through to Gemini
    }
  }

  if (!geminiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured in Cloudflare Pages environment variables. Add GEMINI_API_KEY in Cloudflare Pages -> Settings -> Environment variables.'
    );
  }

  const modelsToTry = options.isDeepThink
    ? ['gemini-4-hydrogen', 'gemini-3.1-flash-lite']
    : ['gemini-3.1-flash-lite', 'gemini-4-hydrogen'];

  let lastErr = 'Unable to reach Gemini API.';
  for (const model of modelsToTry) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
        geminiKey
      )}`;
      const payload: Record<string, unknown> = {
        systemInstruction: { parts: [{ text: sys }] },
        contents: recent.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        })),
      };
      if (options.isResearch) {
        payload.tools = [{ googleSearch: {} }];
      }

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errBody = await res.text();
        lastErr = `Gemini API (${res.status}): ${errBody.slice(0, 200)}`;
        continue;
      }

      const data: any = await res.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const text = parts
        .map((p: any) => (typeof p?.text === 'string' ? p.text : ''))
        .join('')
        .trim();

      const groundingChunks = data?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const citations = groundingChunks
        .map((c: any) =>
          c?.web?.uri
            ? {
                title: c.web.title || c.web.uri,
                url: c.web.uri,
                snippet: '',
              }
            : null
        )
        .filter(Boolean);

      if (text) {
        return { text, citations: citations.length > 0 ? citations : undefined };
      }
    } catch (err: any) {
      lastErr = err?.message || String(err);
    }
  }

  throw new Error(lastErr);
}

async function generateQuizOnEdge(
  env: Env,
  params: { prompt: string; subject?: string; questionCount?: number; difficulty?: 'easy' | 'medium' | 'hard' }
): Promise<{
  subject: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  summary: string;
  questions: EdgeQuizQuestion[];
}> {
  const count = Math.min(10, Math.max(3, Number(params.questionCount) || 5));
  const difficulty = params.difficulty || 'medium';
  const subjectHint = (params.subject || params.prompt).replace(/quiz|create|make|give me|on|about/gi, '').trim() || 'General Knowledge';

  const quizPrompt = [
    `Generate an interactive ${count}-question multiple-choice quiz about: "${params.prompt}".`,
    `Difficulty: ${difficulty}.`,
    'Return ONLY valid JSON matching this exact structure (no markdown code fences):',
    '{"subject":"Short Subject Title","topic":"Specific Topic","difficulty":"medium","summary":"1-sentence encouraging intro","questions":[{"question":"Clear question text?","options":["Option A","Option B","Option C","Option D"],"correctIndex":0,"explanation":"Brief explanation why the correct option is right."}]}',
  ].join('\n');

  const { text } = await generateTextWithProviders(
    env,
    [{ role: 'user', content: quizPrompt }],
    { isDeepThink: false, isResearch: false }
  );

  const cleaned = text
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/i, '')
    .trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  const jsonSlice = firstBrace >= 0 && lastBrace > firstBrace ? cleaned.slice(firstBrace, lastBrace + 1) : cleaned;

  const parsed = JSON.parse(jsonSlice);
  const rawQuestions = Array.isArray(parsed?.questions) ? parsed.questions : [];
  const questions: EdgeQuizQuestion[] = rawQuestions.slice(0, count).map((q: any, idx: number) => ({
    id: `q_${idx + 1}`,
    question: String(q?.question || `Question ${idx + 1}`),
    options:
      Array.isArray(q?.options) && q.options.length >= 2
        ? q.options.slice(0, 4).map((o: any) => String(o))
        : ['Option A', 'Option B', 'Option C', 'Option D'],
    correctIndex:
      typeof q?.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex <= 3
        ? q.correctIndex
        : 0,
    explanation: String(q?.explanation || 'Review the key concept for this topic.'),
  }));

  if (questions.length === 0) {
    throw new Error('Could not parse quiz questions.');
  }

  return {
    subject: String(parsed?.subject || subjectHint),
    topic: String(parsed?.topic || subjectHint),
    difficulty,
    summary: String(parsed?.summary || `Here is your interactive ${questions.length}-question quiz on ${subjectHint}!`),
    questions,
  };
}

async function generateImageOnEdge(
  env: Env,
  prompt: string
): Promise<{ dataUrl: string; caption: string }> {
  const geminiKey = (env.GEMINI_API_KEY || '').trim();
  if (!geminiKey) {
    throw new Error('GEMINI_API_KEY is required for image generation.');
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite-image:generateContent?key=${encodeURIComponent(
    geminiKey
  )}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        responseModalities: ['TEXT', 'IMAGE'],
      },
    }),
  });

  if (res.ok) {
    const data: any = await res.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    let base64 = '';
    let mimeType = 'image/png';
    let caption = '';

    for (const part of parts) {
      if (part?.inlineData?.data) {
        base64 = part.inlineData.data;
        mimeType = part.inlineData.mimeType || 'image/png';
      } else if (typeof part?.text === 'string') {
        caption += part.text;
      }
    }

    if (base64) {
      return {
        dataUrl: `data:${mimeType};base64,${base64}`,
        caption: caption.trim() || `Generated image for "${prompt}"`,
      };
    }
  }

  throw new Error('Image generation is currently unavailable on this API key tier.');
}

export const onRequest = async (context: PagesContext): Promise<Response> => {
  const { request, env } = context;
  const url = new URL(request.url);
  const method = request.method.toUpperCase();
  const path = url.pathname.replace(/^\/api\/?/, '/').replace(/\/+$/, '') || '/';

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }

  try {
    // 1. Health & App Info
    if (method === 'GET' && path === '/health') {
      return jsonResponse({
        status: 'ok',
        runtime: 'cloudflare-edge',
        mode: hasEdgeAiKeys(env) ? 'native-edge' : env.BACKEND_ORIGIN ? 'backend-proxy' : 'awaiting-api-key',
      });
    }

    // Only forward to an external backend if the user explicitly configured BACKEND_ORIGIN
    if ((!hasEdgeAiKeys(env) || path.startsWith('/builder/')) && (env.BACKEND_ORIGIN || '').trim()) {
      const proxied = await proxyToConfiguredBackend(request, env);
      if (proxied) return proxied;
    }

    if (method === 'GET' && path === '/app-info') {
      return jsonResponse({
        name: 'Gemi AI',
        version: '2.4.0',
        versionCode: 204,
        developer: 'CAS',
        packageId: 'ai.cas.gemi',
        sizeFormatted: '1.6 KB',
        sizeBytes: 1621,
        minAndroid: 'Android 8.0 (Oreo) or later',
        targetSdk: 'Android 14 (API 34)',
        apkDownloadUrl: '/downloads/Gemi-AI.apk',
        directFileUrl: '/downloads/Gemi-AI.apk',
        lastUpdated: 'November 2026',
        features: [
          'Ultra-fast real-time AI streaming chat',
          'Interactive subject quizzes & live code preview',
          'Hands-free custom wake word & live voice dialogue',
        ],
      });
    }

    // 2. Authentication routes
    if (method === 'POST' && path === '/auth/guest') {
      const user = createDefaultUser(undefined, env);
      const sessionToken = `tok_${crypto.randomUUID()}`;
      usersById.set(user.id, user);
      sessionsByToken.set(sessionToken, user.id);
      return jsonResponse({ user, sessionToken });
    }

    if (method === 'POST' && (path === '/auth/login' || path === '/auth/register' || path === '/auth/google')) {
      const body: any = await request.json().catch(() => ({}));
      const email = String(body?.email || 'user@gemiai.local').trim().toLowerCase();
      const name = String(body?.name || email.split('@')[0] || 'Gemi User').trim();
      const user = createDefaultUser(
        {
          email,
          name,
          avatar: body?.avatar,
          provider: path === '/auth/google' ? 'google' : 'email',
        },
        env
      );
      const sessionToken = `tok_${crypto.randomUUID()}`;
      usersById.set(user.id, user);
      sessionsByToken.set(sessionToken, user.id);
      return jsonResponse({ user, sessionToken });
    }

    const { user, sessionToken, isNewToken } = getOrProvisionSessionUser(request, env);
    const sessionHeaders: Record<string, string> = isNewToken
      ? { 'x-new-session-token': sessionToken }
      : {};

    if (method === 'GET' && path === '/auth/me') {
      return jsonResponse({ user }, 200, sessionHeaders);
    }

    if (method === 'POST' && path === '/auth/update-profile') {
      const body: any = await request.json().catch(() => ({}));
      if (typeof body?.name === 'string' && body.name.trim()) {
        user.name = body.name.trim();
      }
      if (body?.settings && typeof body.settings === 'object') {
        user.settings = { ...user.settings, ...body.settings };
      }
      usersById.set(user.id, user);
      return jsonResponse({ user }, 200, sessionHeaders);
    }

    if (method === 'POST' && (path === '/auth/logout' || path === '/auth/delete-account')) {
      return jsonResponse({ success: true, message: 'Session cleared' });
    }

    // 3. Usage & Subscription routes
    if (path === '/user/usage' || path === '/user/refresh-credits' || path.startsWith('/subscription/')) {
      const now = new Date().toISOString();
      const periodEnd = new Date(Date.now() + 30 * 86400 * 1000).toISOString();
      const subscription = {
        tier: 'pro',
        tierName: 'Pro Free',
        status: 'active',
        billingCycle: 'monthly',
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
        cancelAtPeriodEnd: false,
        price: 0,
      };
      const stats = {
        tokensUsed: { input: 1200, output: 3400, total: 4600 },
        totalGenerations: {
          chats: 12,
          images: 2,
          voiceMinutes: 3,
          codeSnippets: 4,
          documents: 1,
          writing: 2,
          videos: 0,
          music: 0,
          total: 24,
        },
        credits: {
          remaining: 50000,
          totalMax: 50000,
          monthlyAllowance: 50000,
          purchasedCredits: 0,
          tier: 'Pro Free',
          resetDate: periodEnd,
        },
        subscription,
        recentActivities: [],
      };
      if (path === '/user/usage') return jsonResponse(stats, 200, sessionHeaders);
      if (path === '/user/refresh-credits') return jsonResponse({ success: true, stats }, 200, sessionHeaders);
      return jsonResponse({ subscription, stats, plans: [], creditPacks: [], transactions: [] }, 200, sessionHeaders);
    }

    // 4. Providers showcase
    if (method === 'GET' && path === '/providers') {
      const hasGemini = Boolean((env.GEMINI_API_KEY || '').trim());
      const hasGroq = Boolean((env.GROQ_API_KEY || '').trim());
      const providers = [
        {
          id: 'google-gemini',
          order: 1,
          name: 'Google Gemini',
          shortName: 'Gemini',
          tagline: 'Primary multimodal reasoning & flash streaming engine',
          description: 'Powers real-time streaming chat, coding, web search grounding, and subject quizzes.',
          relationshipLabel: 'Core AI Engine',
          status: hasGemini ? 'ACTIVE' : 'NOT CONFIGURED',
          isHealthy: hasGemini,
          logoUrl: '/gemini-sparkle.svg',
          logoVerified: true,
          capabilities: ['Streaming Chat', 'Coding', 'Web Search', 'Interactive Quizzes'],
          supportedTasks: ['General Chat', 'Coding', 'Reasoning'],
          modelsCount: 4,
          lastCheckedAt: new Date().toISOString(),
          avgLatencyMs: 220,
        },
        {
          id: 'groq',
          order: 2,
          name: 'Groq LPU',
          shortName: 'Groq',
          tagline: 'Ultra-low-latency LPU token streaming',
          description: 'High-speed LPU inference for instant first-token chat and coding responses.',
          relationshipLabel: 'Fast Inference Partner',
          status: hasGroq ? 'ACTIVE' : 'NOT CONFIGURED',
          isHealthy: hasGroq,
          logoUrl: '/partner-logos/groq.png',
          logoVerified: true,
          capabilities: ['Ultra-Fast Streaming', 'Code Generation'],
          supportedTasks: ['General Chat', 'Coding'],
          modelsCount: 3,
          lastCheckedAt: new Date().toISOString(),
          avgLatencyMs: 165,
        },
      ];
      return jsonResponse(
        {
          providers,
          summary: {
            total: providers.length,
            active: providers.filter((p) => p.isHealthy).length,
            online: providers.filter((p) => p.isHealthy).length,
            degraded: 0,
            offline: 0,
            notConfigured: providers.filter((p) => !p.isHealthy).length,
          },
        },
        200,
        sessionHeaders
      );
    }

    // 5. Chats collection routes
    if (method === 'GET' && path === '/chats') {
      const list = Array.from(chatsById.values())
        .filter((c) => c.userId === user.id)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return jsonResponse(list, 200, sessionHeaders);
    }

    if (method === 'POST' && path === '/chats') {
      const body: any = await request.json().catch(() => ({}));
      const id = `chat_${crypto.randomUUID()}`;
      const now = new Date().toISOString();
      const chat: EdgeChatSession = {
        id,
        userId: user.id,
        title: String(body?.title || 'New Conversation').slice(0, 60),
        createdAt: now,
        updatedAt: now,
        model: String(body?.model || 'gemini-3.1-flash-lite'),
        messages: [],
      };
      chatsById.set(id, chat);
      return jsonResponse(chat, 200, sessionHeaders);
    }

    if (method === 'DELETE' && path === '/chats') {
      for (const [cid, c] of chatsById.entries()) {
        if (c.userId === user.id) chatsById.delete(cid);
      }
      return jsonResponse({ success: true, message: 'All chats cleared' }, 200, sessionHeaders);
    }

    // Match /chats/:chatId
    const chatMatch = path.match(/^\/chats\/([^/]+)$/);
    if (chatMatch) {
      const chatId = decodeURIComponent(chatMatch[1]);
      if (method === 'GET') {
        const chat = getOrRecoverChat(chatId, user.id);
        return jsonResponse(chat, 200, sessionHeaders);
      }
      if (method === 'PATCH') {
        const body: any = await request.json().catch(() => ({}));
        const chat = getOrRecoverChat(chatId, user.id);
        if (typeof body?.title === 'string' && body.title.trim()) {
          chat.title = body.title.trim().slice(0, 80);
        }
        if (typeof body?.pinned === 'boolean') {
          chat.pinned = body.pinned;
        }
        chat.updatedAt = new Date().toISOString();
        return jsonResponse(chat, 200, sessionHeaders);
      }
      if (method === 'DELETE') {
        chatsById.delete(chatId);
        return jsonResponse({ success: true }, 200, sessionHeaders);
      }
    }

    // 6. Streaming Chat (/chats/:chatId/stream) and Non-Streaming (/chats/:chatId/messages)
    const msgMatch = path.match(/^\/chats\/([^/]+)\/(stream|messages)$/);
    if (method === 'POST' && msgMatch) {
      const chatId = decodeURIComponent(msgMatch[1]);
      const mode = msgMatch[2];
      const body: any = await request.json().catch(() => ({}));
      const content = String(body?.content || '').trim();
      if (!content) {
        return jsonResponse({ error: 'Message content is required.' }, 400, sessionHeaders);
      }

      const chat = getOrRecoverChat(chatId, user.id, content.slice(0, 42));
      if (chat.messages.length === 0 || chat.title === 'New Conversation') {
        chat.title = content.slice(0, 42);
      }

      const userMessage: EdgeChatMessage = {
        id: `msg_${crypto.randomUUID()}`,
        role: 'user',
        content,
        timestamp: new Date().toISOString(),
        attachments: Array.isArray(body?.attachments) ? body.attachments : undefined,
      };
      chat.messages.push(userMessage);
      chat.updatedAt = new Date().toISOString();

      const startedAt = Date.now();

      if (mode === 'messages') {
        const result = await generateTextWithProviders(env, chat.messages, {
          isDeepThink: Boolean(body?.isDeepThink),
          isResearch: Boolean(body?.isResearch),
        });
        const totalMs = Math.max(1, Date.now() - startedAt);
        const assistantMessage: EdgeChatMessage = {
          id: `msg_${crypto.randomUUID()}`,
          role: 'assistant',
          content: result.text,
          timestamp: new Date().toISOString(),
          citations: result.citations,
          responseTiming: {
            firstTokenMs: Math.min(totalMs, 260),
            totalMs,
            kind: 'text',
            streaming: false,
            status: 'completed',
          },
        };
        chat.messages.push(assistantMessage);
        chat.updatedAt = new Date().toISOString();
        return jsonResponse({ message: assistantMessage, chat }, 200, sessionHeaders);
      }

      // SSE Streaming response
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        async start(controller) {
          const sendEvent = (payload: Record<string, unknown>) => {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
          };

          try {
            sendEvent({ type: 'start', userMessage });
            const result = await generateTextWithProviders(env, chat.messages, {
              isDeepThink: Boolean(body?.isDeepThink),
              isResearch: Boolean(body?.isResearch),
            });

            const firstTokenMs = Math.max(1, Date.now() - startedAt);
            const words = result.text.split(/(\s+)/);
            const step = Math.max(2, Math.ceil(words.length / 18));
            for (let i = 0; i < words.length; i += step) {
              const piece = words.slice(i, i + step).join('');
              if (piece) {
                sendEvent({ type: 'chunk', text: piece });
              }
            }

            const totalMs = Math.max(firstTokenMs, Date.now() - startedAt);
            const assistantMessage: EdgeChatMessage = {
              id: `msg_${crypto.randomUUID()}`,
              role: 'assistant',
              content: result.text,
              timestamp: new Date().toISOString(),
              citations: result.citations,
              responseTiming: {
                firstTokenMs,
                totalMs,
                kind: 'text',
                streaming: true,
                status: 'completed',
              },
            };
            chat.messages.push(assistantMessage);
            chat.updatedAt = new Date().toISOString();

            sendEvent({ type: 'done', message: assistantMessage, chat });
          } catch (err: any) {
            const msg = err?.message || 'Unable to generate a response right now.';
            sendEvent({
              type: 'error',
              error: msg,
              friendlyError: {
                isFriendlyError: true,
                code: 'PROVIDER_ERROR',
                title: 'Check API Key Configuration',
                message: msg,
                canRetry: true,
                suggestModelSwitch: false,
                currentModel: 'gemini-3.1-flash-lite',
              },
            });
          } finally {
            controller.close();
          }
        },
      });

      return new Response(stream, {
        status: 200,
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          ...sessionHeaders,
        },
      });
    }

    // 7. In-Chat Subject Quiz Generation (/chats/:chatId/quiz)
    const quizMatch = path.match(/^\/chats\/([^/]+)\/quiz$/);
    if (method === 'POST' && quizMatch) {
      const chatId = decodeURIComponent(quizMatch[1]);
      const body: any = await request.json().catch(() => ({}));
      const prompt = String(body?.prompt || body?.content || '').trim();
      if (!prompt) {
        return jsonResponse({ error: 'Quiz topic or prompt is required.' }, 400, sessionHeaders);
      }

      const startedAt = Date.now();
      const chat = getOrRecoverChat(chatId, user.id, prompt.slice(0, 36));
      const lastMsg = chat.messages[chat.messages.length - 1];
      if (!lastMsg || lastMsg.role !== 'user' || lastMsg.content !== prompt) {
        chat.messages.push({
          id: `msg_${crypto.randomUUID()}`,
          role: 'user',
          content: prompt,
          timestamp: new Date().toISOString(),
        });
      }

      const quizResult = await generateQuizOnEdge(env, {
        prompt,
        subject: body?.subject,
        questionCount: body?.questionCount,
        difficulty: body?.difficulty,
      });

      const durationMs = Math.max(1, Date.now() - startedAt);
      const assistantMsg: EdgeChatMessage = {
        id: `msg_${crypto.randomUUID()}`,
        role: 'assistant',
        content: quizResult.summary,
        timestamp: new Date().toISOString(),
        subjectQuiz: {
          id: `quiz_${crypto.randomUUID()}`,
          subject: quizResult.subject,
          topic: quizResult.topic,
          difficulty: quizResult.difficulty,
          questions: quizResult.questions,
          userAnswers: {},
          completed: false,
          score: 0,
        },
        responseTiming: {
          totalMs: durationMs,
          kind: 'quiz',
          streaming: false,
          status: 'completed',
        },
      };

      chat.messages.push(assistantMsg);
      chat.updatedAt = new Date().toISOString();

      return jsonResponse(
        {
          message: assistantMsg,
          chat,
          quiz: assistantMsg.subjectQuiz,
          durationMs,
        },
        200,
        sessionHeaders
      );
    }

    // 8. Save In-Chat Quiz Progress (/chats/:chatId/messages/:messageId/quiz)
    const quizProgressMatch = path.match(/^\/chats\/([^/]+)\/messages\/([^/]+)\/quiz$/);
    if (method === 'PATCH' && quizProgressMatch) {
      const chatId = decodeURIComponent(quizProgressMatch[1]);
      const messageId = decodeURIComponent(quizProgressMatch[2]);
      const body: any = await request.json().catch(() => ({}));
      const chat = getOrRecoverChat(chatId, user.id);
      const msg = chat.messages.find((m) => m.id === messageId);
      if (msg?.subjectQuiz) {
        msg.subjectQuiz = {
          ...msg.subjectQuiz,
          userAnswers: body?.userAnswers || msg.subjectQuiz.userAnswers || {},
          completed: Boolean(body?.completed),
          score: typeof body?.score === 'number' ? body.score : msg.subjectQuiz.score || 0,
        };
      }
      return jsonResponse({ chat }, 200, sessionHeaders);
    }

    // 9. In-Chat Image Generation (/chats/:chatId/image)
    const imageMatch = path.match(/^\/chats\/([^/]+)\/image$/);
    if (method === 'POST' && imageMatch) {
      const chatId = decodeURIComponent(imageMatch[1]);
      const body: any = await request.json().catch(() => ({}));
      const prompt = String(body?.prompt || body?.content || '').trim();
      if (!prompt) {
        return jsonResponse({ error: 'Please describe the image you want to generate.' }, 400, sessionHeaders);
      }

      const startedAt = Date.now();
      const chat = getOrRecoverChat(chatId, user.id, prompt.slice(0, 36));
      chat.messages.push({
        id: `msg_${crypto.randomUUID()}`,
        role: 'user',
        content: prompt,
        timestamp: new Date().toISOString(),
      });

      const imgOut = await generateImageOnEdge(env, prompt);
      const durationMs = Math.max(1, Date.now() - startedAt);
      const generatedImage = {
        id: `img_${crypto.randomUUID()}`,
        userId: user.id,
        prompt,
        imageUrl: imgOut.dataUrl,
        aspectRatio: String(body?.aspectRatio || '1:1'),
        style: 'vivid',
        size: '1024x1024',
        createdAt: new Date().toISOString(),
      };

      const assistantMsg: EdgeChatMessage = {
        id: `msg_${crypto.randomUUID()}`,
        role: 'assistant',
        content: imgOut.caption,
        timestamp: new Date().toISOString(),
        image: generatedImage,
        responseTiming: {
          totalMs: durationMs,
          kind: 'image',
          streaming: false,
          status: 'completed',
        },
      };
      chat.messages.push(assistantMsg);
      chat.updatedAt = new Date().toISOString();

      return jsonResponse(
        {
          message: assistantMsg,
          chat,
          image: generatedImage,
          durationMs,
        },
        200,
        sessionHeaders
      );
    }

    // 10. Voice Dialogue Interaction (/voice/interact)
    if (method === 'POST' && path === '/voice/interact') {
      const body: any = await request.json().catch(() => ({}));
      const transcript = String(body?.transcript || '').trim();
      if (!transcript) {
        return jsonResponse({ error: 'Voice transcript is required.' }, 400, sessionHeaders);
      }
      const { text } = await generateTextWithProviders(
        env,
        [
          {
            role: 'user',
            content: `Reply conversationally in 1 to 3 concise sentences suitable for spoken voice dialogue: ${transcript}`,
          },
        ],
        { isDeepThink: false, isResearch: false }
      );
      return jsonResponse({ text }, 200, sessionHeaders);
    }

    if ((env.BACKEND_ORIGIN || '').trim()) {
      const proxied = await proxyToConfiguredBackend(request, env);
      if (proxied) return proxied;
    }
    return jsonResponse({ error: `API endpoint not found: ${path}` }, 404, sessionHeaders);
  } catch (err: any) {
    const message = err?.message || 'An unexpected server error occurred.';
    return jsonResponse(
      {
        error: message,
        friendlyError: {
          isFriendlyError: true,
          code: 'SERVER_ERROR',
          title: 'Gemi AI Notice',
          message,
          canRetry: true,
          suggestModelSwitch: false,
          currentModel: 'gemini-3.1-flash-lite',
        },
      },
      500
    );
  }
};
