import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import {
  Plus,
  Send,
  Mic,
  MicOff,
  Image as ImageIcon,
  FileText,
  Volume2,
  VolumeX,
  Copy,
  Check,
  Search,
  Play,
  X,
  Pencil,
  CheckCircle2,
  Download,
  Moon,
  Sun,
  Globe,
  BrainCircuit,
  Radio,
  Trash2,
  Edit2,
  ArrowUp,
  User as UserIcon,
  Layers,
  Shield,
  SlidersHorizontal,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../services/api.js';
import {
  ChatSession,
  ChatMessage,
  ResponseTiming,
  BuilderLogEntry,
  BuilderProjectSummary,
  BuilderProjectType,
  BuilderStageProgress,
} from '../types/index.js';
import { BlackOrbBot } from './BlackOrbBot.js';
import { LiveResponseTimer, CompletedResponseTimeline } from './ResponseTimeline.js';
import {
  BuilderLiveProgress,
  INITIAL_BUILDER_STAGES,
  updateStageProgress,
} from './BuilderLiveProgress.js';
import { detectImageIntent } from '../utils/imageIntent.js';
import { detectBuilderIntent } from '../utils/builderIntent.js';
import { detectQuizIntent } from '../utils/quizIntent.js';
import {
  DEFAULT_WAKE_WORD,
  loadLocalWakeWordSettings,
  saveLocalWakeWordSettings,
} from '../utils/wakeWord.js';
import { useWakeWordListener } from '../hooks/useWakeWordListener.js';
import {
  hapticTap,
  hapticMedium,
  hapticMessageArrival,
  hapticSuccess,
  hapticError,
} from '../utils/haptics.js';
import { registerGemiWebMcpTools } from '../utils/webmcp.js';

interface UploadedAttachment {
  id: string;
  name: string;
  type: string;
  size: number;
  isImage: boolean;
  dataUrl?: string;
  base64?: string;
}

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);
const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_IMAGE_ATTACHMENTS = 4;

const LiveHtmlPreviewModal = lazy(() =>
  import('./LiveHtmlPreviewModal.js').then((m) => ({ default: m.LiveHtmlPreviewModal }))
);
const VoiceDialogueModal = lazy(() =>
  import('./VoiceDialogueModal.js').then((m) => ({ default: m.VoiceDialogueModal }))
);
const AppDownloadModal = lazy(() =>
  import('./AppDownloadModal.js').then((m) => ({ default: m.AppDownloadModal }))
);
const AIPartnersShowcase = lazy(() =>
  import('./AIPartnersShowcase.js').then((m) => ({ default: m.AIPartnersShowcase }))
);
const AdminPartnersPanel = lazy(() =>
  import('./AdminPartnersPanel.js').then((m) => ({ default: m.AdminPartnersPanel }))
);
const BuilderWorkspaceModal = lazy(() =>
  import('./BuilderWorkspaceModal.js').then((m) => ({ default: m.BuilderWorkspaceModal }))
);
const VoiceSettingsModal = lazy(() =>
  import('./VoiceSettingsModal.js').then((m) => ({ default: m.VoiceSettingsModal }))
);
const BuilderPreviewCard = lazy(() =>
  import('./BuilderPreviewCard.js').then((m) => ({ default: m.BuilderPreviewCard }))
);
const ChatQuizCard = lazy(() =>
  import('./ChatQuizCard.js').then((m) => ({ default: m.ChatQuizCard }))
);

// Iconic Gemi Sparkle Star SVG
export const GemiStarIcon: React.FC<{ className?: string; size?: number }> = ({
  className = 'w-6 h-6',
  size = 24,
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    style={{ width: size, height: size }}
  >
    <path
      d="M12 2C12 7.52285 16.4772 12 22 12C16.4772 12 12 16.4772 12 22C12 16.4772 7.52285 12 2 12C7.52285 12 12 7.52285 12 2Z"
      fill="url(#gemiStarGradient)"
    />
    <defs>
      <linearGradient
        id="gemiStarGradient"
        x1="2"
        y1="2"
        x2="22"
        y2="22"
        gradientUnits="userSpaceOnUse"
      >
        <stop offset="0%" stopColor="#4A88F7" />
        <stop offset="35%" stopColor="#8266E5" />
        <stop offset="70%" stopColor="#C95F95" />
        <stop offset="100%" stopColor="#E56353" />
      </linearGradient>
    </defs>
  </svg>
);

// Google Search G Icon
const GoogleGIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg className={className} viewBox="0 0 24 24">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
    />
  </svg>
);

export const GemiMobileApp: React.FC = () => {
  const { user, setShowAuthModal, updateProfile } = useAuth();

  // Mobile App State
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>('light');

  // Chats & Messages
  const [chats, setChats] = useState<ChatSession[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [currentChat, setCurrentChat] = useState<ChatSession | null>(null);
  const [loadingChats, setLoadingChats] = useState(true);

  // Prompt & Input
  const [inputPrompt, setInputPrompt] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [generationMode, setGenerationMode] = useState<'text' | 'image' | 'builder' | 'quiz'>('text');
  const [generationStartMs, setGenerationStartMs] = useState<number | null>(null);
  const [liveFirstTokenMs, setLiveFirstTokenMs] = useState<number | null>(null);
  const [searchFilter, setSearchFilter] = useState('');

  // AI App & Game Builder live state
  const [builderProjectType, setBuilderProjectType] = useState<BuilderProjectType>('app');
  const [builderIsEditing, setBuilderIsEditing] = useState(false);
  const [builderStages, setBuilderStages] = useState<BuilderStageProgress[]>(INITIAL_BUILDER_STAGES);
  const [builderLogs, setBuilderLogs] = useState<BuilderLogEntry[]>([]);
  const [workspaceProjectId, setWorkspaceProjectId] = useState<string | null>(null);

  // Toggles
  const [enableWebSearch, setEnableWebSearch] = useState(false);
  const [enableDeepThink, setEnableDeepThink] = useState(false);

  // Modals & Tools
  const [voiceOverlayOpen, setVoiceOverlayOpen] = useState(false);
  const [voiceSettingsOpen, setVoiceSettingsOpen] = useState(false);
  const [voiceInitialPrompt, setVoiceInitialPrompt] = useState<string | undefined>(undefined);
  const [htmlPreviewModalOpen, setHtmlPreviewModalOpen] = useState(false);
  const [appDownloadModalOpen, setAppDownloadModalOpen] = useState(false);
  const [partnersShowcaseOpen, setPartnersShowcaseOpen] = useState(false);
  const [adminPartnersOpen, setAdminPartnersOpen] = useState(false);
  const [previewHtmlCode, setPreviewHtmlCode] = useState('');
  const [fileAttachments, setFileAttachments] = useState<UploadedAttachment[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [notificationMsg, setNotificationMsg] = useState<string | null>(null);

  // Customizable Wake Word state (localStorage + synced with user profile settings)
  const initialLocalWake = loadLocalWakeWordSettings();
  const [wakeWord, setWakeWord] = useState<string>(initialLocalWake.wakeWord || DEFAULT_WAKE_WORD);
  const [wakeWordEnabled, setWakeWordEnabled] = useState<boolean>(initialLocalWake.enabled);

  // Rename
  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [editTitleText, setEditTitleText] = useState('');

  const chatContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const speechRecognitionRef = useRef<any>(null);
  const inFlightRef = useRef<boolean>(false);
  const activeAbortRef = useRef<AbortController | null>(null);
  const timingByMessageIdRef = useRef<Map<string, ResponseTiming>>(new Map());
  const pendingStreamTextRef = useRef<string>('');
  const streamRafRef = useRef<number | null>(null);

  // Auto theme synchronization
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  // Sync wake word preferences when authenticated user profile loads
  useEffect(() => {
    if (!user?.settings) return;
    const serverWake = user.settings.wakeWord;
    const serverEnabled = user.settings.wakeWordEnabled;
    if (typeof serverWake === 'string' && serverWake.trim().length >= 2) {
      setWakeWord(serverWake.trim());
    }
    if (typeof serverEnabled === 'boolean') {
      setWakeWordEnabled(serverEnabled);
    }
    if (typeof serverWake === 'string' || typeof serverEnabled === 'boolean') {
      saveLocalWakeWordSettings({
        wakeWord: typeof serverWake === 'string' && serverWake.trim() ? serverWake.trim() : wakeWord,
        enabled: typeof serverEnabled === 'boolean' ? serverEnabled : wakeWordEnabled,
      });
    }
  }, [user?.id, user?.settings?.wakeWord, user?.settings?.wakeWordEnabled]);

  const handleSaveWakeWordSettings = async (next: { wakeWord: string; enabled: boolean }) => {
    setWakeWord(next.wakeWord);
    setWakeWordEnabled(next.enabled);
    saveLocalWakeWordSettings(next);

    if (user?.settings) {
      try {
        await updateProfile({
          settings: {
            ...user.settings,
            wakeWord: next.wakeWord,
            wakeWordEnabled: next.enabled,
          },
        });
      } catch (err) {
        console.warn('Could not sync wake word to server profile, saved locally:', err);
      }
    }

    setNotificationMsg(
      next.enabled
        ? `Wake word active: "${next.wakeWord}"`
        : `Wake word saved: "${next.wakeWord}"`
    );
    setTimeout(() => setNotificationMsg(null), 2600);
  };

  // Hands-free wake word listener (auto-pauses when Voice Dialogue, dictation, settings, or streaming is active)
  const { status: wakeListenerStatus, isSupported: isWakeWordSupported } = useWakeWordListener({
    enabled: wakeWordEnabled,
    wakeWord,
    paused: voiceOverlayOpen || isListening || voiceSettingsOpen || isStreaming,
    onDetected: (commandAfterWakeWord) => {
      setVoiceInitialPrompt(commandAfterWakeWord || undefined);
      setVoiceOverlayOpen(true);
      setNotificationMsg(
        commandAfterWakeWord
          ? `"${wakeWord}" detected — answering now`
          : `"${wakeWord}" detected — listening`
      );
      setTimeout(() => setNotificationMsg(null), 2400);
    },
  });

  // Load chat list
  useEffect(() => {
    loadChatList();
  }, []);

  const loadChatList = async () => {
    try {
      setLoadingChats(true);
      const list = await api.getChats();
      setChats(list);
    } catch (err) {
      console.error('Error fetching chats:', err);
    } finally {
      setLoadingChats(false);
    }
  };

  // Abort any in-flight generation and cancel pending animation frame on unmount
  useEffect(() => {
    return () => {
      activeAbortRef.current?.abort();
      if (streamRafRef.current !== null) {
        cancelAnimationFrame(streamRafRef.current);
        streamRafRef.current = null;
      }
    };
  }, []);

  // Register WebMCP tools for Agentic Browsing readiness without altering UI
  const webMcpHandlersRef = useRef({
    sendPrompt: (_p: string) => {},
    startNewChat: () => {},
  });

  useEffect(() => {
    const unregister = registerGemiWebMcpTools({
      sendPrompt: (p) => webMcpHandlersRef.current.sendPrompt(p),
      startNewChat: () => webMcpHandlersRef.current.startNewChat(),
      toggleWebSearch: (enabled) => setEnableWebSearch(enabled),
      toggleDeepThink: (enabled) => setEnableDeepThink(enabled),
    });
    return unregister;
  }, []);

  const mergeStoredTimings = (chat: ChatSession): ChatSession => {
    if (!chat?.messages?.length || timingByMessageIdRef.current.size === 0) return chat;
    let changed = false;
    const messages = chat.messages.map((m) => {
      if (!m.responseTiming) {
        const cached = timingByMessageIdRef.current.get(m.id);
        if (cached) {
          changed = true;
          return { ...m, responseTiming: cached };
        }
      }
      return m;
    });
    return changed ? { ...chat, messages } : chat;
  };

  const handleSelectChat = async (chatId: string) => {
    hapticTap();
    try {
      activeAbortRef.current?.abort();
      setActiveChatId(chatId);
      const chat = await api.getChat(chatId);
      setCurrentChat(mergeStoredTimings(chat));
      setMobileDrawerOpen(false);
    } catch (err) {
      console.error('Failed to load chat:', err);
    }
  };

  const handleStartNewChat = () => {
    hapticTap();
    activeAbortRef.current?.abort();
    setActiveChatId(null);
    setCurrentChat(null);
    setInputPrompt('');
    setStreamingContent('');
    setFileAttachments([]);
    setGenerationStartMs(null);
    setLiveFirstTokenMs(null);
    setMobileDrawerOpen(false);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  useEffect(() => {
    webMcpHandlersRef.current = {
      sendPrompt: (p: string) => {
        void handleSendMessage(p);
      },
      startNewChat: handleStartNewChat,
    };
  });

  // Auto scroll to bottom whenever messages, streamed content, or thinking bubble changes
  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [currentChat?.messages, streamingContent, isStreaming]);

  // Adjust textarea height dynamically for mobile
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputPrompt(e.target.value);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  };

  // Send message (AI App & Game Builder, Nano Banana image generation, or Groq/Gemini chat)
  const handleSendMessage = async (textToSend?: string) => {
    const prompt = (textToSend || inputPrompt).trim();
    if (!prompt || isStreaming || inFlightRef.current) return;

    hapticMedium();
    const currentAttachments = [...fileAttachments];
    const attachedImages = currentAttachments.filter((a) => a.isImage && a.base64);
    const hasPreviousImageInChat = Boolean(
      currentChat?.messages?.some(
        (m) =>
          Boolean(m.image?.imageUrl) ||
          Boolean(m.attachments?.some((a) => a.type?.startsWith('image/')))
      )
    );

    // Check if this conversation already has an active built app/game project
    const lastBuilderMsg = [...(currentChat?.messages || [])]
      .reverse()
      .find((m) => Boolean(m.builderProject?.id));
    const activeBuilderProjectId =
      currentChat?.activeBuilderProjectId || lastBuilderMsg?.builderProject?.id || null;
    const activeProjectType = lastBuilderMsg?.builderProject?.type || 'app';

    const builderIntent = detectBuilderIntent(prompt, {
      hasActiveProjectInChat: Boolean(activeBuilderProjectId),
      activeProjectType,
    });

    const imageIntent = builderIntent.isBuilderRequest
      ? { isImageRequest: false, mode: 'none' as const }
      : detectImageIntent(prompt, {
          hasAttachedImage: attachedImages.length > 0,
          hasPreviousImageInChat,
        });

    const quizIntent =
      builderIntent.isBuilderRequest || imageIntent.isImageRequest
        ? { isQuizRequest: false, subject: '', questionCount: 5, difficulty: 'medium' as const }
        : detectQuizIntent(prompt);

    inFlightRef.current = true;
    activeAbortRef.current?.abort();
    const abortController = new AbortController();
    activeAbortRef.current = abortController;

    setInputPrompt('');
    setFileAttachments([]);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    // Start live response timing immediately on send
    const requestStartMs = performance.now();
    let recordedFirstTokenMs: number | null = null;
    setGenerationMode(
      builderIntent.isBuilderRequest
        ? 'builder'
        : imageIntent.isImageRequest
        ? 'image'
        : quizIntent.isQuizRequest
        ? 'quiz'
        : 'text'
    );
    setGenerationStartMs(requestStartMs);
    setLiveFirstTokenMs(null);
    setIsStreaming(true);
    setStreamingContent('');

    if (builderIntent.isBuilderRequest) {
      setBuilderProjectType(builderIntent.projectType);
      setBuilderIsEditing(builderIntent.mode === 'edit' && Boolean(activeBuilderProjectId));
      setBuilderStages(INITIAL_BUILDER_STAGES);
      setBuilderLogs([]);
    }

    const optimisticUserMsg: ChatMessage = {
      id: 'msg_u_' + Date.now(),
      role: 'user',
      content: prompt,
      timestamp: new Date().toISOString(),
      attachments:
        currentAttachments.length > 0
          ? currentAttachments.map((a) => ({
              name: a.name,
              type: a.type,
              url: a.dataUrl,
              size: a.size,
            }))
          : undefined,
    };

    let targetChatId = activeChatId;

    if (!targetChatId) {
      // Zero-latency optimistic chat creation: backend /stream & /image auto-create via getOrRecoverChat in 1 round-trip
      const titleSnippet = prompt.slice(0, 36) + (prompt.length > 36 ? '...' : '');
      const generatedId =
        'chat_' +
        (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
      const nowIso = new Date().toISOString();
      const optimisticChat: ChatSession = {
        id: generatedId,
        userId: user?.id || 'guest',
        title: titleSnippet || 'New Conversation',
        createdAt: nowIso,
        updatedAt: nowIso,
        pinned: false,
        archived: false,
        messages: [optimisticUserMsg],
      };
      setChats((prev) => [optimisticChat, ...prev]);
      setActiveChatId(generatedId);
      setCurrentChat(optimisticChat);
      targetChatId = generatedId;
    } else {
      setCurrentChat((prev) => {
        if (!prev) {
          const nowIso = new Date().toISOString();
          return {
            id: targetChatId!,
            userId: user?.id || 'guest',
            title: prompt.slice(0, 36) || 'Conversation',
            createdAt: nowIso,
            updatedAt: nowIso,
            pinned: false,
            archived: false,
            messages: [optimisticUserMsg],
          };
        }
        return {
          ...prev,
          messages: [...prev.messages, optimisticUserMsg],
        };
      });
    }

    // Branch 0: AI App & Game Builder (create new project or edit existing project in-chat)
    if (builderIntent.isBuilderRequest) {
      try {
        const attachmentPayload = attachedImages.map((img) => ({
          name: img.name,
          mimeType: img.type,
          data: img.base64!,
        }));

        const callbacks = {
          onStage: (ev: { stage: BuilderStageProgress['id']; status: BuilderStageProgress['status']; detail?: string }) => {
            setBuilderStages((prev) =>
              updateStageProgress(prev, ev.stage, ev.status, ev.detail)
            );
          },
          onLog: (entry: BuilderLogEntry) => {
            setBuilderLogs((prev) => [...prev.slice(-60), entry]);
          },
          onDone: (data: { message: ChatMessage; chat: ChatSession; project: BuilderProjectSummary }) => {
            const totalMs = Math.max(1, performance.now() - requestStartMs);
            const timing: ResponseTiming = {
              totalMs,
              kind: 'builder',
              streaming: false,
              status: data.project?.status === 'ready' ? 'completed' : 'error',
            };
            if (data.message?.id) {
              timingByMessageIdRef.current.set(data.message.id, timing);
            }
            if (data.chat) {
              const updatedMessages = data.chat.messages.map((m) =>
                m.id === data.message?.id ? { ...m, responseTiming: timing } : m
              );
              setCurrentChat(mergeStoredTimings({ ...data.chat, messages: updatedMessages }));
              setActiveChatId(data.chat.id);
            }
            if (data.project?.status === 'ready') {
              hapticMessageArrival();
            } else {
              hapticError();
            }
          },
          onError: (errMsg: string) => {
            hapticError();
            showToast(errMsg || 'Build failed');
          },
        };

        if (builderIntent.mode === 'edit' && activeBuilderProjectId) {
          await api.editBuilderProjectStream(
            activeBuilderProjectId,
            {
              chatId: targetChatId,
              prompt,
              attachments: attachmentPayload.length > 0 ? attachmentPayload : undefined,
            },
            callbacks,
            abortController.signal
          );
        } else {
          await api.buildProjectStream(
            {
              chatId: targetChatId,
              prompt,
              projectType: builderIntent.projectType,
              attachments: attachmentPayload.length > 0 ? attachmentPayload : undefined,
            },
            callbacks,
            abortController.signal
          );
        }

        if (!abortController.signal.aborted) {
          loadChatList();
        }
      } catch (err: any) {
        const totalMs = Math.max(1, performance.now() - requestStartMs);
        const isCancelled = abortController.signal.aborted || err?.name === 'AbortError';
        if (!isCancelled) {
          hapticError();
          const errMsg =
            err?.message || 'Unable to build the project right now. No preview link was created.';
          const errorTiming: ResponseTiming = {
            totalMs,
            kind: 'builder',
            streaming: false,
            status: 'error',
          };
          const fallbackMsg: ChatMessage = {
            id: 'msg_bld_err_' + Date.now(),
            role: 'assistant',
            content: errMsg,
            timestamp: new Date().toISOString(),
            responseTiming: errorTiming,
          };
          timingByMessageIdRef.current.set(fallbackMsg.id, errorTiming);
          setCurrentChat((prev) =>
            prev ? { ...prev, messages: [...prev.messages, fallbackMsg] } : null
          );
        }
      } finally {
        inFlightRef.current = false;
        if (activeAbortRef.current === abortController) {
          activeAbortRef.current = null;
        }
        setIsStreaming(false);
        setStreamingContent('');
        setGenerationStartMs(null);
        setLiveFirstTokenMs(null);
      }
      return;
    }

    // Branch 1: Nano Banana image generation / conversational image editing
    if (imageIntent.isImageRequest) {
      try {
        const imgRes = await api.generateChatImage(
          targetChatId,
          {
            prompt,
            mode: imageIntent.mode === 'edit' ? 'edit' : 'generate',
            referenceImages: attachedImages.map((img) => ({
              name: img.name,
              mimeType: img.type,
              data: img.base64!,
            })),
            enableWebSearch,
          },
          abortController.signal
        );

        const totalMs = Math.max(1, performance.now() - requestStartMs);
        const timing: ResponseTiming = {
          totalMs,
          kind: 'image',
          streaming: false,
          status: 'completed',
        };
        if (imgRes.message?.id) {
          timingByMessageIdRef.current.set(imgRes.message.id, timing);
        }

        if (imgRes.chat) {
          const updatedMessages = imgRes.chat.messages.map((m) =>
            m.id === imgRes.message?.id ? { ...m, responseTiming: timing } : m
          );
          setCurrentChat(mergeStoredTimings({ ...imgRes.chat, messages: updatedMessages }));
        }
        hapticMessageArrival();
        loadChatList();
      } catch (err: any) {
        const totalMs = Math.max(1, performance.now() - requestStartMs);
        const isCancelled = abortController.signal.aborted || err?.name === 'AbortError';
        if (!isCancelled) {
          const friendlyMsg =
            err?.friendlyError?.message ||
            err?.message ||
            'Image generation is temporarily unavailable. Please try again shortly.';
          const errorTiming: ResponseTiming = {
            totalMs,
            kind: 'image',
            streaming: false,
            status: 'error',
          };
          const fallbackMsg: ChatMessage = {
            id: 'msg_img_err_' + Date.now(),
            role: 'assistant',
            content: friendlyMsg,
            timestamp: new Date().toISOString(),
            responseTiming: errorTiming,
          };
          timingByMessageIdRef.current.set(fallbackMsg.id, errorTiming);
          setCurrentChat((prev) => {
            if (!prev) return null;
            return {
              ...prev,
              messages: [...prev.messages, fallbackMsg],
            };
          });
        }
      } finally {
        inFlightRef.current = false;
        if (activeAbortRef.current === abortController) {
          activeAbortRef.current = null;
        }
        setIsStreaming(false);
        setStreamingContent('');
        setGenerationStartMs(null);
        setLiveFirstTokenMs(null);
      }
      return;
    }

    // Branch 1.5: Interactive In-Chat Subject Quiz
    if (quizIntent.isQuizRequest) {
      try {
        const quizRes = await api.generateChatQuiz(
          targetChatId,
          {
            prompt,
            subject: quizIntent.subject,
            questionCount: quizIntent.questionCount,
            difficulty: quizIntent.difficulty,
          },
          abortController.signal
        );

        const totalMs = Math.max(1, performance.now() - requestStartMs);
        const timing: ResponseTiming = {
          totalMs,
          kind: 'quiz',
          streaming: false,
          status: 'completed',
        };
        if (quizRes.message?.id) {
          timingByMessageIdRef.current.set(quizRes.message.id, timing);
        }
        if (quizRes.chat) {
          const updatedMessages = quizRes.chat.messages.map((m) =>
            m.id === quizRes.message?.id ? { ...m, responseTiming: timing } : m
          );
          setCurrentChat(mergeStoredTimings({ ...quizRes.chat, messages: updatedMessages }));
          setActiveChatId(quizRes.chat.id);
        }
        hapticMessageArrival();
        loadChatList();
      } catch (err: any) {
        const totalMs = Math.max(1, performance.now() - requestStartMs);
        const isCancelled = abortController.signal.aborted || err?.name === 'AbortError';
        if (!isCancelled) {
          hapticError();
          const friendlyMsg =
            err?.friendlyError?.message ||
            err?.message ||
            'Could not prepare the quiz right now. Please try again shortly.';
          const errorTiming: ResponseTiming = {
            totalMs,
            kind: 'quiz',
            streaming: false,
            status: 'error',
          };
          const fallbackMsg: ChatMessage = {
            id: 'msg_quiz_err_' + Date.now(),
            role: 'assistant',
            content: friendlyMsg,
            timestamp: new Date().toISOString(),
            responseTiming: errorTiming,
          };
          timingByMessageIdRef.current.set(fallbackMsg.id, errorTiming);
          setCurrentChat((prev) =>
            prev ? { ...prev, messages: [...prev.messages, fallbackMsg] } : null
          );
        }
      } finally {
        inFlightRef.current = false;
        if (activeAbortRef.current === abortController) {
          activeAbortRef.current = null;
        }
        setIsStreaming(false);
        setStreamingContent('');
        setGenerationStartMs(null);
        setLiveFirstTokenMs(null);
      }
      return;
    }

    // Branch 2: Standard text chat (existing Groq primary -> Gemini secondary streaming preserved)
    let finalResponseText = '';
    let streamCompleted = false;
    pendingStreamTextRef.current = '';

    const cancelPendingRaf = () => {
      if (streamRafRef.current !== null) {
        cancelAnimationFrame(streamRafRef.current);
        streamRafRef.current = null;
      }
    };

    try {
      await api.sendMessageStream(
        targetChatId,
        {
          content: prompt,
          attachments:
            currentAttachments.length > 0
              ? currentAttachments.map((a) => ({
                  name: a.name,
                  type: a.type,
                  url: a.dataUrl,
                  size: a.size,
                }))
              : undefined,
          fastMode: !enableDeepThink,
          isResearch: enableWebSearch,
          isDeepThink: enableDeepThink,
        },
        {
          onFirstToken: () => {
            if (recordedFirstTokenMs === null) {
              recordedFirstTokenMs = Math.max(1, performance.now() - requestStartMs);
              setLiveFirstTokenMs(recordedFirstTokenMs);
            }
          },
          onChunk: (chunk) => {
            finalResponseText += chunk;
            pendingStreamTextRef.current = finalResponseText;
            // Batch DOM updates to at most once per animation frame (60fps) for ultra-smooth fast streaming
            if (streamRafRef.current === null) {
              streamRafRef.current = requestAnimationFrame(() => {
                streamRafRef.current = null;
                setStreamingContent(pendingStreamTextRef.current);
              });
            }
          },
          onDone: (data) => {
            cancelPendingRaf();
            streamCompleted = true;
            const totalMs = Math.max(1, performance.now() - requestStartMs);
            const timing: ResponseTiming = {
              firstTokenMs:
                data.wasStreamed !== false && recordedFirstTokenMs !== null
                  ? recordedFirstTokenMs
                  : undefined,
              totalMs,
              kind: 'text',
              streaming: data.wasStreamed !== false,
              status: 'completed',
            };
            if (data.message?.id) {
              timingByMessageIdRef.current.set(data.message.id, timing);
            }
            if (data.chat) {
              const updatedMessages = data.chat.messages.map((m) =>
                m.id === data.message?.id ? { ...m, responseTiming: timing } : m
              );
              setCurrentChat(mergeStoredTimings({ ...data.chat, messages: updatedMessages }));
              setActiveChatId(data.chat.id);
            } else if (data.message || finalResponseText.trim()) {
              const committedMsg: ChatMessage = data.message
                ? { ...data.message, responseTiming: timing }
                : {
                    id: 'msg_a_' + Date.now(),
                    role: 'assistant',
                    content: finalResponseText,
                    timestamp: new Date().toISOString(),
                    responseTiming: timing,
                  };
              timingByMessageIdRef.current.set(committedMsg.id, timing);
              setCurrentChat((prev) =>
                prev ? { ...prev, messages: [...prev.messages, committedMsg] } : null
              );
            }
            hapticMessageArrival();
          },
          onError: () => {
            // Handled via fallback/catch below
          },
        },
        abortController.signal
      );

      if (!streamCompleted && !abortController.signal.aborted) {
        let recoveredFromServer = false;
        try {
          const updatedChat = await api.getChat(targetChatId);
          const lastServerMsg = updatedChat?.messages?.[updatedChat.messages.length - 1];
          if (lastServerMsg && lastServerMsg.role === 'assistant' && lastServerMsg.content?.trim()) {
            const totalMs = Math.max(1, performance.now() - requestStartMs);
            const timing: ResponseTiming = {
              firstTokenMs: recordedFirstTokenMs !== null ? recordedFirstTokenMs : undefined,
              totalMs,
              kind: 'text',
              streaming: recordedFirstTokenMs !== null,
              status: 'completed',
            };
            timingByMessageIdRef.current.set(lastServerMsg.id, timing);
            setCurrentChat(mergeStoredTimings(updatedChat));
            recoveredFromServer = true;
            hapticMessageArrival();
          }
        } catch {
          // Will commit streamed text locally below
        }

        // Guarantee streamed reply never disappears if the SSE done frame was dropped
        if (!recoveredFromServer && finalResponseText.trim()) {
          const totalMs = Math.max(1, performance.now() - requestStartMs);
          const timing: ResponseTiming = {
            firstTokenMs: recordedFirstTokenMs !== null ? recordedFirstTokenMs : undefined,
            totalMs,
            kind: 'text',
            streaming: true,
            status: 'completed',
          };
          const localReply: ChatMessage = {
            id: 'msg_stream_' + Date.now(),
            role: 'assistant',
            content: finalResponseText,
            timestamp: new Date().toISOString(),
            responseTiming: timing,
          };
          timingByMessageIdRef.current.set(localReply.id, timing);
          setCurrentChat((prev) =>
            prev ? { ...prev, messages: [...prev.messages, localReply] } : null
          );
          hapticMessageArrival();
        }
      }
      if (!abortController.signal.aborted) {
        loadChatList();
      }
    } catch (err: any) {
      cancelPendingRaf();
      const totalMs = Math.max(1, performance.now() - requestStartMs);
      const isCancelled = abortController.signal.aborted || err?.name === 'AbortError';
      if (!isCancelled) {
        const friendlyMsg =
          err?.friendlyError?.message ||
          err?.message ||
          "Gemi AI couldn't generate a response right now due to high demand. Please try again in a moment.";
        const errorTiming: ResponseTiming = {
          firstTokenMs: recordedFirstTokenMs !== null ? recordedFirstTokenMs : undefined,
          totalMs,
          kind: 'text',
          streaming: recordedFirstTokenMs !== null,
          status: finalResponseText.trim() ? 'completed' : 'error',
        };
        const fallbackMsg: ChatMessage = {
          id: 'msg_fb_' + Date.now(),
          role: 'assistant',
          content: finalResponseText.trim() || friendlyMsg,
          timestamp: new Date().toISOString(),
          responseTiming: errorTiming,
        };
        timingByMessageIdRef.current.set(fallbackMsg.id, errorTiming);
        setCurrentChat((prev) => {
          if (!prev) return null;
          return {
            ...prev,
            messages: [...prev.messages, fallbackMsg],
          };
        });
      }
    } finally {
      cancelPendingRaf();
      pendingStreamTextRef.current = '';
      inFlightRef.current = false;
      if (activeAbortRef.current === abortController) {
        activeAbortRef.current = null;
      }
      setIsStreaming(false);
      setStreamingContent('');
      setGenerationStartMs(null);
      setLiveFirstTokenMs(null);
    }
  };

  // Mobile Speech Recognition
  const toggleListening = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      showToast('Speech dictation not supported on this browser.');
      return;
    }

    if (isListening) {
      speechRecognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event: any) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setInputPrompt(transcript);
    };

    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);

    speechRecognitionRef.current = recognition;
    recognition.start();
  };

  // Text to Speech
  const toggleSpeech = (msgId: string, text: string) => {
    if (speakingMessageId === msgId) {
      window.speechSynthesis.cancel();
      setSpeakingMessageId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text.replace(/```[\s\S]*?```/g, 'Code block omitted.'));
    utterance.rate = 1.05;
    utterance.pitch = 1.0;
    utterance.onend = () => setSpeakingMessageId(null);
    utterance.onerror = () => setSpeakingMessageId(null);
    setSpeakingMessageId(msgId);
    window.speechSynthesis.speak(utterance);
  };

  // Toast Helper
  const showToast = (msg: string) => {
    setNotificationMsg(msg);
    setTimeout(() => setNotificationMsg(null), 2500);
  };

  const toggleReaction = (messageId: string, emoji: string) => {
    if (!currentChat) return;
    const updatedMessages = currentChat.messages.map((m) => {
      if (m.id === messageId) {
        const currentReactions = m.reactions || [];
        const hasEmoji = currentReactions.includes(emoji);
        const newReactions = hasEmoji
          ? currentReactions.filter((e) => e !== emoji)
          : [...currentReactions, emoji];
        return { ...m, reactions: newReactions };
      }
      return m;
    });
    setCurrentChat({ ...currentChat, messages: updatedMessages });
  };

  // Copy
  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    showToast('Copied to clipboard');
    setTimeout(() => setCopiedId(null), 2000);
  };

  // File & Reference Image Upload with validation
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const file = files[0];
    e.target.value = '';

    const isImage = file.type.startsWith('image/');
    if (isImage) {
      if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type.toLowerCase())) {
        showToast('Unsupported image format. Use PNG, JPEG, WebP, or GIF.');
        return;
      }
      if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
        showToast('Image is too large. Max size is 10 MB.');
        return;
      }
      const existingImageCount = fileAttachments.filter((a) => a.isImage).length;
      if (existingImageCount >= MAX_IMAGE_ATTACHMENTS) {
        showToast(`Up to ${MAX_IMAGE_ATTACHMENTS} reference images allowed.`);
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
        setFileAttachments((prev) => [
          ...prev,
          {
            id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            name: file.name,
            type: file.type,
            size: file.size,
            isImage: true,
            dataUrl,
            base64,
          },
        ]);
        showToast(`Added image: ${file.name}`);
      };
      reader.onerror = () => {
        showToast('Could not read the selected image file.');
      };
      reader.readAsDataURL(file);
      return;
    }

    setFileAttachments((prev) => [
      ...prev,
      {
        id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        type: file.type || 'application/octet-stream',
        size: file.size,
        isImage: false,
      },
    ]);
    showToast(`Added: ${file.name}`);
  };

  // Download generated image cleanly without window.open
  const handleDownloadGeneratedImage = async (imageUrl: string, promptText?: string) => {
    try {
      const slug = (promptText || 'gemi-image')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 32) || 'gemi-image';

      const link = document.createElement('a');
      if (imageUrl.startsWith('/api/generated-images/')) {
        const sep = imageUrl.includes('?') ? '&' : '?';
        link.href = `${imageUrl}${sep}download=1`;
      } else {
        link.href = imageUrl;
      }
      link.download = `${slug}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast('Downloading image...');
    } catch {
      showToast('Could not download image');
    }
  };

  // Delete generated image permanently from server storage and current chat
  const handleDeleteGeneratedImage = async (imageId: string, messageId: string) => {
    try {
      await api.deleteImage(imageId);
      setCurrentChat((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          messages: prev.messages.map((m) =>
            m.id === messageId
              ? {
                  ...m,
                  image: undefined,
                  content: m.content || 'Image deleted.',
                }
              : m
          ),
        };
      });
      showToast('Image deleted');
    } catch {
      showToast('Could not delete image');
    }
  };

  // Delete chat
  const handleDeleteChat = async (chatId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setChats((prev) => prev.filter((c) => c.id !== chatId));
    if (activeChatId === chatId) {
      handleStartNewChat();
    }
    try {
      await api.deleteChat(chatId);
    } catch {
      // Local or already-removed chat cleaned up smoothly
    }
    showToast('Chat deleted');
  };

  // Rename chat
  const handleSaveRename = async (chatId: string, e: React.FormEvent) => {
    e.preventDefault();
    if (!editTitleText.trim()) return;
    try {
      await api.updateChat(chatId, { title: editTitleText.trim() });
      setChats((prev) =>
        prev.map((c) => (c.id === chatId ? { ...c, title: editTitleText.trim() } : c))
      );
      if (currentChat && currentChat.id === chatId) {
        setCurrentChat({ ...currentChat, title: editTitleText.trim() });
      }
      setEditingChatId(null);
    } catch (err) {
      console.error('Rename error:', err);
    }
  };

  // Code preview
  const handleOpenCodePreview = (code: string) => {
    setPreviewHtmlCode(code);
    setHtmlPreviewModalOpen(true);
  };

  // Render markdown with code snippets
  const renderMessageContent = (content: string) => {
    const parts = content.split(/(```[\s\S]*?```)/g);

    return parts.map((part, index) => {
      if (part.startsWith('```') && part.endsWith('```')) {
        const lines = part.slice(3, -3).trim().split('\n');
        const language = lines[0].trim();
        const code = lines.slice(1).join('\n');
        const isHtml =
          language === 'html' ||
          language === 'javascript' ||
          language === 'jsx' ||
          code.includes('<html') ||
          code.includes('<!DOCTYPE');

        return (
          <div
            key={index}
            className={`my-3 rounded-2xl overflow-hidden border shadow-sm ${
              theme === 'dark' ? 'border-[#2e2f30] bg-[#1e1f20]' : 'border-[#e3e3e3] bg-[#f8f9fa]'
            }`}
          >
            <div
              className={`flex items-center justify-between px-3 py-2 border-b ${
                theme === 'dark'
                  ? 'bg-[#282a2c] border-[#37393b] text-slate-400'
                  : 'bg-[#e9eef6] border-[#d3e3fd] text-[#444746]'
              }`}
            >
              <span className="font-sans font-medium uppercase text-[10px]">
                {language || 'code'}
              </span>
              <div className="flex items-center gap-2">
                {isHtml && (
                  <button
                    onClick={() => handleOpenCodePreview(code)}
                    className="flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-sans font-medium bg-[#1a73e8] text-white active:scale-95 shadow-sm"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>Run</span>
                  </button>
                )}
                <button
                  onClick={() => copyToClipboard(code, `code_${index}`)}
                  className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-sans transition-colors ${
                    theme === 'dark'
                      ? 'text-slate-300 hover:text-white hover:bg-[#37393b]'
                      : 'text-[#444746] hover:text-[#1f1f1f] hover:bg-gray-200'
                  }`}
                >
                  {copiedId === `code_${index}` ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{copiedId === `code_${index}` ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
            <pre
              className={`p-3 overflow-x-auto text-xs leading-relaxed font-mono ${
                theme === 'dark' ? 'text-[#c4c7c5]' : 'text-[#1f1f1f]'
              }`}
            >
              <code>{code}</code>
            </pre>
          </div>
        );
      }

      const renderInlineMarkdown = (text: string) => {
        const tokens = text.split(/(\*\*.*?\*\*|\*.*?\*|`.*?`)/g);
        return tokens.map((token, tIdx) => {
          if (token.startsWith('**') && token.endsWith('**') && token.length >= 4) {
            return (
              <strong
                key={tIdx}
                className={`font-semibold ${theme === 'dark' ? 'text-white' : 'text-[#111111]'}`}
              >
                {token.slice(2, -2)}
              </strong>
            );
          }
          if (token.startsWith('*') && token.endsWith('*') && token.length >= 2) {
            return (
              <em key={tIdx} className="italic">
                {token.slice(1, -1)}
              </em>
            );
          }
          if (token.startsWith('`') && token.endsWith('`') && token.length >= 2) {
            return (
              <code
                key={tIdx}
                className={`px-1.5 py-0.5 rounded text-xs font-mono ${
                  theme === 'dark' ? 'bg-[#282a2c] text-[#a8c7fa]' : 'bg-[#e9eef6] text-[#0b57d0]'
                }`}
              >
                {token.slice(1, -1)}
              </code>
            );
          }
          return token;
        });
      };

      return (
        <div
          key={index}
          className={`space-y-2.5 leading-relaxed font-sans text-[13.5px] sm:text-[14px] ${
            theme === 'dark' ? 'text-[#e3e3e3]' : 'text-[#1f1f1f]'
          }`}
        >
          {part.split('\n\n').map((paragraph, pIdx) => {
            const lines = paragraph.split('\n');

            // Numbered list detection (e.g., 1. 2. 3.)
            const isNumbered = lines.length > 0 && lines.some((l) => /^\d+\.\s+/.test(l.trim()));
            if (isNumbered) {
              return (
                <div key={pIdx} className="space-y-2 my-1">
                  {lines.map((line, lIdx) => {
                    const match = line.match(/^(\d+\.)\s+(.*)$/);
                    if (match) {
                      return (
                        <div key={lIdx} className="flex items-start gap-1.5 pl-0.5">
                          <span
                            className={`font-semibold text-xs mt-0.5 shrink-0 ${
                              theme === 'dark' ? 'text-[#4A88F7]' : 'text-[#1a73e8]'
                            }`}
                          >
                            {match[1]}
                          </span>
                          <span className="flex-1 leading-relaxed">
                            {renderInlineMarkdown(match[2])}
                          </span>
                        </div>
                      );
                    }
                    return line.trim() ? (
                      <p key={lIdx} className="leading-relaxed">
                        {renderInlineMarkdown(line)}
                      </p>
                    ) : null;
                  })}
                </div>
              );
            }

            // Bullet list detection (- or *)
            if (paragraph.startsWith('* ') || paragraph.startsWith('- ')) {
              return (
                <ul key={pIdx} className="space-y-1.5 pl-4 list-disc marker:text-[#4A88F7] my-1">
                  {lines.map((item, itemIdx) => (
                    <li key={itemIdx} className="leading-relaxed">
                      {renderInlineMarkdown(item.replace(/^[* -]\s+/, ''))}
                    </li>
                  ))}
                </ul>
              );
            }

            // Heading 3
            if (paragraph.startsWith('### ')) {
              return (
                <h3
                  key={pIdx}
                  className={`text-sm font-semibold pt-1 ${
                    theme === 'dark' ? 'text-white' : 'text-[#111111]'
                  }`}
                >
                  {renderInlineMarkdown(paragraph.replace('### ', ''))}
                </h3>
              );
            }

            // Heading 2 or 1
            if (paragraph.startsWith('## ') || paragraph.startsWith('# ')) {
              return (
                <h2
                  key={pIdx}
                  className={`text-base font-bold pt-1.5 ${
                    theme === 'dark' ? 'text-white' : 'text-[#111111]'
                  }`}
                >
                  {renderInlineMarkdown(paragraph.replace(/^#+\s+/, ''))}
                </h2>
              );
            }

            // Standard paragraph
            return (
              <p key={pIdx} className="leading-relaxed">
                {renderInlineMarkdown(paragraph)}
              </p>
            );
          })}
        </div>
      );
    });
  };

  // Mobile quick starter rows (matching clean reference layout)
  const quickRows = [
    {
      label: 'Create an image or sticker',
      prompt: 'Create a creative, vivid image or custom sticker concept',
      icon: ImageIcon,
    },
    {
      label: 'Write or edit',
      prompt: 'Help me write or polish a message, post, or document',
      icon: Pencil,
    },
  ];

  const filteredChats = chats.filter((c) =>
    (c.title || 'Conversation').toLowerCase().includes(searchFilter.toLowerCase())
  );

  return (
    <div
      className={`h-[100dvh] w-screen overflow-hidden flex flex-col justify-center items-center font-sans relative ${
        theme === 'dark' ? 'bg-black/85' : 'bg-[#f0f4f9]/90'
      }`}
    >
      {/* Toast Notification */}
      {notificationMsg && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#282a2c] text-white text-xs font-medium shadow-2xl border border-white/10 flex items-center gap-2 animate-in fade-in slide-in-from-top duration-200">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#4A88F7]" />
          <span>{notificationMsg}</span>
        </div>
      )}

      {/* Hidden file input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileUpload}
        className="hidden"
        accept="image/*,.pdf,.txt,.doc,.docx"
      />

      {/* MOBILE CONTAINER (Responsive Android & iPhone + Desktop Phone Frame) */}
      <div
        className={`w-full h-full sm:max-w-[430px] sm:max-h-[890px] sm:rounded-[44px] sm:border-[8px] sm:shadow-[0_25px_60px_-15px_rgba(0,0,0,0.7)] flex flex-col relative overflow-hidden transition-all duration-300 ${
          theme === 'dark'
            ? 'bg-[#131314]/88 text-[#e3e3e3] sm:border-[#282a2c]'
            : 'bg-[#ffffff]/88 text-[#1f1f1f] sm:border-[#e3e3e3]'
        } backdrop-blur-md`}
      >
        {/* Subtle Reactive Slow-Moving Radial Gradient Shift (swells gently when generating) */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-0 overflow-hidden transition-opacity duration-700 ease-out ${
            isStreaming ? 'opacity-100' : 'opacity-15'
          }`}
        >
          <div
            className={`absolute -inset-1/3 ${
              theme === 'dark'
                ? 'gemi-reactive-radial-a-dark'
                : 'gemi-reactive-radial-a-light'
            }`}
          />
          <div
            className={`absolute -inset-1/3 ${
              theme === 'dark'
                ? 'gemi-reactive-radial-b-dark'
                : 'gemi-reactive-radial-b-light'
            }`}
          />
        </div>

        {/* MINIMAL FLOATING MOBILE TOP BAR (Matches reference image) */}
        <header className="px-4 pt-[max(12px,env(safe-area-inset-top))] pb-2 flex items-center justify-between shrink-0 z-30 select-none">
          {/* Left: Circular Menu Button (Two asymmetric horizontal bars) */}
          <button
            onClick={() => setMobileDrawerOpen(true)}
            className={`w-11 h-11 rounded-full flex items-center justify-center active:scale-95 transition-all ${
              theme === 'dark'
                ? 'bg-[#1e1f20]/95 border border-[#2e2f30] text-white shadow-md hover:bg-[#282a2c]'
                : 'bg-white/95 border border-black/[0.06] text-[#1f1f1f] shadow-[0_2px_10px_rgba(0,0,0,0.06)] hover:bg-white'
            }`}
            title="Menu"
            aria-label="Open menu"
          >
            <span className="flex flex-col items-start gap-[5px]">
              <span
                className={`w-[17px] h-[2px] rounded-full ${
                  theme === 'dark' ? 'bg-white' : 'bg-[#1f1f1f]'
                }`}
              />
              <span
                className={`w-[11px] h-[2px] rounded-full ${
                  theme === 'dark' ? 'bg-white' : 'bg-[#1f1f1f]'
                }`}
              />
            </span>
          </button>

          {/* Center: Active conversation pill or subtle Wake Word active trigger */}
          {currentChat && currentChat.messages.length > 0 ? (
            <button
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open Gemi AI menu"
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold tracking-tight border transition-all active:scale-95 flex items-center gap-1.5 ${
                theme === 'dark'
                  ? 'bg-[#1e1f20]/90 border-[#2e2f30] text-gray-200'
                  : 'bg-white/90 border-black/[0.06] text-[#1f1f1f] shadow-[0_2px_8px_rgba(0,0,0,0.04)]'
              }`}
            >
              <BlackOrbBot size={16} state={isStreaming ? 'thinking' : 'idle'} showShadow={false} />
              <span>Gemi AI</span>
              {wakeWordEnabled && wakeListenerStatus === 'listening' && (
                <span
                  className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse ml-0.5"
                  title={`Listening for "${wakeWord}"`}
                />
              )}
            </button>
          ) : wakeWordEnabled ? (
            <button
              type="button"
              onClick={() => {
                hapticTap();
                setVoiceSettingsOpen(true);
              }}
              aria-label="Configure wake word"
              className={`px-3 py-1.5 rounded-full text-[11px] font-medium border transition-all active:scale-95 flex items-center gap-1.5 ${
                theme === 'dark'
                  ? 'bg-[#1e1f20]/90 border-[#2e2f30] text-gray-200'
                  : 'bg-white/90 border-black/[0.06] text-[#1f1f1f] shadow-[0_2px_8px_rgba(0,0,0,0.04)]'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  wakeListenerStatus === 'listening'
                    ? 'bg-emerald-400 animate-pulse'
                    : wakeListenerStatus === 'permission_denied'
                    ? 'bg-red-400'
                    : 'bg-amber-400'
                }`}
              />
              <span className="max-w-[140px] truncate">Say &ldquo;{wakeWord}&rdquo;</span>
            </button>
          ) : (
            <div />
          )}

          {/* Right: Circular Quick / New Chat Bubble Button */}
          <button
            onClick={() => {
              handleStartNewChat();
              showToast('New conversation ready');
            }}
            className={`w-11 h-11 rounded-full flex items-center justify-center active:scale-95 transition-all ${
              theme === 'dark'
                ? 'bg-[#1e1f20]/95 border border-[#2e2f30] text-white shadow-md hover:bg-[#282a2c]'
                : 'bg-white/95 border border-black/[0.06] text-[#1f1f1f] shadow-[0_2px_10px_rgba(0,0,0,0.06)] hover:bg-white'
            }`}
            title="New Chat"
            aria-label="New conversation"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="w-[19px] h-[19px]"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path
                d="M12 3a9 9 0 1 0 8.39 12.26"
                strokeDasharray="3.2 2.4"
              />
              <path d="M5.6 18.4 4 21l2.8-.9" />
              <path d="M16.5 4.2a9 9 0 0 1 4.3 6.3" />
            </svg>
          </button>
        </header>

        {/* MOBILE SLIDE-OUT DRAWER (Houses all History, Model Switcher, APK, Settings & Account) */}
        {mobileDrawerOpen && (
          <div
            className="absolute inset-0 z-50 bg-black/50 backdrop-blur-sm transition-opacity"
            onClick={() => setMobileDrawerOpen(false)}
          >
            <div
              className={`w-[82%] max-w-[300px] h-full flex flex-col p-4 shadow-2xl transition-transform animate-in slide-in-from-left duration-200 border-r ${
                theme === 'dark' ? 'bg-[#1e1f20] text-white border-[#2e2f30]' : 'bg-white text-[#1f1f1f] border-[#e3e3e3]'
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Drawer Top Header */}
              <div className={`flex items-center justify-between pb-3 border-b ${theme === 'dark' ? 'border-[#2e2f30]' : 'border-[#e3e3e3]'}`}>
                <div className="flex items-center gap-2">
                  <BlackOrbBot size={26} showShadow={false} />
                  <span className="font-bold text-base">Gemi AI</span>
                </div>
                <button
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Close menu"
                  className={`p-1.5 rounded-full ${theme === 'dark' ? 'hover:bg-white/10 text-gray-400' : 'hover:bg-gray-100 text-[#444746]'}`}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* New Chat Button */}
              <button
                onClick={handleStartNewChat}
                className="mt-3 w-full py-2.5 px-4 rounded-full bg-gradient-to-r from-[#4A88F7] to-[#B865D6] text-white font-medium text-xs flex items-center justify-center gap-2 shadow-md active:scale-95 transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>New Conversation</span>
              </button>

              {/* Download APK & Live Voice Shortcuts */}
              <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => {
                    setAppDownloadModalOpen(true);
                    setMobileDrawerOpen(false);
                  }}
                  className={`py-2 px-2.5 rounded-2xl border text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
                    theme === 'dark'
                      ? 'bg-[#282a2c] hover:bg-[#323436] border-[#37393b] text-white'
                      : 'bg-[#f0f4f9] hover:bg-[#e9eef6] border-[#d3e3fd] text-[#041e49]'
                  }`}
                >
                  <Download className="w-3.5 h-3.5 text-[#4A88F7]" />
                  <span>APK v2.4</span>
                </button>

                <button
                  onClick={() => {
                    setVoiceOverlayOpen(true);
                    setMobileDrawerOpen(false);
                  }}
                  className={`py-2 px-2.5 rounded-2xl border text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
                    theme === 'dark'
                      ? 'bg-[#282a2c] hover:bg-[#323436] border-[#37393b] text-white'
                      : 'bg-[#f0f4f9] hover:bg-[#e9eef6] border-[#e3e3e3] text-[#1f1f1f]'
                  }`}
                >
                  <Radio className="w-3.5 h-3.5 text-[#E95C5A] animate-pulse" />
                  <span>Live Voice</span>
                </button>
              </div>

              {/* Dedicated AI Partners Showcase & Admin Navigation */}
              <div className="mt-2 space-y-1.5">
                <button
                  onClick={() => {
                    setPartnersShowcaseOpen(true);
                    setMobileDrawerOpen(false);
                  }}
                  className={`w-full py-2 px-3 rounded-2xl border text-[11px] font-semibold flex items-center justify-between transition-all active:scale-95 ${
                    theme === 'dark'
                      ? 'bg-[#282a2c]/90 hover:bg-[#323436] border-[#E95C5A]/30 text-white'
                      : 'bg-[#fff5f5] hover:bg-[#feecec] border-[#f3c6c5] text-[#1f1f1f]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Layers className="w-3.5 h-3.5 text-[#E95C5A]" />
                    <span>Technology Partners</span>
                  </span>
                </button>

                {user?.role === 'admin' && (
                  <button
                    onClick={() => {
                      setAdminPartnersOpen(true);
                      setMobileDrawerOpen(false);
                    }}
                    className={`w-full py-2 px-3 rounded-2xl border text-[11px] font-semibold flex items-center justify-between transition-all active:scale-95 ${
                      theme === 'dark'
                        ? 'bg-[#1e1f20] hover:bg-[#282a2c] border-[#37393b] text-zinc-200'
                        : 'bg-[#f0f4f9] hover:bg-[#e9eef6] border-[#d3e3fd] text-[#041e49]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Shield className="w-3.5 h-3.5 text-[#4A88F7]" />
                      <span>Admin Partners</span>
                    </span>
                    <span className="text-[9px] uppercase tracking-wider font-bold text-[#4A88F7]">
                      Admin
                    </span>
                  </button>
                )}
              </div>

              {/* Search History */}
              <div className="relative mt-3">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-gray-400" aria-hidden="true" />
                <input
                  type="text"
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  placeholder="Search chats..."
                  aria-label="Search chats"
                  className={`w-full pl-8 pr-3 py-1.5 rounded-xl text-xs outline-none ${
                    theme === 'dark'
                      ? 'bg-[#131314] border border-[#2e2f30] text-white placeholder-gray-500 focus:border-[#4A88F7]'
                      : 'bg-[#f0f4f9] border border-[#e3e3e3] text-[#1f1f1f] placeholder-[#5f6368] focus:border-[#4A88F7]'
                  }`}
                />
              </div>

              {/* Chat list */}
              <div className="flex-1 overflow-y-auto mt-3 space-y-1 custom-scrollbar pr-1">
                <span className={`px-2 text-[10px] uppercase font-semibold tracking-wider ${theme === 'dark' ? 'text-gray-400' : 'text-[#747775]'}`}>
                  Recent Chats
                </span>

                {loadingChats ? (
                  <div className="p-3 text-xs text-gray-400 text-center">Loading...</div>
                ) : filteredChats.length === 0 ? (
                  <div className="p-3 text-xs text-gray-400">No conversations yet</div>
                ) : (
                  filteredChats.map((chat) => (
                    <div
                      key={chat.id}
                      onClick={() => handleSelectChat(chat.id)}
                      className={`group flex items-center justify-between px-3 py-2 rounded-xl text-xs cursor-pointer transition-colors ${
                        activeChatId === chat.id
                          ? theme === 'dark'
                            ? 'bg-[#4A88F7]/20 text-[#4A88F7] font-semibold'
                            : 'bg-[#d3e3fd] text-[#041e49] font-semibold'
                          : theme === 'dark'
                          ? 'text-gray-300 hover:bg-white/5'
                          : 'text-[#444746] hover:bg-gray-100'
                      }`}
                    >
                      {editingChatId === chat.id ? (
                        <form
                          onSubmit={(e) => handleSaveRename(chat.id, e)}
                          className="flex-1 mr-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="text"
                            value={editTitleText}
                            onChange={(e) => setEditTitleText(e.target.value)}
                            onBlur={() => setEditingChatId(null)}
                            aria-label="Rename conversation"
                            autoFocus
                            className={`w-full bg-transparent border-b border-[#4A88F7] outline-none text-xs ${
                              theme === 'dark' ? 'text-white' : 'text-[#1f1f1f]'
                            }`}
                          />
                        </form>
                      ) : (
                        <span className="truncate pr-1">{chat.title || 'Conversation'}</span>
                      )}

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingChatId(chat.id);
                            setEditTitleText(chat.title || '');
                          }}
                          aria-label="Rename chat"
                          className="p-1 hover:text-[#4A88F7]"
                        >
                          <Edit2 className="w-3 h-3 text-gray-400" />
                        </button>
                        <button
                          onClick={(e) => handleDeleteChat(chat.id, e)}
                          aria-label="Delete chat"
                          className="p-1 hover:text-red-400"
                        >
                          <Trash2 className="w-3 h-3 text-gray-400" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Drawer Bottom Controls */}
              <div
                className={`pt-3 border-t space-y-1 text-xs ${
                  theme === 'dark' ? 'border-[#2e2f30] text-gray-300' : 'border-[#e3e3e3] text-[#1f1f1f]'
                }`}
              >
                <button
                  onClick={() => {
                    hapticTap();
                    setVoiceSettingsOpen(true);
                    setMobileDrawerOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 p-2 rounded-xl transition-colors ${
                    theme === 'dark' ? 'hover:bg-white/5' : 'hover:bg-gray-100'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <SlidersHorizontal className="w-4 h-4 text-[#B865D6] shrink-0" />
                    <span className="truncate font-medium">Voice &amp; Wake Word</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {wakeWordEnabled && (
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    )}
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full max-w-[92px] truncate ${
                        theme === 'dark'
                          ? 'bg-[#282a2c] text-gray-300'
                          : 'bg-[#f0f4f9] text-[#444746]'
                      }`}
                    >
                      {wakeWord}
                    </span>
                  </div>
                </button>

                <button
                  onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                  className={`w-full flex items-center justify-between p-2 rounded-xl transition-colors ${
                    theme === 'dark' ? 'hover:bg-white/5' : 'hover:bg-gray-100'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {theme === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-amber-500" />}
                    <span>{theme === 'dark' ? 'Dark theme' : 'Light theme'}</span>
                  </div>
                </button>

                <button
                  onClick={() => {
                    setShowAuthModal(true);
                    setMobileDrawerOpen(false);
                  }}
                  className={`w-full flex items-center justify-between p-2 rounded-xl transition-colors ${
                    theme === 'dark' ? 'hover:bg-white/5' : 'hover:bg-gray-100'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <UserIcon className="w-4 h-4 text-[#4A88F7] shrink-0" />
                    <span className="truncate font-medium">
                      {user?.name && user.name !== 'Guest User' ? user.name : 'Sign in / Account'}
                    </span>
                  </div>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MOBILE CHAT VIEWPORT */}
        <main
          ref={chatContainerRef}
          className="flex-1 overflow-y-auto px-4 custom-scrollbar flex flex-col relative z-10"
        >
          {/* Welcome Screen on new chat (Spacious open canvas + bottom-anchored prompt rows) */}
          {(!currentChat || currentChat.messages.length === 0) && (
            <div className="flex-1 flex flex-col justify-between pb-2 animate-in fade-in duration-200">
              {/* Centerpiece Hero Floating Black Orb Bot Animation (Existing effects preserved) */}
              <div className="flex-1 flex flex-col items-center justify-center py-6">
                <BlackOrbBot
                  size={108}
                  state={isListening ? 'listening' : 'idle'}
                  showShadow={true}
                  onClick={() => textareaRef.current?.focus()}
                  title="Gemi AI Assistant"
                />
                <div className="mt-4 flex items-center gap-2 opacity-90">
                  <GemiStarIcon size={20} />
                  <h1 className="text-xl font-semibold tracking-tight bg-gradient-to-r from-[#4A88F7] via-[#B865D6] to-[#E95C5A] bg-clip-text text-transparent">
                    Hello, {user?.name && user.name !== 'Guest User' ? user.name.split(' ')[0] : 'there'}
                  </h1>
                </div>
              </div>

              {/* Bottom-Aligned Quick Starter List Rows (Matches reference screenshot) */}
              <div className="space-y-4 px-2 pt-2 pb-1">
                {quickRows.map((row, idx) => {
                  const RowIcon = row.icon;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSendMessage(row.prompt)}
                      className={`w-full flex items-center gap-4 text-left py-1 active:opacity-60 transition-opacity ${
                        theme === 'dark' ? 'text-[#e3e3e3]' : 'text-[#111111]'
                      }`}
                    >
                      <RowIcon
                        className={`w-[21px] h-[21px] shrink-0 stroke-[1.75] ${
                          theme === 'dark' ? 'text-gray-300' : 'text-[#1f1f1f]'
                        }`}
                      />
                      <span className="text-[16px] font-semibold tracking-[-0.01em] leading-snug">
                        {row.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Messages List */}
          {currentChat && currentChat.messages.length > 0 && (
            <div className="space-y-4 pb-20">
              {currentChat.messages.map((message) => {
                const isUser = message.role === 'user';
                const isSpeaking = speakingMessageId === message.id;

                return (
                  <div
                    key={message.id}
                    className={`flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'} animate-message-enter`}
                  >
                    {!isUser && (
                      <div className="shrink-0 mt-0.5">
                        <BlackOrbBot size={26} state={isSpeaking ? 'speaking' : 'idle'} showShadow={false} />
                      </div>
                    )}

                    <div className={`max-w-[88%] ${isUser ? 'order-1' : 'order-2'}`}>
                      {isUser ? (
                        <div className="space-y-1.5">
                          {message.attachments && message.attachments.some((a) => a.type?.startsWith('image/') && a.url) && (
                            <div className="flex flex-wrap justify-end gap-1.5">
                              {message.attachments
                                .filter((a) => a.type?.startsWith('image/') && a.url)
                                .map((att, aIdx) => (
                                  <img
                                    key={aIdx}
                                    src={att.url}
                                    alt={att.name || 'Uploaded reference image'}
                                    referrerPolicy="no-referrer"
                                    className={`w-24 h-24 object-cover rounded-2xl border shadow-sm ${
                                      theme === 'dark' ? 'border-[#37393b]' : 'border-black/10'
                                    }`}
                                  />
                                ))}
                            </div>
                          )}
                          <div
                            className={`px-3.5 py-2.5 rounded-2xl font-sans text-xs sm:text-sm leading-relaxed shadow-sm transition-all ${
                              theme === 'dark'
                                ? 'bg-[#282a2c] text-white'
                                : 'bg-[#d3e3fd] text-[#041e49]'
                            }`}
                          >
                            {message.content}
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {message.image?.imageUrl && (
                            <div
                              className={`rounded-2xl overflow-hidden border shadow-sm ${
                                theme === 'dark'
                                  ? 'border-[#2e2f30] bg-[#1e1f20]'
                                  : 'border-[#e3e3e3] bg-[#f8f9fa]'
                              }`}
                            >
                              <img
                                src={message.image.imageUrl}
                                alt={message.image.prompt || 'Generated image'}
                                referrerPolicy="no-referrer"
                                className="w-full max-w-[340px] h-auto block object-cover"
                                loading="lazy"
                              />
                              <div
                                className={`flex items-center justify-between px-3 py-2 border-t text-[11px] ${
                                  theme === 'dark'
                                    ? 'border-[#2e2f30] text-gray-300'
                                    : 'border-[#e3e3e3] text-[#444746]'
                                }`}
                              >
                                <span className="truncate pr-2 opacity-80">
                                  {message.image.prompt || 'Generated image'}
                                </span>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDownloadGeneratedImage(
                                        message.image!.imageUrl,
                                        message.image!.prompt
                                      )
                                    }
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-medium transition-colors active:scale-95 ${
                                      theme === 'dark'
                                        ? 'bg-[#282a2c] hover:bg-[#37393b] text-white'
                                        : 'bg-[#e9eef6] hover:bg-[#d3e3fd] text-[#041e49]'
                                    }`}
                                    title="Download image"
                                    aria-label="Download generated image"
                                  >
                                    <Download className="w-3 h-3" />
                                    <span>Download</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDeleteGeneratedImage(message.image!.id, message.id)
                                    }
                                    className={`inline-flex items-center justify-center p-1.5 rounded-full transition-colors active:scale-95 ${
                                      theme === 'dark'
                                        ? 'bg-[#282a2c] hover:bg-red-500/20 text-zinc-400 hover:text-red-300'
                                        : 'bg-[#e9eef6] hover:bg-red-100 text-slate-600 hover:text-red-600'
                                    }`}
                                    title="Delete image"
                                    aria-label="Delete generated image"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}

                          {message.content && (
                            <div
                              className={`text-xs sm:text-sm leading-relaxed font-sans ${
                                theme === 'dark' ? 'text-[#e3e3e3]' : 'text-[#1f1f1f]'
                              }`}
                            >
                              {renderMessageContent(message.content)}
                            </div>
                          )}

                          {message.builderProject && (
                            <Suspense fallback={null}>
                              <BuilderPreviewCard
                                project={message.builderProject}
                                theme={theme}
                                onOpenWorkspace={(pid) => setWorkspaceProjectId(pid)}
                                onProjectUpdated={(updated) => {
                                  setCurrentChat((prev) =>
                                    prev
                                      ? {
                                          ...prev,
                                          messages: prev.messages.map((m) =>
                                            m.builderProject?.id === updated.id
                                              ? { ...m, builderProject: updated }
                                              : m
                                          ),
                                        }
                                      : null
                                  );
                                }}
                                onToast={showToast}
                              />
                            </Suspense>
                          )}

                          {message.subjectQuiz && (
                            <Suspense fallback={null}>
                              <ChatQuizCard
                                quiz={message.subjectQuiz}
                                theme={theme}
                                onSaveProgress={(progress) => {
                                  setCurrentChat((prev) =>
                                    prev
                                      ? {
                                          ...prev,
                                          messages: prev.messages.map((m) =>
                                            m.id === message.id && m.subjectQuiz
                                              ? {
                                                  ...m,
                                                  subjectQuiz: {
                                                    ...m.subjectQuiz,
                                                    userAnswers: progress.userAnswers,
                                                    completed: progress.completed,
                                                    score: progress.score,
                                                  },
                                                }
                                              : m
                                          ),
                                        }
                                      : null
                                  );
                                  if (currentChat?.id) {
                                    api
                                      .saveChatQuizProgress(currentChat.id, message.id, progress)
                                      .catch(() => {});
                                  }
                                }}
                                onStartNewQuiz={(nextPrompt) => handleSendMessage(nextPrompt)}
                              />
                            </Suspense>
                          )}

                          {message.responseTiming && (
                            <CompletedResponseTimeline
                              timing={message.responseTiming}
                              theme={theme}
                            />
                          )}

                            {/* Emoji Reactions & Actions */}
                            <div className="space-y-1.5 pt-1">
                              {/* Active Reaction Chips */}
                              {message.reactions && message.reactions.length > 0 && (
                                <div className="flex flex-wrap gap-1 items-center">
                                  {message.reactions.map((emoji, rIdx) => (
                                    <button
                                      key={rIdx}
                                      onClick={() => toggleReaction(message.id, emoji)}
                                      className={`px-2 py-0.5 rounded-full text-xs border flex items-center gap-1 transition-all active:scale-95 ${
                                        theme === 'dark'
                                          ? 'bg-[#282a2c] border-[#3e4042] text-white hover:bg-[#323436]'
                                          : 'bg-white border-[#d3e3fd] text-[#1f1f1f] shadow-xs hover:bg-gray-50'
                                      }`}
                                    >
                                      <span>{emoji}</span>
                                    </button>
                                  ))}
                                </div>
                              )}

                              {/* Action Bar & Reaction Picker */}
                              <div
                                className={`flex items-center gap-1 flex-wrap ${
                                  theme === 'dark' ? 'text-gray-400' : 'text-[#5f6368]'
                                }`}
                              >
                                <button
                                  onClick={() => toggleSpeech(message.id, message.content)}
                                  className={`p-1.5 rounded-full transition-colors ${
                                    isSpeaking
                                      ? 'text-[#4A88F7] bg-[#4A88F7]/20 animate-pulse'
                                      : theme === 'dark'
                                      ? 'hover:text-white hover:bg-white/5'
                                      : 'hover:text-[#1f1f1f] hover:bg-gray-100'
                                  }`}
                                  title="Listen"
                                >
                                  {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                                </button>

                                <button
                                  onClick={() => copyToClipboard(message.content, message.id)}
                                  className={`p-1.5 rounded-full transition-colors ${
                                    theme === 'dark'
                                      ? 'hover:text-white hover:bg-white/5'
                                      : 'hover:text-[#1f1f1f] hover:bg-gray-100'
                                  }`}
                                  title="Copy"
                                >
                                  {copiedId === message.id ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>

                                <button
                                  onClick={() => {
                                    const q = encodeURIComponent(message.content.slice(0, 80));
                                    window.open(`https://www.google.com/search?q=${q}`, '_blank');
                                  }}
                                  className={`p-1.5 rounded-full transition-colors ${
                                    theme === 'dark'
                                      ? 'hover:text-white hover:bg-white/5'
                                      : 'hover:text-[#1f1f1f] hover:bg-gray-100'
                                  }`}
                                  title="Search Google"
                                >
                                  <GoogleGIcon className="w-3 h-3" />
                                </button>

                                {/* Quick Emoji Reaction Picker Buttons */}
                                <div className="flex items-center gap-0.5 ml-1 pl-1 border-l border-white/10">
                                  {['👍', '❤️', '🔥', '💡', '🎉'].map((emoji) => {
                                    const hasReacted = message.reactions?.includes(emoji);
                                    return (
                                      <button
                                        key={emoji}
                                        onClick={() => toggleReaction(message.id, emoji)}
                                        className={`px-1.5 py-0.5 rounded-lg text-xs transition-transform active:scale-95 ${
                                          hasReacted
                                            ? 'bg-purple-500/20 text-purple-300 scale-110'
                                            : theme === 'dark'
                                            ? 'hover:bg-white/10 text-gray-400 hover:text-white'
                                            : 'hover:bg-gray-200 text-gray-600'
                                        }`}
                                        title={`React ${emoji}`}
                                      >
                                        {emoji}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Subtle Thinking Animation Bubble & Live Streaming Indicator below User's Last Message */}
              {isStreaming && (
                <div className="flex gap-2.5 justify-start animate-message-enter">
                  <div className="shrink-0 mt-0.5">
                    <BlackOrbBot size={26} state="thinking" showShadow={false} />
                  </div>
                  <div className="max-w-[92%] w-full space-y-1.5">
                    {generationMode === 'builder' ? (
                      <BuilderLiveProgress
                        stages={builderStages}
                        logs={builderLogs}
                        projectType={builderProjectType}
                        isEditing={builderIsEditing}
                        theme={theme}
                      />
                    ) : streamingContent ? (
                      <div
                        className={`text-xs sm:text-sm leading-relaxed font-sans ${
                          theme === 'dark' ? 'text-[#e3e3e3]' : 'text-[#1f1f1f]'
                        }`}
                      >
                        {renderMessageContent(streamingContent)}
                      </div>
                    ) : (
                      <div
                        role="status"
                        aria-live="polite"
                        className={`inline-flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl rounded-tl-md border shadow-xs transition-colors ${
                          theme === 'dark'
                            ? 'bg-[#1e1f20]/95 border-[#2e2f30] text-gray-200'
                            : 'bg-[#f4f6fa] border-black/[0.06] text-[#3c4043]'
                        }`}
                      >
                        <div className="inline-flex flex-row items-center gap-1.5 shrink-0" aria-hidden="true">
                          <span className="w-1.5 h-1.5 rounded-full gemi-think-dot animate-gemi-think-dot-1" />
                          <span className="w-1.5 h-1.5 rounded-full gemi-think-dot animate-gemi-think-dot-2" />
                          <span className="w-1.5 h-1.5 rounded-full gemi-think-dot animate-gemi-think-dot-3" />
                        </div>
                        <span className="text-xs font-medium tracking-tight animate-gemi-think-text">
                          {generationMode === 'image'
                            ? 'Generating image...'
                            : generationMode === 'quiz'
                            ? 'Gemi AI is preparing your quiz...'
                            : 'Gemi AI is thinking...'}
                        </span>
                      </div>
                    )}
                    {generationStartMs !== null && (
                      <LiveResponseTimer
                        startTimeMs={generationStartMs}
                        firstTokenMs={liveFirstTokenMs}
                        mode={generationMode}
                        theme={theme}
                      />
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </main>

        {/* MOBILE FLOATING SINGLE-PILL INPUT CAPSULE (Matches reference screenshot) */}
        <div className="px-3.5 pt-1.5 pb-[max(12px,env(safe-area-inset-bottom))] shrink-0 z-20 relative">
          {/* Active Mode & Attachment Chips above Capsule */}
          {(fileAttachments.length > 0 || enableWebSearch || enableDeepThink) && (
            <div className="flex flex-wrap gap-1.5 mb-2 px-1">
              {enableWebSearch && (
                <button
                  type="button"
                  onClick={() => setEnableWebSearch(false)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#4A88F7]/15 text-[#4A88F7] border border-[#4A88F7]/30"
                >
                  <Globe className="w-3 h-3" />
                  <span>Web Search</span>
                  <X className="w-3 h-3 ml-0.5" />
                </button>
              )}
              {enableDeepThink && (
                <button
                  type="button"
                  onClick={() => setEnableDeepThink(false)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#B865D6]/15 text-[#B865D6] border border-[#B865D6]/30"
                >
                  <BrainCircuit className="w-3 h-3" />
                  <span>Deep Think</span>
                  <X className="w-3 h-3 ml-0.5" />
                </button>
              )}
              {fileAttachments.map((file, idx) => (
                <div
                  key={file.id}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] ${
                    theme === 'dark' ? 'bg-[#282a2c] text-white' : 'bg-[#e9eef6] text-[#041e49]'
                  }`}
                >
                  {file.isImage && file.dataUrl ? (
                    <img
                      src={file.dataUrl}
                      alt={file.name}
                      referrerPolicy="no-referrer"
                      className="w-4 h-4 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <FileText className="w-3 h-3 text-[#4A88F7]" />
                  )}
                  <span className="truncate max-w-[120px]">{file.name}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${file.name}`}
                    onClick={() => setFileAttachments((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <X className="w-3 h-3 text-gray-400" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* + Actions Menu Popover */}
          {actionsMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setActionsMenuOpen(false)}
              />
              <div
                className={`absolute left-3.5 bottom-[74px] w-60 rounded-3xl p-2 shadow-2xl border z-40 space-y-1 animate-in fade-in zoom-in-95 duration-150 ${
                  theme === 'dark'
                    ? 'bg-[#1e1f20]/95 border-[#2e2f30] text-slate-200'
                    : 'bg-white/95 border-black/[0.08] text-[#1f1f1f]'
                } backdrop-blur-xl`}
              >
                <button
                  type="button"
                  onClick={() => {
                    fileInputRef.current?.click();
                    setActionsMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-xs font-semibold text-left transition-colors ${
                    theme === 'dark' ? 'hover:bg-white/5' : 'hover:bg-slate-100'
                  }`}
                >
                  <ImageIcon className="w-4 h-4 text-[#4A88F7]" />
                  <span>Upload photo or file</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEnableWebSearch(!enableWebSearch);
                    setActionsMenuOpen(false);
                    showToast(!enableWebSearch ? 'Web Search active' : 'Web Search off');
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-xs font-semibold text-left transition-colors ${
                    enableWebSearch
                      ? 'bg-[#4A88F7]/15 text-[#4A88F7]'
                      : theme === 'dark'
                      ? 'hover:bg-white/5'
                      : 'hover:bg-slate-100'
                  }`}
                >
                  <Globe className="w-4 h-4 text-emerald-500" />
                  <span>{enableWebSearch ? 'Web Search: On' : 'Web Search'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEnableDeepThink(!enableDeepThink);
                    setActionsMenuOpen(false);
                    showToast(!enableDeepThink ? 'Deep Think active' : 'Standard mode active');
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-xs font-semibold text-left transition-colors ${
                    enableDeepThink
                      ? 'bg-[#B865D6]/15 text-[#B865D6]'
                      : theme === 'dark'
                      ? 'hover:bg-white/5'
                      : 'hover:bg-slate-100'
                  }`}
                >
                  <BrainCircuit className="w-4 h-4 text-[#B865D6]" />
                  <span>{enableDeepThink ? 'Deep Think: On' : 'Deep Think'}</span>
                </button>
              </div>
            </>
          )}

          {/* Sleek Floating Pill Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            {...({
              toolname: 'ask_gemi_ai',
              tooldescription: 'Send a prompt, question, coding task, or quiz request to Gemi AI.',
            } as Record<string, string>)}
            className={`rounded-[30px] border px-2 py-1.5 flex items-end gap-1.5 transition-all ${
              theme === 'dark'
                ? 'bg-[#1e1f20]/95 border-[#2e2f30] shadow-lg focus-within:border-[#4A88F7]/60'
                : 'bg-[#f4f4f5]/95 border-black/[0.06] shadow-[0_2px_14px_rgba(0,0,0,0.05)] focus-within:border-black/15'
            } backdrop-blur-xl`}
          >
            {/* Left + Button */}
            <button
              type="button"
              onClick={() => setActionsMenuOpen(!actionsMenuOpen)}
              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 active:scale-90 transition-all mb-0.5 ${
                theme === 'dark'
                  ? 'text-gray-200 hover:bg-white/10'
                  : 'text-[#1f1f1f] hover:bg-black/5'
              }`}
              title="Add files or tools"
              aria-label="Add attachment or tools"
            >
              <Plus className="w-5 h-5 stroke-[2]" />
            </button>

            {/* Center Input */}
            <textarea
              ref={textareaRef}
              name="prompt"
              value={inputPrompt}
              onChange={handleInputChange}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
              rows={1}
              placeholder="Ask Gemi AI"
              aria-label="Ask Gemi AI"
              {...({
                toolparamdescription: 'The question, coding prompt, or subject request to send to Gemi AI.',
              } as Record<string, string>)}
              className={`flex-1 bg-transparent py-2 px-1 text-[15.5px] font-medium leading-snug outline-none resize-none max-h-32 min-h-[38px] ${
                theme === 'dark'
                  ? 'text-white placeholder:text-gray-400 placeholder:font-semibold'
                  : 'text-[#1f1f1f] placeholder:text-[#1f1f1f]/80 placeholder:font-semibold'
              }`}
            />

            {/* Right Mic + Blue Circular Soundwave / Send Button */}
            <div className="flex items-center gap-1 shrink-0 mb-0.5">
              <button
                type="button"
                onClick={toggleListening}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-all active:scale-90 ${
                  isListening
                    ? 'bg-red-500/20 text-red-500 animate-pulse'
                    : theme === 'dark'
                    ? 'text-gray-200 hover:bg-white/10'
                    : 'text-[#1f1f1f] hover:bg-black/5'
                }`}
                title="Voice dictation"
                aria-label="Voice dictation"
              >
                {isListening ? <MicOff className="w-[19px] h-[19px]" /> : <Mic className="w-[19px] h-[19px] stroke-[2]" />}
              </button>

              {inputPrompt.trim() || fileAttachments.length > 0 ? (
                <button
                  type="submit"
                  disabled={isStreaming}
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition-all active:scale-90 shadow-md ${
                    isStreaming
                      ? 'bg-gray-400 text-white cursor-not-allowed opacity-60'
                      : 'bg-gradient-to-tr from-[#4A88F7] to-[#B865D6] text-white'
                  }`}
                  title="Send"
                  aria-label="Send message"
                >
                  {isStreaming ? (
                    <Send className="w-4 h-4 fill-current animate-pulse" />
                  ) : (
                    <ArrowUp className="w-[18px] h-[18px] stroke-[2.5]" />
                  )}
                </button>
              ) : (
                /* Iconic Blue Circular Voice Waveform Button (Matches reference image) */
                <button
                  type="button"
                  onClick={() => setVoiceOverlayOpen(true)}
                  className="w-9 h-9 rounded-full bg-[#1a56db] hover:bg-[#1e40af] text-white flex items-center justify-center shadow-md shadow-[#1a56db]/30 active:scale-90 transition-all"
                  title="Gemi Live Voice"
                  aria-label="Open voice mode"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    className="w-[18px] h-[18px]"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  >
                    <line x1="6" y1="9" x2="6" y2="15" />
                    <line x1="10" y1="5.5" x2="10" y2="18.5" />
                    <line x1="14" y1="7.5" x2="14" y2="16.5" />
                    <line x1="18" y1="10" x2="18" y2="14" />
                  </svg>
                </button>
              )}
            </div>
          </form>
        </div>
      </div>

      <Suspense fallback={null}>
        {/* Live Preview Modal */}
        {htmlPreviewModalOpen && (
          <LiveHtmlPreviewModal
            isOpen={htmlPreviewModalOpen}
            onClose={() => setHtmlPreviewModalOpen(false)}
            htmlCode={previewHtmlCode}
            title="Gemi AI Mobile Code Preview"
          />
        )}

        {/* Voice Mode Modal */}
        {voiceOverlayOpen && (
          <VoiceDialogueModal
            isOpen={voiceOverlayOpen}
            onClose={() => {
              setVoiceOverlayOpen(false);
              setVoiceInitialPrompt(undefined);
            }}
            wakeWord={wakeWord}
            wakeWordEnabled={wakeWordEnabled}
            initialPrompt={voiceInitialPrompt}
            onOpenWakeWordSettings={() => {
              setVoiceOverlayOpen(false);
              setVoiceInitialPrompt(undefined);
              setVoiceSettingsOpen(true);
            }}
          />
        )}

        {/* Voice & Wake Word Settings Modal */}
        {voiceSettingsOpen && (
          <VoiceSettingsModal
            isOpen={voiceSettingsOpen}
            onClose={() => setVoiceSettingsOpen(false)}
            theme={theme}
            wakeWord={wakeWord}
            wakeWordEnabled={wakeWordEnabled}
            listenerStatus={wakeListenerStatus}
            isSpeechSupported={isWakeWordSupported}
            onSave={handleSaveWakeWordSettings}
          />
        )}

        {/* App Download / APK Modal */}
        {appDownloadModalOpen && (
          <AppDownloadModal
            isOpen={appDownloadModalOpen}
            onClose={() => setAppDownloadModalOpen(false)}
            theme={theme}
          />
        )}

        {/* Dedicated AI Partners Showcase */}
        {partnersShowcaseOpen && (
          <AIPartnersShowcase
            isOpen={partnersShowcaseOpen}
            onClose={() => setPartnersShowcaseOpen(false)}
            theme={theme}
          />
        )}

        {/* Protected Admin AI Partners Management Panel */}
        {adminPartnersOpen && (
          <AdminPartnersPanel
            isOpen={adminPartnersOpen}
            onClose={() => setAdminPartnersOpen(false)}
            theme={theme}
          />
        )}

        {/* AI App & Game Builder Project Workspace Modal */}
        {workspaceProjectId && (
          <BuilderWorkspaceModal
            projectId={workspaceProjectId}
            isOpen={Boolean(workspaceProjectId)}
            onClose={() => setWorkspaceProjectId(null)}
            theme={theme}
            onProjectChanged={(updated) => {
              setCurrentChat((prev) =>
                prev
                  ? {
                      ...prev,
                      messages: prev.messages.map((m) =>
                        m.builderProject?.id === updated.id
                          ? { ...m, builderProject: updated }
                          : m
                      ),
                    }
                  : null
              );
            }}
            onToast={showToast}
          />
        )}
      </Suspense>
    </div>
  );
};
