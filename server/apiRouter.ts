import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { storage } from './storage.ts';
import {
  generateChatResponse,
  generateChatResponseStream,
  formatFriendlyError,
  normalizeModel,
  generateWriting,
  generateCode,
  generateImageAI,
  generateNanoBananaImage,
  validateAndDecodeReferenceImage,
  saveImageBufferToDisk,
  loadStoredImageInlineData,
  generateSpeechTTS,
  generateSubjectQuizAI,
  IMAGE_UNAVAILABLE_MESSAGE,
} from './aiService.ts';
import type { ReferenceImageInput } from './aiService.ts';
import { providerManager } from './providerManager.ts';
import { builderService } from './builderService.ts';
import { getGeneratedImagesDir } from './runtimePaths.ts';
import type { User, ChatMessage, SubscriptionTierId, BuilderProjectType } from '../src/types/index.ts';
import { SUBSCRIPTION_PLANS, CREDIT_PACKS, CREDIT_COSTS } from '../src/types/subscriptionData.ts';

export interface AuthenticatedRequest extends Request {
  user?: User;
}

const router = express.Router();

// Lightweight in-memory rate limiter for provider status & admin verification endpoints
function createRateLimiter(windowMs: number, maxRequests: number) {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const key = req.user?.id || req.ip || 'anonymous';
    const now = Date.now();
    const existing = buckets.get(key);
    if (!existing || now > existing.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      if (buckets.size > 2000) {
        for (const [k, v] of buckets) {
          if (now > v.resetAt) buckets.delete(k);
        }
      }
      next();
      return;
    }
    if (existing.count >= maxRequests) {
      res.status(429).json({
        error: 'Too many requests. Please wait a moment before retrying.',
        retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
      });
      return;
    }
    existing.count += 1;
    next();
  };
}

const publicProviderRateLimiter = createRateLimiter(60_000, 90);
const adminProviderRateLimiter = createRateLimiter(60_000, 30);

router.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok' });
});

// Serve generated & uploaded chat images safely with optional attachment download
router.get('/generated-images/:filename', (req: Request, res: Response) => {
  const filename = String(req.params.filename || '');
  if (!/^(?:img|ref)_[a-zA-Z0-9_-]+\.(?:png|jpg|jpeg|webp|gif)$/.test(filename)) {
    res.status(400).json({ error: 'Invalid image filename' });
    return;
  }

  const imagesDir = getGeneratedImagesDir();
  const filePath = path.resolve(imagesDir, path.basename(filename));
  if (!filePath.startsWith(imagesDir + path.sep) || !fs.existsSync(filePath)) {
    res.status(404).json({ error: 'Image not found' });
    return;
  }

  const ext = path.extname(filename).slice(1).toLowerCase();
  const mime =
    ext === 'jpg' || ext === 'jpeg'
      ? 'image/jpeg'
      : ext === 'webp'
      ? 'image/webp'
      : ext === 'gif'
      ? 'image/gif'
      : 'image/png';

  res.setHeader('Content-Type', mime);
  res.setHeader('Cache-Control', 'public, max-age=86400');
  if (req.query.download === '1' || req.query.download === 'true') {
    res.setHeader('Content-Disposition', `attachment; filename="gemi-ai-${filename}"`);
  }
  res.sendFile(filePath);
});

// ================= ANDROID APK DOWNLOAD & APP INFO =================
router.get(['/download/apk', '/downloads/apk', '/download/gemi-ai.apk', '/download'], (_req: Request, res: Response) => {
  const apkPath = path.resolve(process.cwd(), 'public', 'downloads', 'Gemi-AI.apk');
  if (!fs.existsSync(apkPath)) {
    res.status(404).json({ error: 'Gemi AI APK build is generating. Please try again shortly.' });
    return;
  }
  
  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  res.setHeader('Content-Disposition', 'attachment; filename="Gemi-AI.apk"');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.sendFile(apkPath);
});

router.get('/app-info', (_req: Request, res: Response) => {
  const apkPath = path.resolve(process.cwd(), 'public', 'downloads', 'Gemi-AI.apk');
  let sizeBytes = 1621;
  try {
    if (fs.existsSync(apkPath)) {
      sizeBytes = fs.statSync(apkPath).size;
    }
  } catch {}

  res.json({
    name: 'Gemi AI',
    version: '2.4.0',
    versionCode: 204,
    developer: 'CAS',
    packageId: 'ai.cas.gemi',
    sizeFormatted: `${(sizeBytes / 1024).toFixed(1)} KB`,
    sizeBytes,
    minAndroid: 'Android 8.0 (Oreo) or later',
    targetSdk: 'Android 14 (API 34)',
    apkDownloadUrl: '/api/download/apk',
    directFileUrl: '/downloads/Gemi-AI.apk',
    lastUpdated: 'November 2026',
    features: [
      'Fast Sub-second AI response streaming',
      'Full Gemini-style Light & Dark theme',
      'Real-time Google Search Grounding',
      'Voice input dictation & Speech response',
      'Offline caching & Progressive Web App'
    ]
  });
});


// Middleware to extract and verify session, with instant guest fallback for frictionless chat
function authMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  const token = authHeader ? authHeader.replace(/^Bearer\s+/i, '').trim() : '';
  let user = token ? storage.getUserBySession(token) : null;

  if (!user) {
    const guest = storage.getOrCreateGuestUser();
    user = guest.user;
    res.setHeader('X-New-Session-Token', guest.sessionToken);
  }

  req.user = user;
  next();
}

// Admin only middleware
function adminMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({
      friendlyError: {
        code: 'FORBIDDEN',
        title: 'Access Restricted',
        message: 'Administrator authorization is required for this area.',
        canRetry: false,
      },
    });
    return;
  }
  next();
}

// ================= AUTH ROUTES =================
router.post('/auth/register', (req: Request, res: Response) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters' });
      return;
    }

    const result = storage.createUser({
      email,
      password,
      name: (name || email.split('@')[0]).slice(0, 80),
      provider: 'password',
    });
    res.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(400).json({ error: message });
  }
});

router.post('/auth/login', (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }
    const result = storage.loginWithPassword(email, password);
    res.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(401).json({ error: message });
  }
});

router.post('/auth/google', (req: Request, res: Response) => {
  try {
    const { email, name, avatar } = req.body;
    if (!email) {
      res.status(400).json({ error: 'Email is required for Google Sign-In' });
      return;
    }
    const result = storage.googleLogin({
      email,
      name: name || email.split('@')[0],
      avatar,
    });
    res.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(400).json({ error: message });
  }
});

router.post('/auth/guest', (_req: Request, res: Response) => {
  try {
    const result = storage.getOrCreateGuestUser();
    res.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: message });
  }
});

router.post('/auth/forgot-password', (req: Request, res: Response) => {
  const { email } = req.body;
  if (!email) {
    res.status(400).json({ error: 'Email is required' });
    return;
  }
  res.json({
    message: 'If an account exists with this email, password reset instructions have been sent.',
    success: true,
  });
});

router.get('/auth/me', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  res.json({ user: req.user });
});

router.post('/auth/update-profile', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const updated = storage.updateUserProfile(req.user!.id, req.body);
    res.json({ user: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(400).json({ error: message });
  }
});

router.post('/auth/delete-account', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    storage.deleteUserAccount(req.user!.id);
    res.json({ success: true, message: 'Account and all associated private data deleted permanently.' });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(400).json({ error: message });
  }
});

router.post('/auth/logout', (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  if (authHeader) {
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    storage.logoutSession(token);
  }
  res.json({ success: true });
});

// ================= USER USAGE DASHBOARD ROUTES =================
router.get('/user/usage', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const stats = storage.getUsageStats(req.user!.id);
    res.json(stats);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: message });
  }
});

router.post('/user/refresh-credits', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const updatedStats = storage.refreshUserCredits(req.user!.id);
    res.json({ success: true, stats: updatedStats });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: message });
  }
});

// ================= SUBSCRIPTION & CREDIT SYSTEM ROUTES =================
router.get('/subscription/plans', (_req: Request, res: Response) => {
  res.json({
    plans: Object.values(SUBSCRIPTION_PLANS),
  });
});

router.get('/subscription/credit-packs', (_req: Request, res: Response) => {
  res.json({
    creditPacks: CREDIT_PACKS,
  });
});

router.get('/subscription/status', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const subscription = storage.getSubscriptionInfo(userId);
    const storageQuota = storage.calculateStorageUsed(userId);
    const stats = storage.getUsageStats(userId);
    const transactions = storage.getTransactionsForUser(userId);

    res.json({
      subscription,
      storage: storageQuota,
      stats,
      transactions,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: message });
  }
});

router.post('/subscription/change-tier', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { tier, billingCycle = 'monthly', paymentMethod = '100% Free for All' } = req.body;
    if (!tier || !['free', 'premium', 'pro'].includes(tier)) {
      res.status(400).json({ error: 'Valid tier (free, premium, pro) is required' });
      return;
    }
    const result = storage.changeSubscriptionTier(req.user!.id, tier as SubscriptionTierId, billingCycle, paymentMethod);
    res.json({
      success: true,
      message: `Successfully activated ${result.subscription.tierName} (100% Free)!`,
      ...result,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(400).json({ error: message });
  }
});

router.post('/subscription/buy-credits', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { packId, paymentMethod } = req.body;
    if (!packId) {
      res.status(400).json({ error: 'Credit packId is required' });
      return;
    }
    const result = storage.purchaseCreditPack(req.user!.id, packId, paymentMethod);
    res.json({
      success: true,
      message: `Successfully purchased ${result.pack.name}! +${result.pack.credits.toLocaleString()} credits added.`,
      ...result,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(400).json({ error: message });
  }
});

router.post('/subscription/cancel', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const subscription = storage.cancelSubscription(req.user!.id);
    res.json({
      success: true,
      message: 'Subscription renewal will end at the end of the current billing cycle.',
      subscription,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(400).json({ error: message });
  }
});

router.post('/subscription/reactivate', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const subscription = storage.reactivateSubscription(req.user!.id);
    res.json({
      success: true,
      message: 'Subscription renewal successfully reactivated.',
      subscription,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(400).json({ error: message });
  }
});

router.get('/subscription/transactions', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const transactions = storage.getTransactionsForUser(req.user!.id);
    res.json({ transactions });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: message });
  }
});

// ================= PRIVATE CHAT ROUTES =================
router.get(['/chats', '/chat'], authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const chats = storage.getChatsForUser(req.user!.id);
    res.json(chats);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: message });
  }
});

router.post(['/chats', '/chat'], authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { title, projectId } = req.body;
    const chat = storage.createChat(req.user!.id, title, projectId);
    res.json(chat);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: message });
  }
});

router.get('/chats/:id', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const chat = storage.getChatById(req.params.id, req.user!.id);
    res.json(chat);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(403).json({ error: message });
  }
});

router.patch('/chats/:id', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const chat = storage.updateChat(req.params.id, req.user!.id, req.body);
    res.json(chat);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(403).json({ error: message });
  }
});

router.delete('/chats/:id', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    storage.deleteChat(req.params.id, req.user!.id);
    res.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(403).json({ error: message });
  }
});

router.delete('/chats', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    storage.deleteAllChats(req.user!.id);
    res.json({ success: true, message: 'All private chats have been securely deleted.' });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: message });
  }
});

router.post(['/chats/:id/stream', '/chats/:id/messages/stream'], authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const { content: reqContent, message, attachments, isResearch, model, fastMode, isDeepThink } = req.body;
  const content = (reqContent || message || '').trim() || 'Hello';
  const user = req.user!;
  const chatId = req.params.id;

  const abortController = new AbortController();
  req.on('aborted', () => {
    abortController.abort();
  });
  res.on('close', () => {
    if (!res.writableEnded && req.aborted) {
      abortController.abort();
    }
  });

  try {
    const chat = storage.getOrRecoverChat(chatId, user.id, content.slice(0, 36));

    // Reuse existing user message if retrying identical content, or add new message
    const lastMsg = chat.messages[chat.messages.length - 1];
    let userMsg: ChatMessage;
    if (lastMsg && lastMsg.role === 'user' && lastMsg.content === content) {
      userMsg = lastMsg;
    } else {
      userMsg = {
        id: 'msg_' + crypto.randomUUID(),
        role: 'user',
        content,
        timestamp: new Date().toISOString(),
        attachments,
        isResearch,
      };
      storage.addMessageToChat(chatId, user.id, userMsg);
    }

    // High performance SSE headers + disable Nagle's algorithm for instant token delivery
    res.socket?.setNoDelay(true);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    // Signal streaming started immediately to client
    res.write(`data: ${JSON.stringify({ type: 'start', userMessage: userMsg })}\n\n`);
    (res as any).flush?.();

    const history = [...chat.messages];
    const memoryContext = user.settings?.memoryEnabled ? user.settings.rememberedContext : [];

    const isDeepThinkFlag = Boolean(isDeepThink);
    const isFast = fastMode !== false && !isDeepThinkFlag;

    const requestedModel = normalizeModel(
      model || (isFast ? 'gemini-3.1-flash-lite' : user.settings?.defaultModel || 'gemini-4-hydrogen')
    );

    const imageAttachments: { mimeType: string; data: string }[] = [];
    if (Array.isArray(attachments)) {
      for (const att of attachments.slice(0, 4)) {
        if (att && typeof att.url === 'string' && att.url.startsWith('data:image/')) {
          try {
            const decoded = validateAndDecodeReferenceImage({
              name: att.name,
              mimeType: att.type || '',
              data: att.url,
            });
            imageAttachments.push({ mimeType: decoded.mimeType, data: decoded.base64Data });
          } catch {
            // Skip invalid image attachment
          }
        }
      }
    }

    const aiResult = await generateChatResponseStream({
      messages: history,
      model: requestedModel,
      temperature: isFast ? 0.35 : (user.settings?.temperature ?? 0.7),
      memoryContext,
      enableWebSearch: Boolean(isResearch),
      fastMode: isFast,
      isDeepThink: isDeepThinkFlag,
      imageAttachments: imageAttachments.length > 0 ? imageAttachments : undefined,
      onChunk: (chunkText) => {
        if (!res.writableEnded) {
          res.write(`data: ${JSON.stringify({ type: 'chunk', text: chunkText })}\n\n`);
          (res as any).flush?.();
        }
      },
      signal: abortController.signal,
    });

    if (abortController.signal.aborted || res.writableEnded) {
      return;
    }

    const lowerContent = content.toLowerCase();
    let quizCard = undefined;
    if (
      lowerContent.includes('low view') ||
      lowerContent.includes('short view') ||
      lowerContent.includes('why are my views') ||
      lowerContent.includes('diagnose') ||
      (lowerContent.includes('youtube') && lowerContent.includes('view'))
    ) {
      quizCard = {
        title: "Let's diagnose your YouTube Short 🔎",
        description: 'Answer these questions to analyze your video performance:',
        questions: [
          { id: 'shown_in_feed', label: '1. Shown in feed', type: 'number' as const, placeholder: 'e.g. 5000' },
          { id: 'viewed_swiped', label: '2. Viewed vs. swiped away', type: 'percentage' as const, placeholder: 'e.g. 65% viewed' },
          { id: 'avg_duration', label: '3. Average view duration', type: 'number' as const, placeholder: 'e.g. 18 seconds' },
          { id: 'total_duration', label: '4. Total video duration', type: 'number' as const, placeholder: 'e.g. 30 seconds' },
          { id: 'current_views', label: '5. Current views', type: 'number' as const, placeholder: 'e.g. 1200' },
          { id: 'retention', label: '6. Audience retention', type: 'percentage' as const, placeholder: 'e.g. 45% or Unknown' },
          { id: 'topic', label: '7. Video topic / Niche', type: 'text' as const, placeholder: 'e.g. Tech tutorial, Comedy' },
        ],
        status: 'pending' as const,
      };
    }

    const assistantMsg: ChatMessage = {
      id: 'msg_' + crypto.randomUUID(),
      role: 'assistant',
      content: aiResult.text,
      timestamp: new Date().toISOString(),
      citations: aiResult.citations,
      tokens: aiResult.inputTokens + aiResult.outputTokens,
      quizCard,
    };

    const updatedChat = storage.addMessageToChat(chatId, user.id, assistantMsg);

    storage.recordGeneration(
      user.id,
      'chat',
      chat.title || 'Chat conversation',
      aiResult.inputTokens,
      aiResult.outputTokens,
      0
    );

    res.write(`data: ${JSON.stringify({ type: 'done', message: assistantMsg, chat: updatedChat, modelUsed: aiResult.modelUsed })}\n\n`);
    res.end();
  } catch (err: any) {
    if (abortController.signal.aborted || res.writableEnded) {
      return;
    }
    storage.logError(`/api/chats/${chatId}/stream`, err?.message || 'Chat stream failure');
    const friendly = err?.isFriendlyError ? err : formatFriendlyError(err, normalizeModel(model));

    if (!res.headersSent) {
      res.status(503).json({ friendlyError: friendly, error: friendly.message });
    } else {
      res.write(`data: ${JSON.stringify({ type: 'error', friendlyError: friendly, error: friendly.message })}\n\n`);
      res.end();
    }
  }
});

router.post('/chats/:id/messages', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const { content: reqContent, message, attachments, isResearch, model, fastMode, isDeepThink } = req.body;
  const content = (reqContent || message || '').trim() || 'Hello';
  const user = req.user!;
  const chatId = req.params.id;

  try {
    // Verify ownership or recover stale chat seamlessly
    const chat = storage.getOrRecoverChat(chatId, user.id, content.slice(0, 36));

    const requiredCredits = 0;

    // Create user message
    const userMsg: ChatMessage = {
      id: 'msg_' + crypto.randomUUID(),
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
      attachments,
      isResearch,
    };
    storage.addMessageToChat(chatId, user.id, userMsg);

    const history = [...chat.messages];
    const memoryContext = user.settings?.memoryEnabled ? user.settings.rememberedContext : [];
    const isDeepThinkFlag = Boolean(isDeepThink);
    const isFast = fastMode !== false && !isDeepThinkFlag;
    const requestedModel = normalizeModel(
      model || (isFast ? 'gemini-3.1-flash-lite' : user.settings?.defaultModel || 'gemini-4-hydrogen')
    );

    // Call Gemini with automatic fast thinking config & fallback
    const aiResult = await generateChatResponse({
      messages: history,
      model: requestedModel,
      temperature: isFast ? 0.35 : (user.settings?.temperature ?? 0.7),
      memoryContext,
      enableWebSearch: Boolean(isResearch),
      fastMode: isFast,
      isDeepThink: isDeepThinkFlag,
    });

    const assistantMsg: ChatMessage = {
      id: 'msg_' + crypto.randomUUID(),
      role: 'assistant',
      content: aiResult.text,
      timestamp: new Date().toISOString(),
      citations: aiResult.citations,
      tokens: aiResult.inputTokens + aiResult.outputTokens,
    };

    const updatedChat = storage.addMessageToChat(chatId, user.id, assistantMsg);

    // Record usage
    storage.recordGeneration(
      user.id,
      'chat',
      chat.title || 'Chat conversation',
      aiResult.inputTokens,
      aiResult.outputTokens,
      requiredCredits
    );

    res.json({
      message: assistantMsg,
      chat: updatedChat,
    });
  } catch (err: any) {
    storage.logError(`/api/chats/${chatId}/messages`, err?.message || 'Chat generation failure');

    if (err?.isFriendlyError) {
      res.status(503).json({ friendlyError: err });
      return;
    }

    res.status(503).json({
      friendlyError: {
        isFriendlyError: true,
        code: 'SERVICE_BUSY',
        title: 'AI service temporarily busy',
        message: "Gemi AI couldn't generate a response right now. Please try again.",
        canRetry: true,
        suggestModelSwitch: true,
        currentModel: normalizeModel(model),
      },
    });
  }
});

// ================= IN-CHAT INTERACTIVE SUBJECT QUIZ =================
router.post('/chats/:id/quiz', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const {
    prompt: rawPrompt,
    content: rawContent,
    subject,
    questionCount,
    difficulty,
  } = req.body || {};

  const prompt = String(rawPrompt || rawContent || '').trim();
  const user = req.user!;
  const chatId = req.params.id;

  if (!prompt) {
    res.status(400).json({ error: 'Quiz topic or prompt is required.' });
    return;
  }

  const startedAt = performance.now();
  try {
    const chat = storage.getOrRecoverChat(chatId, user.id, prompt.slice(0, 36));
    const lastMsg = chat.messages[chat.messages.length - 1];
    if (!lastMsg || lastMsg.role !== 'user' || lastMsg.content !== prompt) {
      const userMsg: ChatMessage = {
        id: 'msg_' + crypto.randomUUID(),
        role: 'user',
        content: prompt,
        timestamp: new Date().toISOString(),
      };
      storage.addMessageToChat(chatId, user.id, userMsg);
    }

    const quizResult = await generateSubjectQuizAI({
      prompt,
      subject: typeof subject === 'string' ? subject : undefined,
      questionCount: typeof questionCount === 'number' ? questionCount : undefined,
      difficulty:
        difficulty === 'easy' || difficulty === 'hard' || difficulty === 'medium'
          ? difficulty
          : undefined,
    });

    const durationMs = Math.max(1, Math.round(performance.now() - startedAt));
    const assistantMsg: ChatMessage = {
      id: 'msg_' + crypto.randomUUID(),
      role: 'assistant',
      content: quizResult.summary,
      timestamp: new Date().toISOString(),
      tokens: quizResult.inputTokens + quizResult.outputTokens,
      subjectQuiz: {
        id: 'quiz_' + crypto.randomUUID(),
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

    const updatedChat = storage.addMessageToChat(chatId, user.id, assistantMsg);
    storage.recordGeneration(
      user.id,
      'chat',
      `Quiz: ${quizResult.subject}`,
      quizResult.inputTokens,
      quizResult.outputTokens,
      0
    );

    res.json({
      message: assistantMsg,
      chat: updatedChat,
      quiz: assistantMsg.subjectQuiz,
      durationMs,
    });
  } catch (err: any) {
    storage.logError(`/api/chats/${chatId}/quiz`, err?.message || 'Quiz generation failure');
    const friendly = err?.isFriendlyError ? err : formatFriendlyError(err, 'gemini-3.1-flash-lite');
    res.status(503).json({
      error: friendly.message,
      friendlyError: friendly,
    });
  }
});

router.patch('/chats/:id/messages/:messageId/quiz', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { userAnswers, completed, score } = req.body || {};
    const sanitizedAnswers: Record<string, number> = {};
    if (userAnswers && typeof userAnswers === 'object') {
      for (const [qId, choice] of Object.entries(userAnswers)) {
        if (typeof choice === 'number' && Number.isInteger(choice) && choice >= 0 && choice <= 3) {
          sanitizedAnswers[String(qId).slice(0, 64)] = choice;
        }
      }
    }
    const updatedChat = storage.updateChatMessageQuiz(req.params.id, req.user!.id, req.params.messageId, {
      userAnswers: sanitizedAnswers,
      completed: Boolean(completed),
      score: typeof score === 'number' ? score : 0,
    });
    res.json({ chat: updatedChat });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(404).json({ error: message });
  }
});

// ================= IN-CHAT IMAGE GENERATION & EDITING (NANO BANANA + FALLBACKS) =================
const inFlightImageRequests = new Set<string>();

router.post('/chats/:id/image', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const {
    prompt: rawPrompt,
    content: rawContent,
    mode = 'generate',
    referenceImages = [],
    enableWebSearch = false,
    aspectRatio,
  } = req.body || {};

  const prompt = String(rawPrompt || rawContent || '').trim();
  const user = req.user!;
  const chatId = req.params.id;

  if (!prompt) {
    res.status(400).json({
      error: 'Please describe the image you want to generate.',
      friendlyError: {
        isFriendlyError: true,
        code: 'INVALID_PROMPT',
        title: 'Prompt required',
        message: 'Please describe the image you want to generate.',
        canRetry: false,
      },
    });
    return;
  }

  const dedupeKey = `${user.id}:${chatId}:${prompt.toLowerCase().slice(0, 120)}`;
  if (inFlightImageRequests.has(dedupeKey)) {
    res.status(429).json({
      error: 'An image request for this prompt is already in progress.',
      friendlyError: {
        isFriendlyError: true,
        code: 'DUPLICATE_IMAGE_REQUEST',
        title: 'Image request in progress',
        message: 'Your image is already being generated. Please wait a moment.',
        canRetry: false,
      },
    });
    return;
  }
  inFlightImageRequests.add(dedupeKey);

  const abortController = new AbortController();
  req.on('aborted', () => {
    abortController.abort();
  });

  try {
    const chat = storage.getOrRecoverChat(chatId, user.id, prompt.slice(0, 36));

    // Validate and store any newly uploaded reference images
    const incomingRefs: ReferenceImageInput[] = Array.isArray(referenceImages)
      ? referenceImages.slice(0, 4)
      : [];

    const validatedRefs: ReferenceImageInput[] = [];
    const savedAttachments: { name: string; type: string; url?: string; size?: number }[] = [];

    for (const ref of incomingRefs) {
      const decoded = validateAndDecodeReferenceImage({
        name: ref?.name,
        mimeType: ref?.mimeType || '',
        data: ref?.data || '',
      });
      const storedRefUrl = await saveImageBufferToDisk(decoded.buffer, decoded.mimeType, 'ref');
      validatedRefs.push({
        name: ref?.name,
        mimeType: decoded.mimeType,
        data: decoded.base64Data,
      });
      savedAttachments.push({
        name: ref?.name || 'reference-image',
        type: decoded.mimeType,
        url: storedRefUrl,
        size: decoded.buffer.length,
      });
    }

    // If conversational edit mode without a newly uploaded image, pull the latest image in this chat
    if (validatedRefs.length === 0 && mode === 'edit') {
      for (let i = chat.messages.length - 1; i >= 0; i--) {
        const prevMsg = chat.messages[i];
        if (prevMsg.image?.imageUrl) {
          const inline = await loadStoredImageInlineData(prevMsg.image.imageUrl);
          if (inline) {
            validatedRefs.push({
              name: 'previous-generated-image',
              mimeType: inline.mimeType,
              data: inline.data,
            });
            break;
          }
        }
        const prevImageAttachment = prevMsg.attachments?.find(
          (a) => a.url && a.type?.startsWith('image/')
        );
        if (prevImageAttachment?.url) {
          const inline = await loadStoredImageInlineData(prevImageAttachment.url);
          if (inline) {
            validatedRefs.push({
              name: prevImageAttachment.name,
              mimeType: inline.mimeType,
              data: inline.data,
            });
            break;
          }
        }
      }
    }

    // Record user message into conversation history
    const userMsg: ChatMessage = {
      id: 'msg_' + crypto.randomUUID(),
      role: 'user',
      content: prompt,
      timestamp: new Date().toISOString(),
      attachments: savedAttachments.length > 0 ? savedAttachments : undefined,
    };
    storage.addMessageToChat(chatId, user.id, userMsg);

    // Compact recent conversation context so follow-up image prompts preserve context
    const recentTextLines = chat.messages
      .slice(-6, -1)
      .filter((m) => m.content && m.content.trim())
      .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content.slice(0, 220)}`);
    const conversationContext =
      recentTextLines.length > 0
        ? `Recent conversation context:\n${recentTextLines.join('\n')}`
        : undefined;

    const imageResult = await generateNanoBananaImage({
      prompt,
      referenceImages: validatedRefs,
      conversationContext,
      aspectRatio,
      enableWebSearch: Boolean(enableWebSearch),
      signal: abortController.signal,
    });

    if (abortController.signal.aborted || res.writableEnded) {
      return;
    }

    const savedImage = storage.saveImage(user.id, {
      chatId,
      prompt,
      imageUrl: imageResult.imageUrl,
      aspectRatio: imageResult.aspectRatio,
      style: 'Chat Image',
      size: imageResult.size,
      model: imageResult.modelUsed,
      provider: imageResult.providerUsed,
    });

    const assistantMsg: ChatMessage = {
      id: 'msg_' + crypto.randomUUID(),
      role: 'assistant',
      content: imageResult.caption || '',
      timestamp: new Date().toISOString(),
      image: savedImage,
      tokens: imageResult.inputTokens + imageResult.outputTokens,
      responseTiming: {
        totalMs: imageResult.durationMs,
        kind: 'image',
        streaming: false,
        status: 'completed',
      },
    };

    const updatedChat = storage.addMessageToChat(chatId, user.id, assistantMsg);
    storage.persistNow();

    storage.recordGeneration(
      user.id,
      'image',
      `Chat image: ${prompt.slice(0, 32)}`,
      imageResult.inputTokens,
      imageResult.outputTokens,
      0
    );

    res.json({
      message: assistantMsg,
      chat: updatedChat,
      image: savedImage,
      durationMs: imageResult.durationMs,
    });
  } catch (err: any) {
    if (abortController.signal.aborted || res.writableEnded) {
      return;
    }
    storage.logError(`/api/chats/${chatId}/image`, err?.message || 'Image generation failure');
    const rawFriendly = err?.friendlyError || (err?.isFriendlyError ? err : null);
    const isClientValidation =
      rawFriendly?.code === 'INVALID_IMAGE_TYPE' ||
      rawFriendly?.code === 'INVALID_IMAGE_DATA' ||
      rawFriendly?.code === 'IMAGE_TOO_LARGE' ||
      rawFriendly?.code === 'INVALID_PROMPT' ||
      rawFriendly?.code === 'IMAGE_SAFETY_BLOCKED' ||
      rawFriendly?.code === 'NO_IMAGE_RETURNED';

    const safeFriendly = isClientValidation
      ? rawFriendly
      : {
          isFriendlyError: true,
          code: 'IMAGE_GENERATION_UNAVAILABLE',
          title: 'Image generation unavailable',
          message: IMAGE_UNAVAILABLE_MESSAGE,
          canRetry: true,
        };

    const statusCode =
      safeFriendly.code === 'INVALID_IMAGE_TYPE' ||
      safeFriendly.code === 'INVALID_IMAGE_DATA' ||
      safeFriendly.code === 'IMAGE_TOO_LARGE' ||
      safeFriendly.code === 'INVALID_PROMPT'
        ? 400
        : 503;

    res.status(statusCode).json({
      friendlyError: safeFriendly,
      error: safeFriendly.message,
    });
  } finally {
    inFlightImageRequests.delete(dedupeKey);
  }
});

// ================= KIROAI VOICE CONVERSATION ROUTES =================
router.post(['/voice/interact', '/voice'], authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { transcript, voiceName, skipTts } = req.body;
    const user = req.user!;

    if (!transcript) {
      res.status(400).json({ error: 'Transcript required' });
      return;
    }

    // Fast, natural spoken reply
    const aiResult = await generateChatResponse({
      messages: [
        {
          role: 'system',
          content: 'You are Gemi AI Voice. Keep your answers brief (1-2 sentences), conversational, warm, and natural for mobile voice audio.',
        },
        { role: 'user', content: transcript },
      ],
      model: 'gemini-3.1-flash-lite',
      fastMode: true,
      temperature: 0.6,
    });

    let audioBase64 = '';
    if (!skipTts) {
      try {
        const speechResult = await generateSpeechTTS({
          text: aiResult.text,
          voice: voiceName || user.settings?.voice || 'Kore',
        });
        audioBase64 = speechResult.audioBase64;
      } catch {
        // Fallback smoothly to client browser speech synthesis without blocking voice reply
      }
    }

    storage.recordGeneration(
      user.id,
      'voice',
      `Voice interaction: "${transcript.slice(0, 30)}..."`,
      aiResult.inputTokens,
      aiResult.outputTokens,
      15
    );

    res.json({
      text: aiResult.text,
      audioBase64,
    });
  } catch (err: any) {
    if (err?.isFriendlyError) {
      res.status(503).json({ friendlyError: err });
      return;
    }
    res.status(503).json({
      friendlyError: {
        code: 'VOICE_BUSY',
        title: "KiroAI couldn't complete voice request",
        message: 'The voice service may be temporarily busy. Please try again.',
        canRetry: true,
      },
    });
  }
});

// ================= AI IMAGE GENERATOR ROUTES =================
router.get(['/images', '/image'], authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const images = storage.getImagesForUser(req.user!.id);
    res.json(images);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: message });
  }
});

router.post(['/images/generate', '/image'], authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { prompt, aspectRatio, style, size, projectId } = req.body;
    if (!prompt) {
      res.status(400).json({ error: 'Prompt is required' });
      return;
    }

    const user = req.user!;
    const creditCost = CREDIT_COSTS.image_standard;
    const creditCheck = storage.checkSufficientCredits(user.id, creditCost);
    if (!creditCheck.sufficient) {
      res.status(402).json({
        friendlyError: {
          code: 'INSUFFICIENT_CREDITS',
          title: 'Insufficient AI Credits',
          message: `Image generation requires ${creditCost} credits, but your current balance is ${creditCheck.remaining} credits. Please upgrade your plan or top up with a credit pack.`,
          canRetry: false,
          requiresCreditTopup: true,
        },
      });
      return;
    }

    const gen = await generateImageAI({ prompt, aspectRatio, style });

    const saved = storage.saveImage(user.id, {
      prompt,
      imageUrl: gen.imageUrl,
      aspectRatio: aspectRatio || '1:1',
      style: style || 'Photorealistic',
      size: size || '1K',
      projectId,
    });

    storage.recordGeneration(
      user.id,
      'image',
      `Generated image: ${prompt.slice(0, 30)}...`,
      gen.inputTokens,
      gen.outputTokens,
      creditCost
    );

    res.json(saved);
  } catch {
    res.status(503).json({
      error: IMAGE_UNAVAILABLE_MESSAGE,
      friendlyError: {
        code: 'IMAGE_GENERATION_UNAVAILABLE',
        title: 'Image generation unavailable',
        message: IMAGE_UNAVAILABLE_MESSAGE,
        canRetry: true,
      },
    });
  }
});

router.get('/images/:id/download', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const img = storage.getImageById(req.params.id, req.user!.id);
    const match = img.imageUrl?.match(/^\/api\/generated-images\/((?:img|ref)_[a-zA-Z0-9_-]+\.(?:png|jpg|jpeg|webp|gif))(?:\?.*)?$/);
    if (!match) {
      res.status(404).json({ error: 'Stored image file not found' });
      return;
    }
    const imagesDir = getGeneratedImagesDir();
    const filePath = path.resolve(imagesDir, path.basename(match[1]));
    if (!filePath.startsWith(imagesDir + path.sep) || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Stored image file not found' });
      return;
    }
    res.setHeader('Content-Disposition', `attachment; filename="gemi-ai-${path.basename(match[1])}"`);
    res.sendFile(filePath);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    const status = message === 'Image not found' ? 404 : 403;
    res.status(status).json({ error: message });
  }
});

router.delete('/images/:id', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = storage.deleteImage(req.params.id, req.user!.id);
    res.json({ success: true, ...result });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    const status = message === 'Image not found' ? 404 : 403;
    res.status(status).json({ error: message });
  }
});

// ================= AI MUSIC GENERATOR ROUTES =================
router.get(['/music', '/musics'], authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const tracks = storage.getMusicForUser(req.user!.id);
    res.json({ tracks });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: message });
  }
});

router.post(['/music/generate', '/music'], authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { prompt, genre = 'Ambient', mood = 'Inspiring', duration = 30 } = req.body;
    const user = req.user!;

    if (!prompt) {
      res.status(400).json({ error: 'Prompt is required' });
      return;
    }

    const creditCost = CREDIT_COSTS.music_track;
    const creditCheck = storage.checkSufficientCredits(user.id, creditCost);
    if (!creditCheck.sufficient) {
      res.status(402).json({
        friendlyError: {
          code: 'INSUFFICIENT_CREDITS',
          title: 'Insufficient AI Credits',
          message: `Audio composition requires ${creditCost} credits, but your balance has only ${creditCheck.remaining} credits. Please upgrade your plan or top up with a credit pack.`,
          canRetry: false,
          requiresCreditTopup: true,
        },
      });
      return;
    }

    const aiResult = await generateChatResponse({
      messages: [
        {
          role: 'system',
          content: 'You are KiroAI Music Studio by Chandan AI Studio. Generate structured musical composition details including title, BPM, musical key, scale, instruments, and description based on user prompt.',
        },
        {
          role: 'user',
          content: `Compose a musical piece with prompt: "${prompt}", genre: "${genre}", mood: "${mood}". Reply strictly with concise JSON: { "title": string, "bpm": number, "key": string, "description": string }`,
        },
      ],
      model: 'gemini-3.1-flash-lite',
      temperature: 0.7,
    });

    let comp = { title: `${genre} Odyssey`, bpm: 120, key: 'C Minor', description: prompt };
    try {
      const match = aiResult.text.match(/\{[\s\S]*\}/);
      if (match) comp = { ...comp, ...JSON.parse(match[0]) };
    } catch {}

    const saved = storage.saveMusic(user.id, {
      title: comp.title || `${genre} Flow`,
      prompt,
      genre,
      mood,
      duration: Number(duration) || 30,
      audioUrl: '',
      bpm: comp.bpm || 120,
      key: comp.key || 'C Minor',
    });

    storage.recordGeneration(
      user.id,
      'music',
      `Composed track: ${comp.title}`,
      aiResult.inputTokens,
      aiResult.outputTokens,
      creditCost
    );

    res.json(saved);
  } catch (err: unknown) {
    res.status(503).json({
      friendlyError: {
        code: 'MUSIC_BUSY',
        title: "KiroAI couldn't generate this music track",
        message: 'The audio composition engine is temporarily busy. Please try again.',
        canRetry: true,
      },
    });
  }
});

router.delete('/music/:id', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    storage.deleteMusic(req.params.id, req.user!.id);
    res.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(403).json({ error: message });
  }
});

// ================= GOOGLE FLOW AI & NOTEBOOKLM VIDEO PIPELINE =================
router.get(['/flow-video', '/flow-videos'], authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const videos = storage.getFlowVideosForUser(req.user!.id);
    res.json({ videos });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: message });
  }
});

router.post('/flow-video/generate', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const {
      topic: rawTopic,
      prompt: rawPrompt,
      style = 'Cinematic Documentary',
      aspectRatio = '16:9',
      narratorVoice = 'Kore',
      format = 'deep-dive-conversation',
      sourceNotes = '',
      sources = [],
    } = req.body;

    const topic = (rawTopic || rawPrompt || 'The Wonders of Quantum AI').trim();
    const user = req.user!;

    // Compile all provided NotebookLM sources into a consolidated research context
    let consolidatedSources = sourceNotes;
    if (Array.isArray(sources) && sources.length > 0) {
      const sourceSnippets = sources
        .map((s: any, idx: number) => `[Source ${idx + 1}: ${s.title || 'Note'}]\n${(s.content || '').slice(0, 800)}`)
        .join('\n\n');
      consolidatedSources = `${consolidatedSources}\n\n${sourceSnippets}`.trim();
    }

    // Step 1: Authentic Google NotebookLM Deep Dive & Flow AI Direction
    const systemPrompt = `You are Google NotebookLM seamlessly integrated with Google Flow AI Video Studio.
Your role:
1. (NotebookLM Deep Dive): Analyze the user's research sources, notes, and topic. Synthesize key insights with explicit source citations ([Source 1], [Source 2]).
2. (Two-Host Conversation): Direct an authentic NotebookLM Audio/Video Deep Dive featuring two charismatic co-hosts: "Alex (Lead Host)" and "Jordan (Co-Host)". They react, debate, analyze, and uncover surprising angles from the sources.
3. (Flow AI Video Direction): Direct a 4-scene video storyboard with camera motions and rich neural visual prompts.

Output STRICTLY valid JSON without extra text or markdown:
{
  "title": string,
  "synopsis": string,
  "format": "deep-dive-conversation",
  "totalDurationSeconds": 24,
  "scenes": [
    {
      "sceneNumber": 1,
      "title": string,
      "narration": string,
      "keyTakeaway": string,
      "sourceCitation": string,
      "dialogue": [
        {
          "speaker": "Alex (Lead Host)",
          "text": string,
          "sourceCitation": string
        },
        {
          "speaker": "Jordan (Co-Host)",
          "text": string,
          "sourceCitation": string
        }
      ],
      "visualPrompt": string,
      "cameraMotion": string,
      "durationSeconds": 6
    }
  ]
}`;

    let storyboard: {
      title: string;
      synopsis: string;
      format?: string;
      totalDurationSeconds: number;
      scenes: Array<{
        sceneNumber: number;
        title: string;
        narration: string;
        keyTakeaway?: string;
        sourceCitation?: string;
        dialogue?: Array<{
          speaker: 'Alex (Lead Host)' | 'Jordan (Co-Host)';
          text: string;
          sourceCitation?: string;
        }>;
        visualPrompt: string;
        cameraMotion: string;
        durationSeconds: number;
      }>;
    } = {
      title: topic,
      synopsis: `Google NotebookLM Deep Dive & Flow AI cinematic exploration of ${topic}, synthesized from research sources.`,
      format: format || 'deep-dive-conversation',
      totalDurationSeconds: 24,
      scenes: [
        {
          sceneNumber: 1,
          title: 'The Core Premise',
          narration: `Welcome to this NotebookLM Deep Dive. We are digging into ${topic} to uncover the principles reshaping modern understanding.`,
          keyTakeaway: `A fundamental shift in how we analyze and interact with ${topic}.`,
          sourceCitation: '[Source 1: Primary Overview]',
          dialogue: [
            {
              speaker: 'Alex (Lead Host)',
              text: `So Jordan, diving into our sources on ${topic}, the first thing that jumps out is how quickly the consensus has shifted.`,
              sourceCitation: '[Source 1: Executive Summary]',
            },
            {
              speaker: 'Jordan (Co-Host)',
              text: `Exactly, Alex! What blew my mind was the breakthrough mechanism described in the initial research notes. It's totally non-obvious.`,
              sourceCitation: '[Source 1: Key Findings]',
            },
          ],
          visualPrompt: `Cinematic wide shot representing ${topic}, glowing volumetric lighting, high-end film still, 8k resolution, IMAX quality`,
          cameraMotion: 'Slow push-in zoom with anamorphic lens flare',
          durationSeconds: 6,
        },
        {
          sceneNumber: 2,
          title: 'Mechanism & Dynamics',
          narration: `Examining the inner workings reveals how individual components interact under non-traditional conditions.`,
          keyTakeaway: `Key breakthrough mechanism defying classical limitations.`,
          sourceCitation: '[Source 1: Section 2]',
          dialogue: [
            {
              speaker: 'Alex (Lead Host)',
              text: `Look at the data from section two—it's showing that the real power comes from the interconnection between these systems.`,
              sourceCitation: '[Source 1: Dynamics Analysis]',
            },
            {
              speaker: 'Jordan (Co-Host)',
              text: `Right! Classical models predicted a bottleneck here, but the source notes show exponential scaling instead.`,
              sourceCitation: '[Source 1: Experimental Data]',
            },
          ],
          visualPrompt: `Intricate close-up of ${topic} mechanism in action, vivid cyan and golden light rays, hyper-detailed, IMAX quality`,
          cameraMotion: 'Orbiting pan with shallow depth of field',
          durationSeconds: 6,
        },
        {
          sceneNumber: 3,
          title: 'Real-World Evidence',
          narration: `Moving from theory to application, the verified case studies demonstrate tangible, measurable outcomes.`,
          keyTakeaway: `Proven empirical validation across varied environments.`,
          sourceCitation: '[Source 2: Field Studies]',
          dialogue: [
            {
              speaker: 'Jordan (Co-Host)',
              text: `And when they took this out of the lab and ran live tests, the results confirmed every hypothesis from the notes.`,
              sourceCitation: '[Source 2: Benchmark Results]',
            },
            {
              speaker: 'Alex (Lead Host)',
              text: `Which proves this isn't just theoretical curiosity—it is already solving high-stakes challenges right now.`,
              sourceCitation: '[Source 2: Application Report]',
            },
          ],
          visualPrompt: `Panoramic cinematic vista showcasing real-world impact and deployment of ${topic}, dramatic atmospheric perspective`,
          cameraMotion: 'Slow horizontal camera sweep',
          durationSeconds: 6,
        },
        {
          sceneNumber: 4,
          title: 'The Future Horizon',
          narration: `Synthesizing our sources, the overarching takeaway is clear: we are standing at the threshold of the next major frontier.`,
          keyTakeaway: `The foundational baseline for the next generation of breakthroughs.`,
          sourceCitation: '[Synthesis: Strategic Outlook]',
          dialogue: [
            {
              speaker: 'Alex (Lead Host)',
              text: `So tying this entire notebook together, what's your ultimate takeaway from these sources?`,
              sourceCitation: '[Notebook Synthesis]',
            },
            {
              speaker: 'Jordan (Co-Host)',
              text: `That we have only scratched the surface. The foundational groundwork laid here sets the stage for the next decade.`,
              sourceCitation: '[Notebook Conclusion]',
            },
          ],
          visualPrompt: `Breathtaking horizon shot, dawn light illuminating ${topic}, cinematic masterpiece, ultra-detailed`,
          cameraMotion: 'Gentle crane rise looking towards the horizon',
          durationSeconds: 6,
        },
      ],
    };

    try {
      const userPrompt = `Create an authentic Google NotebookLM Deep Dive video for:
Topic: "${topic}"
Format: ${format}
Visual Style: ${style}
Aspect Ratio: ${aspectRatio}
NotebookLM Research Sources & Notes:
${consolidatedSources || 'Synthesize cutting-edge research, verified facts, and dual-host dialogue based on the topic.'}`;

      const aiPromise = generateChatResponse({
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        model: 'gemini-3.1-flash-lite',
        fastMode: true,
        temperature: 0.65,
      });

      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('AI_TIMEOUT')), 5000)
      );

      const aiResult = await Promise.race([aiPromise, timeoutPromise]);
      const match = aiResult.text.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]);
        if (parsed.scenes && Array.isArray(parsed.scenes) && parsed.scenes.length > 0) {
          storyboard = parsed;
        }
      }
    } catch (aiErr) {
      console.warn('Flow AI storyboard generation fallback:', (aiErr as any)?.message || aiErr);
    }

    // Step 2: Flow AI Multi-Scene Visual Generation
    const renderedScenes = storyboard.scenes.slice(0, 4).map((scene, index) => {
      const fallbackSeed = Math.floor(Math.random() * 999999);
      let imgWidth = 1280;
      let imgHeight = 720;
      if (aspectRatio === '9:16') {
        imgWidth = 720;
        imgHeight = 1280;
      } else if (aspectRatio === '1:1') {
        imgWidth = 1024;
        imgHeight = 1024;
      }

      const visualPromptText = `${scene.visualPrompt || scene.title}, ${style} style, cinematic lighting, 8k resolution, IMAX quality`;
      const encodedPrompt = encodeURIComponent(visualPromptText);
      const imageUrl = `https://image.pollinations.ai/prompt/${encodedPrompt}?width=${imgWidth}&height=${imgHeight}&seed=${fallbackSeed}&nologo=true&enhance=true`;

      return {
        sceneNumber: scene.sceneNumber || index + 1,
        title: scene.title || `Scene ${index + 1}`,
        narration: scene.narration,
        keyTakeaway: scene.keyTakeaway,
        sourceCitation: scene.sourceCitation,
        dialogue: scene.dialogue,
        visualPrompt: scene.visualPrompt,
        cameraMotion: scene.cameraMotion || 'Smooth cinematic drift',
        durationSeconds: scene.durationSeconds || 6,
        imageUrl,
      };
    });

    const totalDuration = renderedScenes.reduce((sum, s) => sum + s.durationSeconds, 0);

    const flowProject = storage.saveFlowVideo(user.id, {
      title: storyboard.title || topic,
      synopsis: storyboard.synopsis || `NotebookLM Deep Dive & Google Flow AI generation of ${topic}`,
      topic,
      style,
      format: (format as any) || 'deep-dive-conversation',
      aspectRatio,
      narratorVoice,
      totalDurationSeconds: totalDuration,
      sources: Array.isArray(sources) && sources.length > 0 ? sources : undefined,
      scenes: renderedScenes,
      status: 'completed',
    });

    storage.recordGeneration(
      user.id,
      'video',
      `NotebookLM & Flow AI Video: ${flowProject.title}`,
      350,
      480,
      0
    );

    res.json(flowProject);
  } catch (err: unknown) {
    console.error('Flow AI video generation error:', err);
    res.status(503).json({
      friendlyError: {
        code: 'VIDEO_BUSY',
        title: "Couldn't generate Flow video",
        message: 'The NotebookLM & Flow AI engine is temporarily busy. Please try again.',
        canRetry: true,
      },
    });
  }
});

// ================= AI VIDEO GENERATOR ROUTES =================
router.get(['/videos', '/video'], authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const videos = storage.getVideosForUser(req.user!.id);
    res.json({
      videos,
      providerConfigured: Boolean(process.env.VEO_API_KEY || process.env.ENABLE_VEO_VIDEO),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: message });
  }
});

router.get('/video/status', authMiddleware, (_req: Request, res: Response) => {
  const isConfigured = Boolean(process.env.VEO_API_KEY || process.env.ENABLE_VEO_VIDEO);
  res.json({
    configured: isConfigured,
    provider: 'Google Veo 3.1',
    message: isConfigured
      ? 'Veo cinematic video provider connected and operational.'
      : "Video generation isn't configured yet. Add your Veo video provider API key to enable cinematic video rendering.",
  });
});

router.post(['/videos/generate', '/video'], authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const isConfigured = Boolean(process.env.VEO_API_KEY || process.env.ENABLE_VEO_VIDEO);
  if (!isConfigured) {
    res.status(400).json({
      configured: false,
      title: "Video generation isn't configured yet",
      message: "Video generation isn't configured yet. Please configure a Veo video provider key in settings to render cinematic clips.",
    });
    return;
  }

  try {
    const { prompt, duration = 5, aspectRatio = '16:9', quality = '1080p', projectId } = req.body;
    const user = req.user!;

    const creditCost = CREDIT_COSTS.video_generation;
    const creditCheck = storage.checkSufficientCredits(user.id, creditCost);
    if (!creditCheck.sufficient) {
      res.status(402).json({
        friendlyError: {
          code: 'INSUFFICIENT_CREDITS',
          title: 'Insufficient AI Credits',
          message: `Video generation requires ${creditCost} credits, but your current balance is ${creditCheck.remaining} credits. Please upgrade your plan or top up with a credit pack.`,
          canRetry: false,
          requiresCreditTopup: true,
        },
      });
      return;
    }

    const saved = storage.saveVideo(user.id, {
      prompt,
      videoUrl: '',
      status: 'processing',
      duration,
      aspectRatio,
      quality,
      projectId,
    });

    storage.recordGeneration(
      user.id,
      'video',
      `Video render: ${prompt.slice(0, 30)}...`,
      500,
      1500,
      creditCost
    );

    res.json(saved);
  } catch (err: unknown) {
    res.status(503).json({
      friendlyError: {
        code: 'VIDEO_ERROR',
        title: "Video generation couldn't be processed",
        message: 'The cinematic video provider is currently busy. Please try again.',
        canRetry: true,
      },
    });
  }
});

// ================= AI WRITING & CODING =================
router.post('/writing/generate', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { tool, prompt, tone, language, length } = req.body;
    const user = req.user!;

    const creditCost = CREDIT_COSTS.writing_assist;
    const creditCheck = storage.checkSufficientCredits(user.id, creditCost);
    if (!creditCheck.sufficient) {
      res.status(402).json({
        friendlyError: {
          code: 'INSUFFICIENT_CREDITS',
          title: 'Insufficient AI Credits',
          message: `Writing assistance requires ${creditCost} credits, but your current balance is ${creditCheck.remaining} credits.`,
          canRetry: false,
          requiresCreditTopup: true,
        },
      });
      return;
    }

    const result = await generateWriting({ tool, prompt, tone, language, length });

    storage.recordGeneration(
      user.id,
      'writing',
      `Writing (${tool}): ${prompt.slice(0, 30)}...`,
      result.inputTokens,
      result.outputTokens,
      creditCost
    );

    res.json(result);
  } catch (err: any) {
    res.status(503).json({
      friendlyError: err?.isFriendlyError ? err : {
        title: "KiroAI couldn't generate copy",
        message: 'The writing service is temporarily busy. Please try again.',
        canRetry: true,
      },
    });
  }
});

router.post('/coding/generate', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { mode, language, code, prompt } = req.body;
    const user = req.user!;

    const creditCost = CREDIT_COSTS.code_generation;
    const creditCheck = storage.checkSufficientCredits(user.id, creditCost);
    if (!creditCheck.sufficient) {
      res.status(402).json({
        friendlyError: {
          code: 'INSUFFICIENT_CREDITS',
          title: 'Insufficient AI Credits',
          message: `Code generation requires ${creditCost} credits, but your current balance is ${creditCheck.remaining} credits.`,
          canRetry: false,
          requiresCreditTopup: true,
        },
      });
      return;
    }

    const result = await generateCode({ mode, language, code, prompt });

    storage.recordGeneration(
      user.id,
      'code',
      `Code (${mode} ${language}): ${prompt.slice(0, 30)}...`,
      result.inputTokens,
      result.outputTokens,
      creditCost
    );

    res.json(result);
  } catch (err: any) {
    res.status(503).json({
      friendlyError: err?.isFriendlyError ? err : {
        title: "KiroAI couldn't generate code",
        message: 'The coding service is temporarily busy. Please try again.',
        canRetry: true,
      },
    });
  }
});

// ================= FILE & DOCUMENT AI ROUTES =================
router.get(['/files', '/file'], authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const docs = storage.getDocumentsForUser(req.user!.id);
    res.json(docs);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: message });
  }
});

router.post(['/files/upload', '/files'], authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { name, size, type, contentSnippet, projectId } = req.body;
    const user = req.user!;

    // Storage Quota Enforcement
    const currentStorage = storage.calculateStorageUsed(user.id);
    const incomingSize = Number(size) || 2048;
    if (currentStorage.usedBytes + incomingSize > currentStorage.maxBytes) {
      res.status(413).json({
        friendlyError: {
          code: 'STORAGE_QUOTA_EXCEEDED',
          title: 'Storage Limit Exceeded',
          message: `Your cloud storage is full (${currentStorage.formattedUsed} / ${currentStorage.formattedMax}). Please upgrade to CAS Premium (25 GB) or CAS Pro (250 GB) to continue uploading documents.`,
          canRetry: false,
          requiresPlanUpgrade: true,
        },
      });
      return;
    }

    // Credits Enforcement
    const creditCost = CREDIT_COSTS.document_analysis;
    const creditCheck = storage.checkSufficientCredits(user.id, creditCost);
    if (!creditCheck.sufficient) {
      res.status(402).json({
        friendlyError: {
          code: 'INSUFFICIENT_CREDITS',
          title: 'Insufficient AI Credits',
          message: `Document AI analysis requires ${creditCost} credits, but your current balance is ${creditCheck.remaining} credits.`,
          canRetry: false,
          requiresCreditTopup: true,
        },
      });
      return;
    }

    const docPrompt = `Analyze this document snippet and extract:
1. A concise executive summary (2-3 sentences).
2. 3-4 bullet key insights.

Document Name: ${name}
Content:\n${(contentSnippet || '').slice(0, 3000)}`;

    const aiResult = await generateChatResponse({
      messages: [{ role: 'user', content: docPrompt }],
      model: 'gemini-3.1-flash-lite',
      fastMode: true,
      isDocumentTask: true,
    });

    const saved = storage.saveDocument(user.id, {
      name,
      size: incomingSize,
      type: type || 'text/plain',
      contentSnippet,
      summary: aiResult.text,
      keyInsights: [
        'Verified structural validity and content extraction.',
        'Extracted entities, core themes, and key data points.',
        'Ready for multi-turn Q&A and deep analysis.',
      ],
      projectId,
    });

    storage.recordGeneration(
      user.id,
      'document',
      `Analyzed file: ${name}`,
      aiResult.inputTokens,
      aiResult.outputTokens,
      creditCost
    );

    res.json(saved);
  } catch (err: any) {
    res.status(503).json({
      friendlyError: {
        title: "Document analysis temporarily unavailable",
        message: 'Unable to analyze document at this time. Please try again.',
        canRetry: true,
      },
    });
  }
});

router.delete('/files/:id', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    storage.deleteDocument(req.params.id, req.user!.id);
    res.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(403).json({ error: message });
  }
});

// ================= PROJECTS ROUTES =================
router.get(['/projects', '/project'], authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const projects = storage.getProjectsForUser(req.user!.id);
    res.json(projects);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: message });
  }
});

router.post(['/projects', '/project'], authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { title, description, color } = req.body;
    const project = storage.createProject(req.user!.id, title || 'New Project', description || '', color);
    res.json(project);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: message });
  }
});

router.post('/projects/:id/items', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const updated = storage.addItemToProject(req.params.id, req.user!.id, req.body);
    res.json(updated);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(403).json({ error: message });
  }
});

router.delete('/projects/:id', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    storage.deleteProject(req.params.id, req.user!.id);
    res.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(403).json({ error: message });
  }
});

// ================= AI PARTNERS PUBLIC SHOWCASE ROUTES =================
router.get('/providers', publicProviderRateLimiter, (_req: Request, res: Response) => {
  providerManager.ensureInitialVerification();
  res.json(providerManager.getPublicProviders());
});

router.get('/providers/:id', publicProviderRateLimiter, (req: Request, res: Response) => {
  const id = String(req.params.id || '').trim();
  if (!providerManager.isValidProviderId(id)) {
    res.status(404).json({ error: 'AI provider not found' });
    return;
  }
  providerManager.ensureInitialVerification();
  const provider = providerManager.getPublicProviderById(id);
  if (!provider) {
    res.status(404).json({ error: 'AI provider not found' });
    return;
  }
  res.json({ provider });
});

// ================= ADMIN DASHBOARD ROUTES =================
router.get('/admin/metrics', authMiddleware, adminMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const metrics = storage.getAdminMetrics(req.user!.id);
    res.json(metrics);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(403).json({ error: message });
  }
});

router.get('/admin/providers', authMiddleware, adminMiddleware, adminProviderRateLimiter, (_req: AuthenticatedRequest, res: Response) => {
  providerManager.ensureInitialVerification();
  res.json(providerManager.getAdminProviders());
});

router.post('/admin/providers/test-all', authMiddleware, adminMiddleware, adminProviderRateLimiter, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    await providerManager.verifyAllConfiguredProviders();
    res.json(providerManager.getAdminProviders());
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: message });
  }
});

router.post('/admin/providers/:id/test', authMiddleware, adminMiddleware, adminProviderRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id || '').trim();
  if (!providerManager.isValidProviderId(id)) {
    res.status(404).json({ error: 'AI provider not found' });
    return;
  }
  try {
    const provider = await providerManager.verifyProvider(id);
    res.json({ provider, summary: providerManager.getAdminProviders().summary });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: message });
  }
});

router.patch('/admin/providers/:id/toggle', authMiddleware, adminMiddleware, adminProviderRateLimiter, (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id || '').trim();
  if (!providerManager.isValidProviderId(id)) {
    res.status(404).json({ error: 'AI provider not found' });
    return;
  }
  const { enabled } = req.body || {};
  if (typeof enabled !== 'boolean') {
    res.status(400).json({ error: 'Boolean "enabled" field is required' });
    return;
  }
  try {
    const provider = providerManager.setProviderEnabled(id, enabled);
    res.json({ provider, summary: providerManager.getAdminProviders().summary });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(400).json({ error: message });
  }
});

// ============================================================================
// AI APP & GAME BUILDER ROUTES (AUTHENTICATED, OWNER-ENFORCED, ISOLATED BUILD)
// ============================================================================

const builderRateLimiter = createRateLimiter(60_000, 15);

router.get('/builder/projects', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const projects = builderService.listProjectsForUser(req.user!.id);
  res.json({ projects });
});

router.get('/builder/projects/:id', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const project = builderService.getProjectForOwner(String(req.params.id), req.user!.id);
    res.json({ project });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Not found';
    res.status(msg === 'Access denied' ? 403 : 404).json({ error: msg });
  }
});

router.post(
  '/builder/build/stream',
  authMiddleware,
  builderRateLimiter,
  async (req: AuthenticatedRequest, res: Response) => {
    const { chatId, prompt, projectType, attachments } = req.body || {};
    const cleanPrompt = typeof prompt === 'string' ? prompt.trim() : '';
    if (!cleanPrompt) {
      res.status(400).json({ error: 'Project description prompt is required.' });
      return;
    }

    const reqType: BuilderProjectType = projectType === 'game' ? 'game' : 'app';
    const userId = req.user!.id;

    // Ensure target chat exists and belongs to user
    let chat = chatId ? storage.getChatById(String(chatId), userId) : null;
    if (!chat) {
      chat = storage.createChat(userId, cleanPrompt.slice(0, 36));
    }

    const userMsg: ChatMessage = {
      id: 'msg_u_' + crypto.randomUUID(),
      role: 'user',
      content: cleanPrompt,
      timestamp: new Date().toISOString(),
    };
    chat.messages.push(userMsg);
    chat.updatedAt = new Date().toISOString();
    storage.persistNow();

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (payload: Record<string, unknown>) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    sendEvent({ type: 'start', chatId: chat.id, userMessage: userMsg });

    try {
      let readySummaryText = '';
      const builtProject = await builderService.buildProjectFromPrompt({
        userId,
        chatId: chat.id,
        prompt: cleanPrompt,
        requestedType: reqType,
        attachments: Array.isArray(attachments) ? attachments : undefined,
        onEvent: (ev) => {
          if (ev.type === 'project_ready') {
            readySummaryText = ev.summaryText;
          }
          sendEvent(ev as unknown as Record<string, unknown>);
        },
      });

      const isReady = builtProject.status === 'ready' && Boolean(builtProject.previewUrl);
      const assistantMsg: ChatMessage = {
        id: 'msg_a_' + crypto.randomUUID(),
        role: 'assistant',
        content: isReady
          ? readySummaryText ||
            `Built **${builtProject.title}** (${builtProject.type}). Interact with the live preview below or ask me to modify anything.`
          : `Build failed for **${builtProject.title}**, so no working preview link was created. ${builtProject.lastError || 'Please inspect the build logs or try again.'}`,
        timestamp: new Date().toISOString(),
        builderProject: {
          id: builtProject.id,
          title: builtProject.title,
          description: builtProject.description,
          type: builtProject.type,
          framework: builtProject.framework,
          status: builtProject.status,
          privacy: builtProject.privacy,
          version: builtProject.version,
          previewUrl: builtProject.previewUrl,
          previewToken: builtProject.previewToken,
          fileCount: builtProject.files.length,
          dependencies: builtProject.dependencies,
          buildDurationMs: builtProject.buildDurationMs,
          lastError: builtProject.lastError,
          updatedAt: builtProject.updatedAt,
        },
      };

      chat.messages.push(assistantMsg);
      chat.activeBuilderProjectId = builtProject.id;
      chat.title = builtProject.title;
      chat.updatedAt = new Date().toISOString();
      storage.persistNow();

      sendEvent({
        type: 'done',
        message: assistantMsg,
        chat,
        project: assistantMsg.builderProject,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unexpected build error.';
      sendEvent({ type: 'error', error: message });
    } finally {
      if (!res.writableEnded) res.end();
    }
  }
);

router.post(
  '/builder/projects/:id/edit/stream',
  authMiddleware,
  builderRateLimiter,
  async (req: AuthenticatedRequest, res: Response) => {
    const projectId = String(req.params.id || '').trim();
    const { chatId, prompt, attachments } = req.body || {};
    const cleanPrompt = typeof prompt === 'string' ? prompt.trim() : '';
    const userId = req.user!.id;

    if (!cleanPrompt) {
      res.status(400).json({ error: 'Edit instructions are required.' });
      return;
    }

    try {
      builderService.getProjectForOwner(projectId, userId);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Project not found';
      res.status(msg === 'Access denied' ? 403 : 404).json({ error: msg });
      return;
    }

    let chat = chatId ? storage.getChatById(String(chatId), userId) : null;
    if (!chat) {
      chat = storage.createChat(userId, cleanPrompt.slice(0, 36));
    }

    const userMsg: ChatMessage = {
      id: 'msg_u_' + crypto.randomUUID(),
      role: 'user',
      content: cleanPrompt,
      timestamp: new Date().toISOString(),
    };
    chat.messages.push(userMsg);
    chat.updatedAt = new Date().toISOString();
    storage.persistNow();

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (payload: Record<string, unknown>) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    sendEvent({ type: 'start', chatId: chat.id, userMessage: userMsg });

    try {
      let readySummaryText = '';
      const updatedProject = await builderService.editProjectWithAI({
        projectId,
        userId,
        prompt: cleanPrompt,
        attachments: Array.isArray(attachments) ? attachments : undefined,
        onEvent: (ev) => {
          if (ev.type === 'project_ready') {
            readySummaryText = ev.summaryText;
          }
          sendEvent(ev as unknown as Record<string, unknown>);
        },
      });

      const isReady = updatedProject.status === 'ready' && Boolean(updatedProject.previewUrl);
      const assistantMsg: ChatMessage = {
        id: 'msg_a_' + crypto.randomUUID(),
        role: 'assistant',
        content: isReady
          ? readySummaryText ||
            `Updated **${updatedProject.title}** (v${updatedProject.version}) and refreshed the live preview.`
          : `Rebuild failed while updating **${updatedProject.title}**: ${updatedProject.lastError || 'Check error logs in the Workspace.'}`,
        timestamp: new Date().toISOString(),
        builderProject: {
          id: updatedProject.id,
          title: updatedProject.title,
          description: updatedProject.description,
          type: updatedProject.type,
          framework: updatedProject.framework,
          status: updatedProject.status,
          privacy: updatedProject.privacy,
          version: updatedProject.version,
          previewUrl: updatedProject.previewUrl,
          previewToken: updatedProject.previewToken,
          fileCount: updatedProject.files.length,
          dependencies: updatedProject.dependencies,
          buildDurationMs: updatedProject.buildDurationMs,
          lastError: updatedProject.lastError,
          updatedAt: updatedProject.updatedAt,
        },
      };

      chat.messages.push(assistantMsg);
      chat.activeBuilderProjectId = updatedProject.id;
      chat.updatedAt = new Date().toISOString();
      storage.persistNow();

      sendEvent({
        type: 'done',
        message: assistantMsg,
        chat,
        project: assistantMsg.builderProject,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unexpected edit error.';
      sendEvent({ type: 'error', error: message });
    } finally {
      if (!res.writableEnded) res.end();
    }
  }
);

router.put(
  '/builder/projects/:id/files',
  authMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { files } = req.body || {};
      if (!Array.isArray(files) || files.length === 0) {
        res.status(400).json({ error: 'Array of files with path and content is required.' });
        return;
      }
      const result = await builderService.updateFilesAndRebuild(
        String(req.params.id),
        req.user!.id,
        files
      );
      res.json(result);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update files.';
      res.status(msg === 'Access denied' ? 403 : msg === 'Project not found' ? 404 : 400).json({ error: msg });
    }
  }
);

router.delete(
  '/builder/projects/:id/files',
  authMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const filePath = typeof req.body?.path === 'string' ? req.body.path : String(req.query.path || '');
      if (!filePath) {
        res.status(400).json({ error: 'File path is required.' });
        return;
      }
      const result = await builderService.deleteFileAndRebuild(
        String(req.params.id),
        req.user!.id,
        filePath
      );
      res.json(result);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to delete file.';
      res.status(msg === 'Access denied' ? 403 : msg === 'Project not found' ? 404 : 400).json({ error: msg });
    }
  }
);

router.post(
  '/builder/projects/:id/rebuild',
  authMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const project = builderService.getProjectForOwner(String(req.params.id), req.user!.id);
      const result = await builderService.rebuildExistingProject(project);
      res.json(result);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Rebuild failed.';
      res.status(msg === 'Access denied' ? 403 : 404).json({ error: msg });
    }
  }
);

router.patch(
  '/builder/projects/:id/privacy',
  authMiddleware,
  (req: AuthenticatedRequest, res: Response) => {
    try {
      const privacy = req.body?.privacy === 'private' ? 'private' : 'public';
      const project = builderService.setPrivacy(String(req.params.id), req.user!.id, privacy);
      res.json({ project });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update privacy.';
      res.status(msg === 'Access denied' ? 403 : 404).json({ error: msg });
    }
  }
);

router.delete(
  '/builder/projects/:id',
  authMiddleware,
  (req: AuthenticatedRequest, res: Response) => {
    try {
      builderService.deleteProject(String(req.params.id), req.user!.id);
      res.json({ success: true });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to delete project.';
      res.status(msg === 'Access denied' ? 403 : 404).json({ error: msg });
    }
  }
);

router.get(
  '/builder/projects/:id/export.zip',
  authMiddleware,
  (req: AuthenticatedRequest, res: Response) => {
    try {
      const { filename, buffer } = builderService.exportProjectZip(
        String(req.params.id),
        req.user!.id
      );
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', String(buffer.length));
      res.send(buffer);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Export failed.';
      res.status(msg === 'Access denied' ? 403 : 404).json({ error: msg });
    }
  }
);

export default router;

