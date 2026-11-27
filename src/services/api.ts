import type {
  User,
  UserSettings,
  UserUsageStats,
  ChatSession,
  ChatMessage,
  GeneratedImage,
  GeneratedVideo,
  GeneratedMusic,
  Project,
  UserDocument,
  AdminMetrics,
  SubscriptionPlan,
  CreditPack,
  SubscriptionTierId,
  UserSubscription,
  UserStorageQuota,
  TransactionRecord,
  ProviderId,
  PartnerProviderPublic,
  PartnerProviderAdmin,
  PublicProvidersResponse,
  AdminProvidersResponse,
  ProvidersSummary,
  BuilderProject,
  BuilderProjectSummary,
  BuilderProjectType,
  BuilderStageId,
  BuilderStageState,
  BuilderLogEntry,
} from '../types/index.js';

export interface BuilderStreamCallbacks {
  onStart?: (data: { chatId: string; userMessage: ChatMessage }) => void;
  onStage?: (data: { stage: BuilderStageId; status: BuilderStageState; detail?: string }) => void;
  onLog?: (entry: BuilderLogEntry) => void;
  onProjectReady?: (data: { project: BuilderProjectSummary; summaryText: string }) => void;
  onProjectFailed?: (data: { project: BuilderProjectSummary; error: string }) => void;
  onDone?: (data: { message: ChatMessage; chat: ChatSession; project: BuilderProjectSummary }) => void;
  onError?: (error: string) => void;
}

class ApiService {
  private token: string | null = null;

  constructor() {
    this.token = typeof window !== 'undefined' ? localStorage.getItem('cas_auth_token') : null;
  }

  public setToken(token: string | null) {
    this.token = token;
    if (token) {
      localStorage.setItem('cas_auth_token', token);
    } else {
      localStorage.removeItem('cas_auth_token');
    }
  }

  public getToken(): string | null {
    return this.token;
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    let response: Response;
    try {
      response = await fetch(endpoint, {
        ...options,
        headers,
      });
    } catch (netErr) {
      if (!endpoint.includes('/auth/guest')) {
        try {
          const guestRes = await fetch('/api/auth/guest', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
          });
          const guestData = await guestRes.json();
          if (guestData.sessionToken) {
            this.setToken(guestData.sessionToken);
            headers['Authorization'] = `Bearer ${guestData.sessionToken}`;
            response = await fetch(endpoint, { ...options, headers });
          } else {
            throw netErr;
          }
        } catch {
          throw netErr;
        }
      } else {
        throw netErr;
      }
    }

    const newSessionToken = response.headers.get('x-new-session-token');
    if (newSessionToken) {
      this.setToken(newSessionToken);
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const friendlyCode = data?.friendlyError?.code;
      const isUpstreamAuthConfigError =
        friendlyCode === 'API_KEY_MISSING' || friendlyCode === 'IMAGE_AUTH_ERROR';
      const isAdminEndpoint = endpoint.includes('/api/admin/');

      if ((response.status === 403 || response.status === 401) && !endpoint.includes('/auth/') && !isUpstreamAuthConfigError && !isAdminEndpoint) {
        try {
          const guestRes = await fetch('/api/auth/guest', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
          });
          const guestData = await guestRes.json();
          if (guestData.sessionToken) {
            this.setToken(guestData.sessionToken);
            headers['Authorization'] = `Bearer ${guestData.sessionToken}`;
            const retryRes = await fetch(endpoint, { ...options, headers });
            if (retryRes.ok) {
              const retryData = await retryRes.json().catch(() => ({}));
              return retryData as T;
            }
          }
        } catch {}
      }

      const errorMsg = data.error || data.friendlyError?.message || `HTTP ${response.status}: Request failed`;
      const err = new Error(errorMsg);
      (err as any).friendlyError = data.friendlyError;
      throw err;
    }

    return data as T;
  }

  // --- Auth ---
  public async register(email: string, password: string, name?: string) {
    const res = await this.request<{ user: User; sessionToken: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, name }),
    });
    this.setToken(res.sessionToken);
    return res;
  }

  public async login(email: string, password: string) {
    const res = await this.request<{ user: User; sessionToken: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    this.setToken(res.sessionToken);
    return res;
  }

  public async googleLogin(email: string, name: string, avatar?: string) {
    const res = await this.request<{ user: User; sessionToken: string }>('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify({ email, name, avatar }),
    });
    this.setToken(res.sessionToken);
    return res;
  }

  public async guestLogin() {
    const res = await this.request<{ user: User; sessionToken: string }>('/api/auth/guest', {
      method: 'POST',
    });
    this.setToken(res.sessionToken);
    return res;
  }

  public async forgotPassword(email: string) {
    return this.request<{ message: string; success: boolean }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  }

  public async getMe() {
    return this.request<{ user: User }>('/api/auth/me');
  }

  public async updateProfile(data: Partial<Omit<User, 'settings'>> & { settings?: Partial<UserSettings> }) {
    return this.request<{ user: User }>('/api/auth/update-profile', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  public async deleteAccount() {
    const res = await this.request<{ success: boolean; message: string }>('/api/auth/delete-account', {
      method: 'POST',
    });
    this.setToken(null);
    return res;
  }

  public async logout() {
    try {
      await this.request<{ success: boolean }>('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore
    } finally {
      this.setToken(null);
    }
  }

  // --- Personal Usage Dashboard ---
  public async getUsageStats() {
    return this.request<UserUsageStats>('/api/user/usage');
  }

  public async refreshCredits() {
    return this.request<{ success: boolean; stats: UserUsageStats }>('/api/user/refresh-credits', {
      method: 'POST',
    });
  }

  // --- Subscription & Credits System ---
  public async getSubscriptionPlans() {
    return this.request<{ plans: SubscriptionPlan[] }>('/api/subscription/plans');
  }

  public async getCreditPacks() {
    return this.request<{ creditPacks: CreditPack[] }>('/api/subscription/credit-packs');
  }

  public async getSubscriptionStatus() {
    return this.request<{
      subscription: UserSubscription;
      storage: UserStorageQuota;
      stats: UserUsageStats;
      transactions: TransactionRecord[];
    }>('/api/subscription/status');
  }

  public async changeSubscriptionTier(
    tier: SubscriptionTierId,
    billingCycle: 'monthly' | 'yearly' = 'monthly',
    paymentMethod?: string
  ) {
    return this.request<{
      success: boolean;
      message: string;
      subscription: UserSubscription;
      stats: UserUsageStats;
      transaction: TransactionRecord;
    }>('/api/subscription/change-tier', {
      method: 'POST',
      body: JSON.stringify({ tier, billingCycle, paymentMethod }),
    });
  }

  public async buyCreditPack(packId: string, paymentMethod?: string) {
    return this.request<{
      success: boolean;
      message: string;
      pack: CreditPack;
      newBalance: number;
      stats: UserUsageStats;
      transaction: TransactionRecord;
    }>('/api/subscription/buy-credits', {
      method: 'POST',
      body: JSON.stringify({ packId, paymentMethod }),
    });
  }

  public async cancelSubscription() {
    return this.request<{ success: boolean; message: string; subscription: UserSubscription }>('/api/subscription/cancel', {
      method: 'POST',
    });
  }

  public async reactivateSubscription() {
    return this.request<{ success: boolean; message: string; subscription: UserSubscription }>('/api/subscription/reactivate', {
      method: 'POST',
    });
  }

  public async getTransactions() {
    return this.request<{ transactions: TransactionRecord[] }>('/api/subscription/transactions');
  }

  // --- Private Chats ---
  public async getChats() {
    return this.request<ChatSession[]>('/api/chats');
  }

  public async getChat(id: string) {
    return this.request<ChatSession>(`/api/chats/${id}`);
  }

  public async createChat(title?: string, projectId?: string) {
    return this.request<ChatSession>('/api/chats', {
      method: 'POST',
      body: JSON.stringify({ title, projectId }),
    });
  }

  public async updateChat(id: string, updates: Partial<Pick<ChatSession, 'title' | 'pinned' | 'archived' | 'projectId'>>) {
    return this.request<ChatSession>(`/api/chats/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  }

  public async deleteChat(id: string) {
    return this.request<{ success: boolean }>(`/api/chats/${id}`, {
      method: 'DELETE',
    });
  }

  public async deleteAllChats() {
    return this.request<{ success: boolean; message: string }>('/api/chats', {
      method: 'DELETE',
    });
  }

  public async sendMessage(
    chatId: string,
    params: {
      content: string;
      attachments?: { name: string; type: string; url?: string; size?: number }[];
      isResearch?: boolean;
      model?: string;
      fastMode?: boolean;
      isDeepThink?: boolean;
    }
  ) {
    return this.request<{ message: ChatMessage; chat: ChatSession }>(`/api/chats/${chatId}/messages`, {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  public async sendMessageStream(
    chatId: string,
    params: {
      content: string;
      attachments?: { name: string; type: string; url?: string; size?: number }[];
      isResearch?: boolean;
      model?: string;
      fastMode?: boolean;
      isDeepThink?: boolean;
    },
    callbacks: {
      onStart?: (data: { userMessage?: ChatMessage }) => void;
      onFirstToken?: () => void;
      onChunk: (text: string) => void;
      onDone: (data: { message: ChatMessage; chat: ChatSession; wasStreamed?: boolean }) => void;
      onError: (err: any) => void;
    },
    signal?: AbortSignal
  ): Promise<void> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'text/event-stream',
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    let response: Response;
    try {
      response = await fetch(`/api/chats/${chatId}/stream`, {
        method: 'POST',
        headers,
        body: JSON.stringify(params),
        signal,
      });
    } catch (netErr) {
      if (signal?.aborted) throw netErr;
      try {
        const res = await this.sendMessage(chatId, params);
        if (res.message?.content) {
          callbacks.onChunk(res.message.content);
        }
        callbacks.onDone({ ...res, wasStreamed: false });
        return;
      } catch {
        throw netErr;
      }
    }

    const newSessionToken = response.headers.get('x-new-session-token');
    if (newSessionToken) {
      this.setToken(newSessionToken);
    }

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        try {
          const guestRes = await fetch('/api/auth/guest', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
          });
          const guestData = await guestRes.json();
          if (guestData.sessionToken) {
            this.setToken(guestData.sessionToken);
            headers['Authorization'] = `Bearer ${guestData.sessionToken}`;
            const retryRes = await fetch(`/api/chats/${chatId}/stream`, {
              method: 'POST',
              headers,
              body: JSON.stringify(params),
              signal,
            });
            if (retryRes.ok) {
              response = retryRes;
            }
          }
        } catch {}
      }

      if (!response.ok) {
        try {
          const fallbackRes = await this.sendMessage(chatId, params);
          if (fallbackRes.message?.content) {
            callbacks.onChunk(fallbackRes.message.content);
          }
          callbacks.onDone({ ...fallbackRes, wasStreamed: false });
          return;
        } catch {
          const data = await response.json().catch(() => ({}));
          const errorMsg = data.error || data.friendlyError?.message || `HTTP ${response.status}: Request failed`;
          const err = new Error(errorMsg);
          (err as any).friendlyError = data.friendlyError;
          throw err;
        }
      }
    }

    if (!response.body) {
      throw new Error('ReadableStream not supported by browser');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let firstTokenNotified = false;
    let receivedChunk = false;
    let doneReceived = false;
    let streamError: any = null;
    let stalledBeforeFirstToken = false;

    const processLine = (rawLine: string) => {
      const trimmed = rawLine.trim();
      if (!trimmed.startsWith('data:')) return;
      const payload = trimmed.slice(5).trim();
      if (!payload) return;

      try {
        const event = JSON.parse(payload);
        if (event.type === 'start') {
          callbacks.onStart?.(event);
        } else if (event.type === 'chunk' && event.text) {
          receivedChunk = true;
          if (!firstTokenNotified) {
            firstTokenNotified = true;
            callbacks.onFirstToken?.();
          }
          callbacks.onChunk(event.text);
        } else if (event.type === 'done') {
          doneReceived = true;
          callbacks.onDone({ message: event.message, chat: event.chat, wasStreamed: true });
        } else if (event.type === 'error') {
          streamError = event.friendlyError || new Error(event.error || 'Stream error');
        }
      } catch (parseErr) {
        console.warn('Failed to parse SSE payload:', parseErr);
      }
    };

    // Guard against silent proxy/network stalls before first token arrives
    const stallTimeoutMs = params.isDeepThink || params.isResearch ? 12000 : 7500;
    const stallTimer = setTimeout(() => {
      if (!receivedChunk && !doneReceived && !streamError && !signal?.aborted) {
        stalledBeforeFirstToken = true;
        reader.cancel().catch(() => {});
      }
    }, stallTimeoutMs);

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || '';

        for (const line of lines) {
          processLine(line);
        }
        if (receivedChunk || doneReceived) {
          clearTimeout(stallTimer);
        }
      }

      // Flush any trailing decoded bytes or final SSE line lacking a trailing newline
      const tail = buffer + decoder.decode();
      if (tail.trim()) {
        for (const line of tail.split(/\r?\n/)) {
          processLine(line);
        }
      }
    } finally {
      clearTimeout(stallTimer);
      reader.releaseLock();
    }

    if ((streamError || stalledBeforeFirstToken || (!receivedChunk && !doneReceived)) && !doneReceived) {
      if (!receivedChunk && !signal?.aborted) {
        try {
          const fallbackRes = await this.sendMessage(chatId, params);
          if (fallbackRes.message?.content) {
            callbacks.onFirstToken?.();
            callbacks.onChunk(fallbackRes.message.content);
          }
          callbacks.onDone({ ...fallbackRes, wasStreamed: false });
          return;
        } catch (fallbackErr: any) {
          const finalErr = fallbackErr?.friendlyError || streamError;
          callbacks.onError(finalErr);
          const thrown = new Error(finalErr?.message || 'Unable to reach Gemi AI right now.');
          (thrown as any).friendlyError = finalErr;
          throw thrown;
        }
      } else if (!receivedChunk && streamError) {
        callbacks.onError(streamError);
        const thrown = new Error(streamError?.message || 'Unable to reach Gemi AI right now.');
        (thrown as any).friendlyError = streamError;
        throw thrown;
      }
    }
  }

  public async generateChatImage(
    chatId: string,
    params: {
      prompt: string;
      mode?: 'generate' | 'edit';
      referenceImages?: { name: string; mimeType: string; data: string }[];
      enableWebSearch?: boolean;
      aspectRatio?: string;
    },
    signal?: AbortSignal
  ) {
    return this.request<{
      message: ChatMessage;
      chat: ChatSession;
      image: GeneratedImage;
      durationMs: number;
    }>(`/api/chats/${chatId}/image`, {
      method: 'POST',
      body: JSON.stringify(params),
      signal,
    });
  }

  public async generateChatQuiz(
    chatId: string,
    params: {
      prompt: string;
      subject?: string;
      questionCount?: number;
      difficulty?: 'easy' | 'medium' | 'hard';
    },
    signal?: AbortSignal
  ) {
    return this.request<{
      message: ChatMessage;
      chat: ChatSession;
      durationMs: number;
    }>(`/api/chats/${chatId}/quiz`, {
      method: 'POST',
      body: JSON.stringify(params),
      signal,
    });
  }

  public async saveChatQuizProgress(
    chatId: string,
    messageId: string,
    progress: {
      userAnswers: Record<string, number>;
      completed: boolean;
      score: number;
    }
  ) {
    return this.request<{ chat: ChatSession }>(`/api/chats/${chatId}/messages/${messageId}/quiz`, {
      method: 'PATCH',
      body: JSON.stringify(progress),
    });
  }

  // --- Voice ---
  public async sendVoiceInteraction(
    transcript: string,
    voiceName?: string,
    options?: { skipTts?: boolean }
  ) {
    return this.request<{ text: string; audioBase64?: string }>('/api/voice/interact', {
      method: 'POST',
      body: JSON.stringify({
        transcript,
        voiceName,
        skipTts: Boolean(options?.skipTts),
      }),
    });
  }

  // --- Images ---
  public async getImages() {
    return this.request<GeneratedImage[]>('/api/images');
  }

  public async generateImage(params: {
    prompt: string;
    aspectRatio?: string;
    style?: string;
    size?: string;
    projectId?: string;
  }) {
    return this.request<GeneratedImage>('/api/images/generate', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  public async deleteImage(id: string) {
    return this.request<{ success: boolean }>(`/api/images/${id}`, {
      method: 'DELETE',
    });
  }

  // --- Videos ---
  public async getVideos() {
    return this.request<GeneratedVideo[]>('/api/videos');
  }

  public async generateVideo(params: {
    prompt: string;
    duration?: number;
    aspectRatio?: string;
    quality?: string;
    projectId?: string;
  }) {
    return this.request<GeneratedVideo>('/api/videos/generate', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  // --- Writing ---
  public async generateWriting(params: {
    tool: string;
    prompt: string;
    tone?: string;
    language?: string;
    length?: string;
  }) {
    return this.request<{ text: string; inputTokens: number; outputTokens: number }>('/api/writing/generate', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  // --- Coding ---
  public async generateCode(params: {
    mode: 'generate' | 'debug' | 'explain';
    language: string;
    code?: string;
    prompt: string;
  }) {
    return this.request<{ text: string; inputTokens: number; outputTokens: number }>('/api/coding/generate', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  // --- Files & Documents ---
  public async getFiles() {
    return this.request<UserDocument[]>('/api/files');
  }

  public async uploadFile(params: {
    name: string;
    size?: number;
    type?: string;
    contentSnippet?: string;
    projectId?: string;
  }) {
    return this.request<UserDocument>('/api/files/upload', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  public async deleteFile(id: string) {
    return this.request<{ success: boolean }>(`/api/files/${id}`, {
      method: 'DELETE',
    });
  }

  // --- Projects ---
  public async getProjects() {
    return this.request<Project[]>('/api/projects');
  }

  public async createProject(title: string, description: string, color?: string) {
    return this.request<Project>('/api/projects', {
      method: 'POST',
      body: JSON.stringify({ title, description, color }),
    });
  }

  public async addItemToProject(
    projectId: string,
    item: { type: 'chat' | 'image' | 'video' | 'document' | 'code'; refId: string; title: string; preview?: string }
  ) {
    return this.request<Project>(`/api/projects/${projectId}/items`, {
      method: 'POST',
      body: JSON.stringify(item),
    });
  }

  public async deleteProject(id: string) {
    return this.request<{ success: boolean }>(`/api/projects/${id}`, {
      method: 'DELETE',
    });
  }

  // --- Music Generation ---
  public async getMusicTracks() {
    return this.request<{ tracks: GeneratedMusic[] }>('/api/music');
  }

  public async generateMusic(data: { prompt: string; genre?: string; mood?: string; duration?: number }) {
    return this.request<GeneratedMusic>('/api/music/generate', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  public async deleteMusicTrack(id: string) {
    return this.request<{ success: boolean }>(`/api/music/${id}`, {
      method: 'DELETE',
    });
  }

  // --- AI Partners Showcase (Public) ---
  public async getProviders() {
    return this.request<PublicProvidersResponse>('/api/providers');
  }

  public async getProviderDetail(id: ProviderId) {
    return this.request<{ provider: PartnerProviderPublic }>(`/api/providers/${encodeURIComponent(id)}`);
  }

  // --- Admin ---
  public async getAdminMetrics() {
    return this.request<AdminMetrics>('/api/admin/metrics');
  }

  public async getAdminProviders() {
    return this.request<AdminProvidersResponse>('/api/admin/providers');
  }

  public async testAdminProvider(id: ProviderId) {
    return this.request<{ provider: PartnerProviderAdmin; summary: ProvidersSummary }>(
      `/api/admin/providers/${encodeURIComponent(id)}/test`,
      { method: 'POST' }
    );
  }

  public async testAllAdminProviders() {
    return this.request<AdminProvidersResponse>('/api/admin/providers/test-all', {
      method: 'POST',
    });
  }

  public async toggleAdminProvider(id: ProviderId, enabled: boolean) {
    return this.request<{ provider: PartnerProviderAdmin; summary: ProvidersSummary }>(
      `/api/admin/providers/${encodeURIComponent(id)}/toggle`,
      {
        method: 'PATCH',
        body: JSON.stringify({ enabled }),
      }
    );
  }

  // --- App Download & Info ---
  public async getAppInfo() {
    return this.request<{
      name: string;
      version: string;
      versionCode: number;
      developer: string;
      packageId: string;
      sizeFormatted: string;
      sizeBytes: number;
      minAndroid: string;
      targetSdk: string;
      apkDownloadUrl: string;
      directFileUrl: string;
      lastUpdated: string;
      features: string[];
    }>('/api/app-info');
  }

  // --- AI App & Game Builder ---
  public async listBuilderProjects() {
    return this.request<{ projects: BuilderProjectSummary[] }>('/api/builder/projects');
  }

  public async getBuilderProject(id: string) {
    return this.request<{ project: BuilderProject }>(`/api/builder/projects/${encodeURIComponent(id)}`);
  }

  private async consumeBuilderSSE(
    url: string,
    body: Record<string, unknown>,
    callbacks: BuilderStreamCallbacks,
    signal?: AbortSignal
  ): Promise<void> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal,
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
      throw new Error(errJson.error || `Build request failed (${res.status})`);
    }

    if (!res.body) {
      throw new Error('Streaming response body unavailable.');
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const chunks = buffer.split('\n\n');
      buffer = chunks.pop() || '';

      for (const rawChunk of chunks) {
        const lines = rawChunk.split('\n');
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const jsonStr = line.slice(6).trim();
          if (!jsonStr) continue;
          try {
            const payload = JSON.parse(jsonStr);
            switch (payload.type) {
              case 'start':
                callbacks.onStart?.(payload);
                break;
              case 'stage':
                callbacks.onStage?.(payload);
                break;
              case 'log':
                callbacks.onLog?.(payload.entry);
                break;
              case 'project_ready':
                callbacks.onProjectReady?.(payload);
                break;
              case 'project_failed':
                callbacks.onProjectFailed?.(payload);
                break;
              case 'done':
                callbacks.onDone?.(payload);
                break;
              case 'error':
                callbacks.onError?.(payload.error || 'Build error');
                break;
            }
          } catch {
            // Ignore malformed chunk
          }
        }
      }
    }
  }

  public async buildProjectStream(
    params: {
      chatId?: string | null;
      prompt: string;
      projectType: BuilderProjectType;
      attachments?: { name: string; mimeType: string; data: string }[];
    },
    callbacks: BuilderStreamCallbacks,
    signal?: AbortSignal
  ) {
    return this.consumeBuilderSSE('/api/builder/build/stream', params, callbacks, signal);
  }

  public async editBuilderProjectStream(
    projectId: string,
    params: {
      chatId?: string | null;
      prompt: string;
      attachments?: { name: string; mimeType: string; data: string }[];
    },
    callbacks: BuilderStreamCallbacks,
    signal?: AbortSignal
  ) {
    return this.consumeBuilderSSE(
      `/api/builder/projects/${encodeURIComponent(projectId)}/edit/stream`,
      params,
      callbacks,
      signal
    );
  }

  public async updateBuilderFiles(
    projectId: string,
    files: { path: string; content: string }[]
  ) {
    return this.request<{ project: BuilderProject; buildOk: boolean; errors: string[] }>(
      `/api/builder/projects/${encodeURIComponent(projectId)}/files`,
      {
        method: 'PUT',
        body: JSON.stringify({ files }),
      }
    );
  }

  public async deleteBuilderFile(projectId: string, filePath: string) {
    return this.request<{ project: BuilderProject; buildOk: boolean; errors: string[] }>(
      `/api/builder/projects/${encodeURIComponent(projectId)}/files`,
      {
        method: 'DELETE',
        body: JSON.stringify({ path: filePath }),
      }
    );
  }

  public async rebuildBuilderProject(projectId: string) {
    return this.request<{ project: BuilderProject; buildOk: boolean; errors: string[] }>(
      `/api/builder/projects/${encodeURIComponent(projectId)}/rebuild`,
      { method: 'POST' }
    );
  }

  public async setBuilderProjectPrivacy(projectId: string, privacy: 'public' | 'private') {
    return this.request<{ project: BuilderProject }>(
      `/api/builder/projects/${encodeURIComponent(projectId)}/privacy`,
      {
        method: 'PATCH',
        body: JSON.stringify({ privacy }),
      }
    );
  }

  public async deleteBuilderProject(projectId: string) {
    return this.request<{ success: boolean }>(
      `/api/builder/projects/${encodeURIComponent(projectId)}`,
      { method: 'DELETE' }
    );
  }

  public async downloadBuilderZip(projectId: string, fallbackName = 'project.zip') {
    const headers: Record<string, string> = {};
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }
    const res = await fetch(`/api/builder/projects/${encodeURIComponent(projectId)}/export.zip`, {
      headers,
    });
    if (!res.ok) {
      throw new Error('Failed to download project ZIP archive.');
    }
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fallbackName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  }

}

export const api = new ApiService();
