import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../services/api.js';
import type { ChatSession, ChatMessage } from '../types/index.js';
import { voiceInput, type MicState } from '../services/voiceInputManager.js';
import { type KiroAIState } from './KiroCore3D.js';
import { BlackOrbBot } from './BlackOrbBot.js';
import { AmbientGeminiBackground } from './AmbientGeminiBackground.js';
import {
  Send,
  Plus,
  Paperclip,
  Mic,
  MicOff,
  Volume2,
  Copy,
  Check,
  RotateCcw,
  Sparkles,
  Globe,
  Trash2,
  AlertCircle,
  ExternalLink,
  Clock,
  X,
  MessageSquare,
  ChevronDown,
  FileText,
  SquarePen,
  MoreHorizontal,
  Square,
  ArrowUp,
  Brain,
  SlidersHorizontal,
  Image as ImageIcon,
  Video,
  Music,
  Home,
  CheckCircle2,
  Layout,
  Coins,
  Crown,
} from 'lucide-react';

interface MobileChatViewProps {
  currentModel: string;
  onSwitchModel: (model: string) => void;
  onNavigate?: (tab: string) => void;
}

interface AttachedFile {
  name: string;
  size: number;
  type: string;
  content: string;
}

// Formatted message content for clean reading & code block rendering
const FormattedMessage: React.FC<{ content: string }> = ({ content }) => {
  const parts = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-3 leading-relaxed text-slate-800 text-[15px] sm:text-base">
      {parts.map((part, idx) => {
        if (part.startsWith('```') && part.endsWith('```')) {
          const lines = part.slice(3, -3).trim().split('\n');
          const lang = lines[0].match(/^[a-z0-9_-]+/i) ? lines[0].trim() : '';
          const code = lang ? lines.slice(1).join('\n') : lines.join('\n');
          return (
            <div
              key={idx}
              className="my-3 rounded-2xl overflow-hidden border border-black/10 bg-slate-900 text-slate-100 shadow-md"
            >
              <div className="flex items-center justify-between px-3.5 py-1.5 bg-slate-800/90 border-b border-white/10 text-xs font-mono text-slate-400">
                <span className="font-semibold text-slate-300">{lang || 'code'}</span>
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(code)}
                  className="hover:text-white flex items-center gap-1 text-[11px] font-sans active:scale-95 transition-transform"
                >
                  <Copy className="w-3 h-3" />
                  <span>Copy</span>
                </button>
              </div>
              <pre className="p-3.5 text-xs font-mono text-cyan-200 overflow-x-auto selection:bg-cyan-500/30">
                <code>{code}</code>
              </pre>
            </div>
          );
        }

        return (
          <div key={idx} className="whitespace-pre-wrap select-text break-words">
            {part}
          </div>
        );
      })}
    </div>
  );
};

export const MobileChatView: React.FC<MobileChatViewProps> = ({
  currentModel,
  onSwitchModel,
  onNavigate,
}) => {
  const { user, userUsage, openSubscriptionModal, subscription, refreshUsage } = useAuth();
  const [chats, setChats] = useState<ChatSession[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [menuDrawerOpen, setMenuDrawerOpen] = useState(false);
  const [modelDropdownOpen, setModelDropdownOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [attachmentMenuOpen, setAttachmentMenuOpen] = useState(false);
  const [inputMessage, setInputMessage] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiState, setAiState] = useState<KiroAIState>('idle');
  const [isResearchMode, setIsResearchMode] = useState(false);
  const [isDeepMode, setIsDeepMode] = useState(false);
  const [attachedFiles, setAttachedFiles] = useState<AttachedFile[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [micState, setMicState] = useState<MicState>('IDLE');
  const [micError, setMicError] = useState<string | null>(null);
  const [isSlowWarning, setIsSlowWarning] = useState(false);
  const [streamingText, setStreamingText] = useState<string>('');
  const [friendlyError, setFriendlyError] = useState<{
    title: string;
    message: string;
    code?: string;
  } | null>(null);
  const [activeSegment, setActiveSegment] = useState<'chat' | 'preview'>('chat');
  const [quizAnswers, setQuizAnswers] = useState<Record<string, Record<string, string>>>({});

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const slowTimerRef = useRef<NodeJS.Timeout | null>(null);
  const timeoutIdRef = useRef<NodeJS.Timeout | null>(null);

  const availableModels = [
    {
      id: 'gemini-3.1-flash-lite',
      displayName: 'KiroAI Flash Lite',
      tag: 'Ultra Fast & High Quota',
    },
    {
      id: 'gemini-4-hydrogen',
      displayName: 'KiroAI Flash',
      tag: 'Fast & Sharp Reasoning',
    },
    {
      id: 'gemini-3.1-pro-preview',
      displayName: 'KiroAI Pro',
      tag: 'Deep Reasoning & Logic',
    },
  ];

  const currentModelObj =
    availableModels.find((m) => m.id === currentModel) || availableModels[0];

  const loadChats = async () => {
    try {
      const data = await api.getChats();
      if (Array.isArray(data)) {
        const validChats = data.filter((c): c is ChatSession => Boolean(c && c.id));
        setChats(validChats);
        if (validChats.length > 0 && !activeChatId && validChats[0]?.id) {
          setActiveChatId(validChats[0].id);
        }
      }
    } catch (err) {
      console.error('Failed to load chats:', err);
    }
  };

  useEffect(() => {
    loadChats();
  }, [user]);

  // Hook up bulletproof VoiceInputManager
  useEffect(() => {
    const unsubState = voiceInput.onStateChange((state) => {
      setMicState(state);
      if (state === 'LISTENING') {
        setAiState('listening');
      } else if (state === 'IDLE' && aiState === 'listening') {
        setAiState('idle');
      }
    });

    const unsubTranscript = voiceInput.onTranscript((text) => {
      setInputMessage((prev) => {
        // Append or replace smoothly
        return text;
      });
      setMicError(null);
    });

    const unsubError = voiceInput.onError((err) => {
      if (err.type === 'permission_denied') {
        setMicError('Microphone permission is required for voice input.');
      } else {
        setMicError(err.message);
      }
      setAiState('idle');
    });

    return () => {
      unsubState();
      unsubTranscript();
      unsubError();
      voiceInput.stop();
      if (abortControllerRef.current) abortControllerRef.current.abort();
      if (slowTimerRef.current) clearTimeout(slowTimerRef.current);
      if (timeoutIdRef.current) clearTimeout(timeoutIdRef.current);
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: isGenerating ? 'auto' : 'smooth' });
  }, [chats, activeChatId, isGenerating, friendlyError, isSlowWarning, streamingText]);

  // Dynamic textarea sizing
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 130)}px`;
    }
  }, [inputMessage]);

  const activeChat = (chats || []).find((c) => Boolean(c && c.id === activeChatId));

  const handleNewChat = async () => {
    try {
      const newChat = await api.createChat('New Conversation');
      if (newChat && newChat.id) {
        setChats((prev) => [newChat, ...(prev || []).filter(Boolean)]);
        setActiveChatId(newChat.id);
        setFriendlyError(null);
        setStreamingText('');
        setInputMessage('');
        setAttachedFiles([]);
        setMenuDrawerOpen(false);
        setMoreMenuOpen(false);
      }
    } catch (err) {
      console.error('Failed to create chat:', err);
    }
  };

  const handleDeleteChat = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.deleteChat(id);
      setChats((prev) => prev.filter((c) => c.id !== id));
      if (activeChatId === id) {
        const remaining = chats.filter((c) => c.id !== id);
        setActiveChatId(remaining[0]?.id || null);
      }
    } catch (err) {
      console.error('Failed to delete chat:', err);
    }
  };

  const handleClearAllChats = async () => {
    if (!window.confirm('Delete all conversations and start fresh?')) return;
    try {
      await api.deleteAllChats();
      setChats([]);
      setActiveChatId(null);
      setMenuDrawerOpen(false);
    } catch (err) {
      console.error('Failed to clear chats:', err);
    }
  };

  const handleClearCurrentChat = async () => {
    if (!activeChatId) return;
    if (!window.confirm('Clear messages in this conversation?')) return;
    try {
      await api.deleteChat(activeChatId);
      setChats((prev) => prev.filter((c) => c.id !== activeChatId));
      setActiveChatId(null);
      setMoreMenuOpen(false);
    } catch (err) {
      console.error('Failed to clear current chat:', err);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const reader = new FileReader();
      reader.onload = () => {
        const content = typeof reader.result === 'string' ? reader.result : '';
        setAttachedFiles((prev) => [
          ...prev,
          {
            name: file.name,
            size: file.size,
            type: file.type || 'text/plain',
            content,
          },
        ]);
      };
      if (file.type.startsWith('image/') || file.type.startsWith('video/') || file.type.startsWith('audio/') || file.type.includes('pdf')) {
        reader.readAsDataURL(file);
      } else {
        reader.readAsText(file);
      }
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
    setAttachmentMenuOpen(false);
  };

  const removeAttachedFile = (index: number) => {
    setAttachedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSendMessage = async (retryContent?: string) => {
    const rawText = (retryContent || inputMessage).trim();
    if (!rawText && attachedFiles.length === 0 && !retryContent) return;

    let textToSend = rawText;
    if (attachedFiles.length > 0 && !retryContent) {
      const fileSummaries = attachedFiles
        .map((f) => `[Attachment: ${f.name} (${Math.round(f.size / 1024)} KB)]`)
        .join(' ');
      textToSend = rawText ? `${rawText}\n\n${fileSummaries}` : `Attached files:\n${fileSummaries}`;
    }

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    if (slowTimerRef.current) clearTimeout(slowTimerRef.current);
    if (timeoutIdRef.current) clearTimeout(timeoutIdRef.current);
    setIsSlowWarning(false);
    setFriendlyError(null);
    setStreamingText('');

    let targetChatId = activeChatId;

    if (!targetChatId) {
      targetChatId = 'chat_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
      const optimisticChat: ChatSession = {
        id: targetChatId,
        userId: user?.id || 'guest',
        title: textToSend.slice(0, 36) || 'New Conversation',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        pinned: false,
        archived: false,
        messages: [],
      };
      setChats((prev) => [optimisticChat, ...(prev || []).filter(Boolean)]);
      setActiveChatId(targetChatId);
    }

    if (!targetChatId) return;

    if (!retryContent) {
      setInputMessage('');
      setAttachedFiles([]);
      if (textareaRef.current) textareaRef.current.style.height = 'auto';
    }

    setIsGenerating(true);
    setAiState('thinking');

    const tempUserMsg: ChatMessage = {
      id: 'msg_user_' + Date.now(),
      role: 'user',
      content: textToSend,
      timestamp: new Date().toISOString(),
      isResearch: isResearchMode,
    };

    setChats((prev) =>
      (prev || []).filter(Boolean).map((c) => {
        if (c && c.id === targetChatId) {
          const msgs = [...(c.messages || []).filter(Boolean)];
          const last = msgs[msgs.length - 1];
          if (!last || last.role !== 'user' || last.content !== textToSend) {
            msgs.push(tempUserMsg);
          }
          return { ...c, messages: msgs };
        }
        return c;
      })
    );

    // 6-second provider lag notice timer
    slowTimerRef.current = setTimeout(() => {
      setIsSlowWarning(true);
    }, 6000);

    // 22-second request timeout guard
    timeoutIdRef.current = setTimeout(() => {
      abortController.abort();
      setIsSlowWarning(false);
      setIsGenerating(false);
      setStreamingText('');
      setAiState('error');
      setFriendlyError({
        title: 'KiroAI is taking longer than usual.',
        message: 'The AI service took longer than expected to respond. Please retry.',
      });
    }, 22000);

    try {
      await api.sendMessageStream(
        targetChatId,
        {
          content: textToSend,
          isResearch: isResearchMode,
          model: currentModel,
          fastMode: !isDeepMode,
          isDeepThink: isDeepMode,
        },
        {
          onFirstToken: () => {
            if (slowTimerRef.current) clearTimeout(slowTimerRef.current);
            setIsSlowWarning(false);
            setAiState('speaking');
          },
          onChunk: (chunkText) => {
            if (slowTimerRef.current) clearTimeout(slowTimerRef.current);
            setIsSlowWarning(false);
            setStreamingText((prev) => prev + chunkText);
          },
          onDone: ({ chat }) => {
            if (timeoutIdRef.current) clearTimeout(timeoutIdRef.current);
            if (slowTimerRef.current) clearTimeout(slowTimerRef.current);
            setIsSlowWarning(false);
            setIsGenerating(false);
            setStreamingText('');
            setAiState('idle');

            setChats((prev) =>
              (prev || []).filter(Boolean).map((c) => (c && c.id === targetChatId ? chat : c))
            );
          },
          onError: () => {
            if (timeoutIdRef.current) clearTimeout(timeoutIdRef.current);
            if (slowTimerRef.current) clearTimeout(slowTimerRef.current);
            setIsSlowWarning(false);
            setIsGenerating(false);
            setStreamingText('');
            setAiState('error');

            setFriendlyError({
              title: 'KiroAI is taking longer than usual.',
              message: 'The AI service is experiencing high demand. Please retry.',
            });
          },
        },
        abortController.signal
      );
    } catch {
      if (timeoutIdRef.current) clearTimeout(timeoutIdRef.current);
      if (slowTimerRef.current) clearTimeout(slowTimerRef.current);
      setIsSlowWarning(false);
      setIsGenerating(false);
      setStreamingText('');

      if (abortController.signal.aborted) {
        setAiState('idle');
        return;
      }

      setAiState('error');
      setFriendlyError({
        title: 'KiroAI is taking longer than usual.',
        message: 'The AI service is experiencing high demand. Please retry.',
      });
    }
  };

  const handleStopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    if (slowTimerRef.current) clearTimeout(slowTimerRef.current);
    if (timeoutIdRef.current) clearTimeout(timeoutIdRef.current);
    setIsGenerating(false);
    setIsSlowWarning(false);
    setStreamingText('');
    setAiState('idle');
  };

  const handleRetry = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    if (slowTimerRef.current) clearTimeout(slowTimerRef.current);
    if (timeoutIdRef.current) clearTimeout(timeoutIdRef.current);
    setIsSlowWarning(false);
    setStreamingText('');
    setFriendlyError(null);

    if (!activeChat || !Array.isArray(activeChat.messages) || activeChat.messages.length === 0) return;
    const lastUserMsg = [...activeChat.messages].reverse().find((m) => Boolean(m && m.role === 'user'));
    if (lastUserMsg && lastUserMsg.content) {
      handleSendMessage(lastUserMsg.content);
    }
  };

  const handleModelSwitch = (newModel?: string) => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    if (slowTimerRef.current) clearTimeout(slowTimerRef.current);
    if (timeoutIdRef.current) clearTimeout(timeoutIdRef.current);
    setIsSlowWarning(false);
    setStreamingText('');

    const targetModel =
      newModel ||
      (currentModel === 'gemini-3.1-flash-lite'
        ? 'gemini-4-hydrogen'
        : currentModel === 'gemini-4-hydrogen'
        ? 'gemini-3.1-pro-preview'
        : 'gemini-3.1-flash-lite');

    onSwitchModel(targetModel);
    setFriendlyError(null);
    setAiState('idle');
    setModelDropdownOpen(false);
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSpeak = (text: string, id: string) => {
    if ('speechSynthesis' in window) {
      if (speakingMsgId === id) {
        window.speechSynthesis.cancel();
        setSpeakingMsgId(null);
        setAiState('idle');
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.05;
      setAiState('speaking');
      utterance.onend = () => {
        setSpeakingMsgId(null);
        setAiState('idle');
      };
      utterance.onerror = () => {
        setSpeakingMsgId(null);
        setAiState('idle');
      };
      setSpeakingMsgId(id);
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleMicToggle = async () => {
    setMicError(null);
    if (micState === 'LISTENING') {
      voiceInput.stop();
    } else {
      await voiceInput.start();
    }
  };

  return (
    <div className="flex flex-col h-[100dvh] w-full relative overflow-hidden select-none">
      {/* 1. Dynamic Continuously Shifting Pastel Ambient Background */}
      <AmbientGeminiBackground state={aiState} />

      {/* 2. Top Navigation Bar (Clean Gemini/ChatGPT Mobile Style) */}
      <header className="relative z-30 px-4 pt-3 pb-2 flex items-center justify-between w-full max-w-4xl mx-auto shrink-0">
        {/* Left: Circular Menu Button (Two horizontal bars) */}
        <button
          onClick={() => setMenuDrawerOpen(true)}
          className="w-11 h-11 rounded-full bg-white/95 shadow-sm border border-black/5 hover:bg-white text-slate-800 flex flex-col items-center justify-center gap-1.5 active:scale-95 transition-all"
          title="Open Menu"
        >
          <span className="w-4 h-[2px] bg-slate-800 rounded-full" />
          <span className="w-4 h-[2px] bg-slate-800 rounded-full" />
        </button>

        {/* Center: Model Selector Pill */}
        <div className="relative">
          <button
            onClick={() => setModelDropdownOpen(!modelDropdownOpen)}
            className="flex items-center gap-1.5 py-1.5 px-3 rounded-full hover:bg-black/5 active:scale-95 text-slate-900 font-semibold text-base tracking-tight transition-all"
          >
            <span>{currentModelObj.displayName}</span>
            <ChevronDown className="w-4 h-4 text-slate-600" />
          </button>

          {/* Model Selector Dropdown Popover */}
          {modelDropdownOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setModelDropdownOpen(false)}
              />
              <div className="absolute left-1/2 -translate-x-1/2 top-11 w-64 rounded-3xl bg-white/95 backdrop-blur-xl border border-black/5 shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                <span className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Select AI Model
                </span>
                {availableModels.map((m) => {
                  const isSelected = currentModel === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => handleModelSwitch(m.id)}
                      className={`w-full flex items-center justify-between p-2.5 rounded-2xl text-left text-xs transition-colors ${
                        isSelected
                          ? 'bg-slate-100 text-slate-900 font-bold'
                          : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <div>
                        <span className="block font-semibold text-slate-900">{m.displayName}</span>
                        <span className="text-[10px] text-slate-500 block font-normal">{m.tag}</span>
                      </div>
                      {isSelected && <CheckCircle2 className="w-4 h-4 text-slate-900 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Right: Credit Pill + Pill with New Chat (Edit Icon) + More Options (...) */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => openSubscriptionModal('credits')}
            className="bg-white/95 shadow-sm border border-black/5 hover:border-amber-300 rounded-full py-1.5 px-2.5 flex items-center gap-1 text-xs font-bold text-amber-600 hover:text-amber-700 active:scale-95 transition-all"
            title="AI Credits Balance (Click to recharge or manage plan)"
          >
            <Coins className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
            <span className="text-[11px] font-black tracking-tight">
              {(userUsage?.credits?.remaining ?? 1000).toLocaleString()}
            </span>
          </button>

          <div className="bg-white/95 shadow-sm border border-black/5 rounded-full py-1.5 px-3 flex items-center gap-3">
            {/* New Conversation Button */}
            <button
              onClick={handleNewChat}
              className="text-slate-700 hover:text-black active:scale-95 transition-all p-1"
              title="New Chat"
            >
              <SquarePen className="w-4 h-4" />
            </button>

            {/* More Menu Dropdown Toggle */}
            <div className="relative">
              <button
                onClick={() => setMoreMenuOpen(!moreMenuOpen)}
                className="text-slate-700 hover:text-black active:scale-95 transition-all p-1"
                title="More Options"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {/* More Menu Dropdown */}
              {moreMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setMoreMenuOpen(false)}
                  />
                  <div className="absolute right-0 top-9 w-56 rounded-3xl bg-white/95 backdrop-blur-xl border border-black/5 shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150 space-y-1">
                    <button
                      onClick={() => {
                        setMoreMenuOpen(false);
                        openSubscriptionModal('plans');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-2xl text-xs font-semibold text-slate-700 hover:bg-slate-50 text-left transition-colors"
                    >
                      <Crown className="w-4 h-4 text-cyan-600" />
                      <span>Subscription & Credits</span>
                    </button>
                    <button
                      onClick={() => {
                        setIsResearchMode(!isResearchMode);
                        setMoreMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-2xl text-xs font-semibold text-left transition-colors ${
                        isResearchMode ? 'bg-emerald-50 text-emerald-700' : 'hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <Globe className="w-4 h-4 text-emerald-500" />
                      <span>{isResearchMode ? 'Web Search: On' : 'Web Search Citations'}</span>
                    </button>

                    <button
                      onClick={() => {
                        setIsDeepMode(!isDeepMode);
                        setMoreMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-2xl text-xs font-semibold text-left transition-colors ${
                        isDeepMode ? 'bg-purple-50 text-purple-700' : 'hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <Brain className="w-4 h-4 text-purple-500" />
                      <span>{isDeepMode ? 'Deep Mode: On' : 'Deep Thinking'}</span>
                    </button>

                    {onNavigate && (
                      <button
                        onClick={() => {
                          onNavigate('voice');
                          setMoreMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-2xl text-xs font-semibold text-slate-700 hover:bg-slate-50 text-left transition-colors"
                      >
                        <Mic className="w-4 h-4 text-cyan-600" />
                        <span>Voice Dialogue Studio</span>
                      </button>
                    )}

                    {activeChat && activeChat.messages.length > 0 && (
                      <button
                        onClick={handleClearCurrentChat}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-2xl text-xs font-semibold text-rose-600 hover:bg-rose-50 text-left transition-colors"
                      >
                        <Trash2 className="w-4 h-4 text-rose-500" />
                        <span>Clear Messages</span>
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* 3. Left Slide-Over Menu Drawer */}
      {menuDrawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
            onClick={() => setMenuDrawerOpen(false)}
          />
          <div className="relative w-4/5 max-w-xs bg-white h-full p-5 flex flex-col justify-between shadow-2xl animate-in slide-in-from-left duration-250 z-50">
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h3 className="font-extrabold text-base tracking-tight text-slate-900">
                    CAS + KIRO AI
                  </h3>
                  <span className="text-[10px] font-bold text-slate-700 block tracking-tight">
                    CAS: Chandan AI Studio • Kiro: AI Bot
                  </span>
                  <span className="text-[10px] text-sky-600 font-semibold block">
                    Founder: Chandan Shanbhag • 100% Free for All
                  </span>
                </div>
                <button
                  onClick={() => setMenuDrawerOpen(false)}
                  className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500 hover:text-black"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Start New Conversation Button */}
              <button
                onClick={handleNewChat}
                className="w-full py-3 px-4 rounded-2xl bg-slate-900 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-slate-900/10 active:scale-95 transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>Start New Conversation</span>
              </button>

              {/* Quick Hub Navigation */}
              {onNavigate && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    onClick={() => {
                      onNavigate('home');
                      setMenuDrawerOpen(false);
                    }}
                    className="p-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold flex items-center gap-2 transition-colors"
                  >
                    <Home className="w-4 h-4 text-slate-500" />
                    <span>Home</span>
                  </button>

                  <button
                    onClick={() => {
                      onNavigate('voice');
                      setMenuDrawerOpen(false);
                    }}
                    className="p-2.5 rounded-2xl bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-semibold flex items-center gap-2 transition-colors"
                  >
                    <Mic className="w-4 h-4 text-purple-600" />
                    <span>Voice</span>
                  </button>

                  <button
                    onClick={() => {
                      onNavigate('create');
                      setMenuDrawerOpen(false);
                    }}
                    className="p-2.5 rounded-2xl bg-pink-50 hover:bg-pink-100 text-pink-700 text-xs font-semibold flex items-center gap-2 transition-colors"
                  >
                    <ImageIcon className="w-4 h-4 text-pink-600" />
                    <span>Image Gen</span>
                  </button>

                  <button
                    onClick={() => {
                      onNavigate('tools');
                      setMenuDrawerOpen(false);
                    }}
                    className="p-2.5 rounded-2xl bg-cyan-50 hover:bg-cyan-100 text-cyan-700 text-xs font-semibold flex items-center gap-2 transition-colors"
                  >
                    <SlidersHorizontal className="w-4 h-4 text-cyan-600" />
                    <span>Tools</span>
                  </button>
                </div>
              )}

              {/* Past Chats List */}
              <div className="pt-2">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2 px-1">
                  Recent Conversations ({chats.length})
                </span>

                <div className="space-y-1 max-h-[42vh] overflow-y-auto pr-1">
                  {chats.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-6">No previous chats yet.</p>
                  ) : (
                    chats.map((c) => {
                      const isActive = c.id === activeChatId;
                      return (
                        <div
                          key={c.id}
                          onClick={() => {
                            setActiveChatId(c.id);
                            setMenuDrawerOpen(false);
                            setFriendlyError(null);
                          }}
                          className={`group p-2.5 rounded-2xl text-xs flex items-center justify-between cursor-pointer transition-colors ${
                            isActive
                              ? 'bg-slate-100 text-slate-900 font-bold'
                              : 'hover:bg-slate-50 text-slate-600'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate mr-2">
                            <MessageSquare className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                            <span className="truncate">{c.title || 'Conversation'}</span>
                          </div>
                          <button
                            onClick={(e) => handleDeleteChat(c.id, e)}
                            className="opacity-0 group-hover:opacity-100 p-1 hover:text-rose-500 rounded transition-opacity"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-slate-100 space-y-2">
              {chats.length > 0 && (
                <button
                  onClick={handleClearAllChats}
                  className="w-full py-1.5 px-3 rounded-xl hover:bg-rose-50 text-slate-400 hover:text-rose-600 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear All History</span>
                </button>
              )}
              <div className="text-center pt-1 space-y-0.5">
                <span className="text-[11px] font-bold text-slate-800 block tracking-tight">
                  CAS AI + KIRO AI
                </span>
                <span className="text-[10px] text-sky-600 font-semibold block">
                  Same Company & Unified Management
                </span>
                <span className="text-[9px] text-slate-500 block font-medium">
                  Founder: Chandan Shanbhag • 100% Free for All
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. Large Clean Conversation Area or Live Preview (Segmented) */}
      {activeSegment === 'preview' ? (
        <div className="flex-1 overflow-y-auto px-4 py-4 max-w-3xl mx-auto w-full relative z-10 animate-in fade-in duration-200">
          <div className="bg-white/95 backdrop-blur-2xl rounded-3xl p-5 shadow-xl shadow-black/5 border border-black/5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <h3 className="font-extrabold text-sm text-slate-900 tracking-tight">Interactive Live Preview</h3>
              </div>
              <span className="text-[10px] font-bold text-sky-700 bg-sky-50 px-2.5 py-1 rounded-full uppercase tracking-wider">
                Output Studio
              </span>
            </div>

            {activeChat?.messages && activeChat.messages.length > 0 ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-slate-50/90 border border-black/5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Generated Response Content
                    </span>
                    <button
                      onClick={() => {
                        const msgs = activeChat.messages || [];
                        const lastAssistant = [...msgs].reverse().find((m) => m.role === 'assistant');
                        const text = lastAssistant?.content || '';
                        navigator.clipboard.writeText(text);
                        setCopiedId('preview_copied');
                        setTimeout(() => setCopiedId(null), 2000);
                      }}
                      className="text-xs font-semibold text-sky-600 hover:text-sky-800 flex items-center gap-1 active:scale-95 transition-all"
                    >
                      {copiedId === 'preview_copied' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-600 font-bold">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div className="text-slate-800 text-sm leading-relaxed whitespace-pre-wrap select-text max-h-[50vh] overflow-y-auto">
                    {(() => {
                      const msgs = activeChat.messages || [];
                      const lastAssistant = [...msgs].reverse().find((m) => m.role === 'assistant');
                      return lastAssistant?.content || 'No assistant response generated yet.';
                    })()}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    onClick={() => onNavigate?.('create')}
                    className="py-3 px-4 rounded-2xl bg-slate-900 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-slate-900/10 active:scale-95 transition-all"
                  >
                    <Sparkles className="w-4 h-4 text-cyan-400" />
                    <span>Open AI Hub</span>
                  </button>
                  <button
                    onClick={() => setActiveSegment('chat')}
                    className="py-3 px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center justify-center gap-2 active:scale-95 transition-all"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>Back to Chat</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="py-14 text-center space-y-3">
                <div className="w-14 h-14 rounded-3xl bg-slate-100 flex items-center justify-center mx-auto text-slate-500">
                  <Layout className="w-7 h-7" />
                </div>
                <h4 className="font-bold text-slate-900 text-base">No Preview Content Yet</h4>
                <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                  Send a message or creative prompt below to generate code, ideas, images, or music and see the interactive preview here.
                </p>
                <div className="pt-2">
                  <button
                    onClick={() => setActiveSegment('chat')}
                    className="py-2.5 px-5 rounded-full bg-slate-900 text-white font-bold text-xs inline-flex items-center gap-2 active:scale-95 transition-all shadow-md shadow-slate-900/10"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>Open Chat</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
      <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-6 relative z-10 scroll-smooth max-w-3xl mx-auto w-full">
        {!activeChat || activeChat.messages.length === 0 ? (
          /* Empty State: Centered 3D Gyroscope Visual from Video 2 */
          <div className="h-full min-h-[50vh] flex flex-col items-center justify-center text-center p-4 space-y-5 animate-in fade-in duration-300">
            {/* Floating Glossy Black AI Orb Bot */}
            <div className="transform hover:scale-105 transition-transform duration-500">
              <BlackOrbBot state={aiState} size={120} showShadow={true} />
            </div>

            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900/5 border border-slate-900/10 mb-0.5">
                <span className="text-[11px] font-bold text-slate-900 tracking-tight">CAS + KIRO AI</span>
                <span className="text-[10px] text-slate-400">•</span>
                <span className="text-[10px] font-semibold text-sky-700">Same Company & Unified Management</span>
              </div>
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight">CAS + KiroAI</h2>
              <p className="text-xs font-semibold text-slate-700">
                Chandan AI Studio (CAS) • Kiro: Flagship AI Bot
              </p>
              <p className="text-xs font-medium text-sky-600">
                Founder: Chandan Shanbhag • Free for All
              </p>
              <p className="text-xs text-slate-400 max-w-xs mx-auto pt-0.5">
                Lightning-fast chat, image, video, and music generation.
              </p>
            </div>

            {/* Clean Prompt Starter Pills */}
            <div className="flex flex-wrap items-center justify-center gap-2 max-w-md pt-2">
              {[
                'Explain quantum computing simply',
                'Write a fast TypeScript utility',
                'Synthesize breakthrough AI news',
                'Brainstorm creative concepts',
              ].map((suggestion, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setInputMessage(suggestion);
                    handleSendMessage(suggestion);
                  }}
                  className="py-2 px-3.5 rounded-full bg-white/90 hover:bg-white shadow-sm border border-black/5 text-xs text-slate-700 hover:text-black active:scale-95 transition-all"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          /* Conversation Messages List */
          (activeChat.messages || [])
            .filter(Boolean)
            .filter((m) =>
              Boolean(m.role === 'user' ? m.content : m.content && m.content.trim().length > 0)
            )
            .map((msg, mIdx) => {
              const isUser = msg.role === 'user';
              const msgId = msg.id || `msg_${mIdx}_${Date.now()}`;

              return (
                <div
                  key={msgId}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} animate-in fade-in duration-200`}
                >
                  {isUser ? (
                    /* User Message: Clean pill bubble on the right matching video (00:01, 00:05, 00:08) */
                    <div className="bg-[#f0f2f5] text-slate-900 shadow-sm border border-black/5 rounded-[22px] px-4 py-2.5 text-sm font-medium leading-relaxed max-w-[82%] select-text break-words">
                      {msg.content}
                    </div>
                  ) : (
                    /* KiroAI Response: Minimal, natural text on the left */
                    <div className="w-full max-w-[94%] space-y-2 pl-1 select-text">
                      <FormattedMessage content={msg.content} />

                      {/* Source Citations if present */}
                      {msg.citations && msg.citations.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t border-black/5 space-y-1.5">
                          <span className="text-[11px] text-slate-500 font-semibold flex items-center gap-1">
                            <Globe className="w-3.5 h-3.5 text-emerald-600" /> Sources:
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {msg.citations.map((c, i) => (
                              <a
                                key={i}
                                href={c.url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/90 shadow-sm border border-black/5 text-xs text-slate-700 hover:text-black hover:border-black/20 transition-all max-w-[200px]"
                              >
                                <span className="truncate">{c.title}</span>
                                <ExternalLink className="w-3 h-3 shrink-0 text-slate-400" />
                              </a>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Inline Interactive Quiz / Questionnaire Card */}
                      {msg.quizCard && (
                        <div className="mt-3 p-4 rounded-3xl bg-white/95 backdrop-blur-xl border border-black/10 shadow-lg space-y-3.5 animate-in fade-in zoom-in-95 duration-200">
                          <div className="flex items-center justify-between border-b border-black/5 pb-2.5">
                            <span className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-2">
                              <span>{msg.quizCard.title}</span>
                            </span>
                            <span className="text-[10px] font-semibold bg-cyan-500/10 text-cyan-700 px-2.5 py-0.5 rounded-full">
                              Interactive
                            </span>
                          </div>

                          {msg.quizCard.description && (
                            <p className="text-xs text-slate-600 font-medium">
                              {msg.quizCard.description}
                            </p>
                          )}

                          <div className="space-y-3 pt-1">
                            {msg.quizCard.questions.map((q) => (
                              <div key={q.id} className="space-y-1">
                                <label className="block text-xs font-semibold text-slate-800">
                                  {q.label}
                                </label>
                                <input
                                  type="text"
                                  placeholder={q.placeholder || 'Enter value...'}
                                  value={quizAnswers[msgId]?.[q.id] || ''}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setQuizAnswers((prev) => ({
                                      ...prev,
                                      [msgId]: {
                                        ...(prev[msgId] || {}),
                                        [q.id]: val,
                                      },
                                    }));
                                  }}
                                  disabled={msg.quizCard?.status === 'submitted'}
                                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-black/10 text-xs text-slate-900 focus:outline-none focus:border-cyan-500 transition-colors"
                                />
                              </div>
                            ))}
                          </div>

                          {msg.quizCard?.status !== 'submitted' ? (
                            <button
                              type="button"
                              onClick={() => {
                                const ans = quizAnswers[msgId] || {};
                                const summary = (msg.quizCard!.questions || [])
                                  .map((q) => `${q.label}: ${ans[q.id] || 'Not provided'}`)
                                  .join('\n');
                                const promptText = `Please analyze my YouTube Short performance based on these answers:\n${summary}\n\nGive me a complete professional diagnosis and actionable steps to fix low views and boost CTR and retention.`;
                                
                                msg.quizCard!.status = 'submitted';
                                handleSendMessage(promptText);
                              }}
                              className="w-full py-2.5 px-4 rounded-2xl bg-gradient-to-r from-cyan-500 via-indigo-600 to-purple-600 text-white font-bold text-xs shadow-md shadow-cyan-500/20 hover:opacity-95 active:scale-95 transition-all flex items-center justify-center gap-2"
                            >
                              <Sparkles className="w-4 h-4" />
                              <span>Analyze My Views</span>
                            </button>
                          ) : (
                            <div className="py-2 px-3 rounded-xl bg-emerald-50 border border-emerald-500/20 text-center text-xs font-bold text-emerald-700 flex items-center justify-center gap-1.5">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                              <span>Analysis Submitted & Diagnosed Below</span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Subtle Assistant Action Buttons */}
                      <div className="flex items-center gap-3 pt-1 text-slate-400">
                        <button
                          onClick={() => handleSpeak(msg.content, msgId)}
                          className="hover:text-slate-800 p-1 rounded-full hover:bg-black/5 transition-colors"
                          title="Listen"
                        >
                          <Volume2
                            className={`w-4 h-4 ${
                              speakingMsgId === msgId ? 'text-purple-600 animate-pulse' : ''
                            }`}
                          />
                        </button>
                        <button
                          onClick={() => handleCopy(msg.content, msgId)}
                          className="hover:text-slate-800 p-1 rounded-full hover:bg-black/5 transition-colors"
                          title="Copy"
                        >
                          {copiedId === msgId ? (
                            <Check className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          onClick={handleRetry}
                          className="hover:text-slate-800 p-1 rounded-full hover:bg-black/5 transition-colors"
                          title="Retry"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
        )}

        {/* Live Streaming Response (Immediate Token Appearance matching Video reference 00:07) */}
        {streamingText && (
          <div className="w-full max-w-[94%] space-y-1 pl-1 animate-in fade-in">
            <div className="text-slate-900 font-normal text-[15px] sm:text-base leading-relaxed whitespace-pre-wrap select-text break-words">
              {streamingText}
              <span className="inline-block w-2.5 h-4 bg-black ml-1.5 align-middle animate-pulse rounded-[1px]" />
            </div>
          </div>
        )}

        {/* Constellation Thinking Animation matching Video 1/3 (00:02-00:07) */}
        {isGenerating && !streamingText && (
          <div className="flex items-center gap-3 pl-2 py-2 animate-in fade-in">
            <BlackOrbBot state="thinking" size={26} showShadow={false} />
            <span className="text-xs font-semibold text-slate-500 tracking-wide animate-pulse">
              KiroAI is thinking…
            </span>
          </div>
        )}

        {/* 6-Second Provider Lag Notice */}
        {isSlowWarning && isGenerating && !streamingText && (
          <div className="p-4 rounded-3xl bg-white/95 border border-amber-500/30 shadow-lg space-y-2 max-w-md mx-auto animate-in fade-in">
            <div className="flex items-center gap-2 text-amber-600 text-xs font-bold">
              <Clock className="w-4 h-4 shrink-0 animate-pulse" />
              <span>KiroAI is taking longer than usual.</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Waiting for response from the AI provider. You can wait or retry now.
            </p>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleRetry}
                className="py-1.5 px-4 rounded-full bg-slate-900 text-white font-bold text-xs flex items-center gap-1.5 active:scale-95 transition-all"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
              <button
                type="button"
                onClick={() => handleModelSwitch()}
                className="py-1.5 px-3.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-all"
              >
                Switch Model
              </button>
            </div>
          </div>
        )}

        {/* Clean Friendly Error Card */}
        {friendlyError && (
          <div className="p-4 rounded-3xl bg-white/95 border border-amber-500/40 shadow-xl space-y-2 max-w-md mx-auto animate-in fade-in">
            <div className="flex items-center gap-2 text-amber-600 text-xs font-bold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>KiroAI is taking longer than usual.</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {friendlyError.message || 'The AI service is experiencing high demand. Please retry.'}
            </p>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleRetry}
                className="py-1.5 px-4 rounded-full bg-slate-900 text-white font-bold text-xs flex items-center gap-1.5 active:scale-95 transition-all shadow-sm"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
              <button
                type="button"
                onClick={() => handleModelSwitch()}
                className="py-1.5 px-3.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-all"
              >
                Switch Model
              </button>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </main>
      )}

      {/* 5. Bottom Floating Rounded Composer (Above Android Keyboard & Safe Area) */}
      <footer className="relative z-30 px-4 pb-safe pt-1 w-full max-w-2xl mx-auto mb-2 shrink-0">
        {/* Microphone Permission Banner if Denied */}
        {micError && (
          <div className="mb-2 p-3 rounded-2xl bg-white/95 border border-amber-300 shadow-md text-amber-900 text-xs flex items-center justify-between animate-in fade-in">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{micError}</span>
            </div>
            <button
              type="button"
              onClick={handleMicToggle}
              className="py-1 px-3 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-full active:scale-95 transition-all shadow-sm"
            >
              Retry
            </button>
          </div>
        )}

        {/* Attached Files Badges */}
        {attachedFiles.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-2 px-2">
            {attachedFiles.map((file, idx) => (
              <div
                key={idx}
                className="flex items-center gap-1.5 py-1 px-3 rounded-full bg-white/95 shadow-sm border border-black/5 text-slate-800 text-xs font-medium animate-in fade-in"
              >
                <FileText className="w-3.5 h-3.5 text-cyan-600" />
                <span className="truncate max-w-[150px]">{file.name}</span>
                <button
                  onClick={() => removeAttachedFile(idx)}
                  className="p-0.5 hover:text-rose-500 rounded-full"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Hidden File Input */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileSelect}
          multiple
          className="hidden"
        />

        {/* Attachment & Tools Options Popover */}
        {attachmentMenuOpen && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setAttachmentMenuOpen(false)}
            />
            <div className="absolute left-6 bottom-20 w-64 rounded-3xl bg-white/95 backdrop-blur-xl border border-black/5 shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150 space-y-1">
              <span className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Add to Prompt
              </span>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-2xl hover:bg-slate-50 text-slate-700 text-xs font-semibold text-left transition-colors"
              >
                <Paperclip className="w-4 h-4 text-slate-600" />
                <span>Attach Files or Code</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsResearchMode(!isResearchMode);
                  setAttachmentMenuOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-xs font-semibold text-left transition-colors ${
                  isResearchMode ? 'bg-emerald-50 text-emerald-700' : 'hover:bg-slate-50 text-slate-700'
                }`}
              >
                <Globe className="w-4 h-4 text-emerald-500" />
                <span>{isResearchMode ? 'Web Search: Active' : 'Enable Web Search'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsDeepMode(!isDeepMode);
                  setAttachmentMenuOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-xs font-semibold text-left transition-colors ${
                  isDeepMode ? 'bg-purple-50 text-purple-700' : 'hover:bg-slate-50 text-slate-700'
                }`}
              >
                <Brain className="w-4 h-4 text-purple-500" />
                <span>{isDeepMode ? 'Deep Mode: Active' : 'Enable Deep Mode'}</span>
              </button>

              {onNavigate && (
                <>
                  <div className="h-[1px] bg-slate-100 my-1" />
                  <span className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    AI Studios
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('create');
                      setAttachmentMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-2xl hover:bg-slate-50 text-slate-700 text-xs font-semibold text-left transition-colors"
                  >
                    <ImageIcon className="w-4 h-4 text-pink-500" />
                    <span>AI Image Studio</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('create');
                      setAttachmentMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-2xl hover:bg-slate-50 text-slate-700 text-xs font-semibold text-left transition-colors"
                  >
                    <Video className="w-4 h-4 text-amber-500" />
                    <span>AI Video Generator</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('music');
                      setAttachmentMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-2xl hover:bg-slate-50 text-slate-700 text-xs font-semibold text-left transition-colors"
                  >
                    <Music className="w-4 h-4 text-indigo-500" />
                    <span>AI Music Studio</span>
                  </button>
                </>
              )}
            </div>
          </>
        )}

        {/* Large Rounded Floating Composer Container */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="rounded-[32px] bg-white/95 backdrop-blur-2xl shadow-xl shadow-black/5 border border-white/80 p-2 sm:p-2.5 flex items-center gap-2 transition-all focus-within:shadow-2xl focus-within:border-black/10"
        >
          {/* + Attachment Button */}
          <button
            type="button"
            onClick={() => setAttachmentMenuOpen(!attachmentMenuOpen)}
            className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 active:scale-95 transition-all"
            title="Attach or Tools"
          >
            <Plus className="w-5 h-5" />
          </button>

          {/* Text Input / Textarea */}
          <textarea
            ref={textareaRef}
            rows={1}
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage();
              }
            }}
            placeholder={
              isResearchMode
                ? 'Ask KiroAI with live citations...'
                : isDeepMode
                ? 'Ask KiroAI complex reasoning...'
                : 'Ask KiroAI'
            }
            className="flex-1 bg-transparent border-0 py-2.5 px-2 text-sm sm:text-base font-medium text-slate-900 placeholder:text-slate-500 focus:outline-none resize-none max-h-32 min-h-[40px] leading-snug"
          />

          {/* Right Action Button (Stop / Send / Microphone) */}
          {isGenerating ? (
            /* Stop Button: Rounded square inside circular button */
            <button
              type="button"
              onClick={handleStopGeneration}
              className="w-10 h-10 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0 active:scale-95 transition-all shadow-md shadow-slate-900/15"
              title="Stop"
            >
              <Square className="w-4 h-4 fill-white" />
            </button>
          ) : inputMessage.trim() || attachedFiles.length > 0 ? (
            /* Send Button */
            <button
              type="submit"
              className="w-10 h-10 rounded-full bg-slate-900 hover:bg-black text-white flex items-center justify-center shrink-0 active:scale-95 transition-all shadow-md shadow-slate-900/15"
              title="Send"
            >
              <ArrowUp className="w-5 h-5 stroke-[2.5]" />
            </button>
          ) : (
            /* Microphone Button with Reliable State Machine */
            <button
              type="button"
              onClick={handleMicToggle}
              className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 active:scale-95 transition-all ${
                micState === 'LISTENING'
                  ? 'bg-rose-500 text-white animate-pulse shadow-md shadow-rose-500/25'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
              title={micState === 'LISTENING' ? 'Listening... Tap to finish' : 'Voice Dictation'}
            >
              {micState === 'LISTENING' ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>
          )}
        </form>

        {/* Bottom Segmented Switch [ Chat ] [ Preview ] matching video reference (00:00 - 00:05 and 00:08 - 00:10) */}
        <div className="flex items-center justify-center pt-2 pb-0.5 shrink-0">
          <div className="inline-flex items-center p-1 rounded-full bg-slate-200/80 backdrop-blur-md border border-black/5 shadow-inner">
            <button
              type="button"
              onClick={() => setActiveSegment('chat')}
              className={`px-7 py-1.5 rounded-full text-xs font-bold transition-all ${
                activeSegment === 'chat'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Chat
            </button>
            <button
              type="button"
              onClick={() => setActiveSegment('preview')}
              className={`px-7 py-1.5 rounded-full text-xs font-bold transition-all ${
                activeSegment === 'preview'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Preview
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
