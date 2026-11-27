import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../services/api.js';
import type { ChatSession, ChatMessage } from '../types/index.js';
import { voiceInput } from '../services/voiceInputManager.js';
import { LiveHtmlPreviewModal } from './LiveHtmlPreviewModal.js';
import { SettingsModal } from './SettingsModal.js';
import { VoiceDialogueModal } from './VoiceDialogueModal.js';
import {
  Send,
  Plus,
  Paperclip,
  Mic,
  Volume2,
  VolumeX,
  Copy,
  Check,
  RotateCcw,
  Sparkles,
  Globe,
  Trash2,
  AlertCircle,
  ExternalLink,
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  PanelLeft,
  X,
  Square,
  ArrowUp,
  Brain,
  Search,
  MessageSquare,
  Share2,
  ThumbsUp,
  ThumbsDown,
  Download,
  LogOut,
  Radio,
  Sun,
  Moon,
  Pin,
  Edit2,
  Play,
  Settings,
  Code2,
  FileCode,
  FileText,
  Lightbulb,
} from 'lucide-react';

interface AttachedFile {
  name: string;
  size: number;
  type: string;
  content: string;
}

// Iconic DeepSeek Whale Logo
export const DeepSeekLogo: React.FC<{ className?: string; size?: number }> = ({
  className = '',
  size = 28,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 100 100"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`shrink-0 ${className}`}
  >
    <defs>
      <linearGradient id="deepseek-grad" x1="15%" y1="10%" x2="85%" y2="90%">
        <stop offset="0%" stopColor="#4D6BFE" />
        <stop offset="100%" stopColor="#2548EA" />
      </linearGradient>
    </defs>
    {/* Stylized DeepSeek Whale breaching curve */}
    <path
      d="M78 28C74 20 62 14 48 16C32 18 20 28 16 42C12 56 18 70 30 80C42 90 60 92 72 82C84 72 88 56 86 42C85 36 82 31 78 28Z"
      fill="url(#deepseek-grad)"
      opacity="0.15"
    />
    <path
      d="M74.5 32C71.8 25.5 62.5 20.2 50.8 21.8C37.2 23.6 27.5 32.8 24.5 45C21.2 57.5 26.8 69.8 37.2 77.2C47.8 84.8 63.2 84.2 73 75.8C81.8 68.2 84.8 55.5 82.2 44.5C80.8 38.8 77.8 34.5 74.5 32ZM54 68C43.5 68 35 59.5 35 49C35 38.5 43.5 30 54 30C64.5 30 73 38.5 73 49C73 59.5 64.5 68 54 68Z"
      fill="url(#deepseek-grad)"
    />
    {/* Whale Tail fin & splash details */}
    <path
      d="M50 36C45 42 42 50 43 56C44 62 48 66 54 66C60 66 65 60 65 53C65 44 58 37 50 36Z"
      fill="#FFFFFF"
      opacity="0.9"
    />
    <circle cx="68" cy="36" r="3.5" fill="#4D6BFE" />
  </svg>
);

// Syntax-highlighted code block with 1-click copy & Live HTML Preview
const CodeBlock: React.FC<{
  code: string;
  language?: string;
  onPreviewHtml?: (html: string) => void;
}> = ({ code, language = 'text', onPreviewHtml }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isHtml =
    language.toLowerCase() === 'html' ||
    language.toLowerCase() === 'xml' ||
    code.includes('<!DOCTYPE html>') ||
    code.includes('<html');

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-gray-200 dark:border-[#2b3245] bg-[#f8fafc] dark:bg-[#111622] text-[#1e293b] dark:text-[#f1f5f9] font-mono text-xs sm:text-sm shadow-sm">
      <div className="flex items-center justify-between px-3.5 py-1.5 bg-[#f1f5f9] dark:bg-[#171d2b] border-b border-gray-200 dark:border-[#2b3245] text-xs text-gray-500 dark:text-gray-400">
        <span className="font-semibold text-[#4D6BFE] uppercase tracking-wider text-[11px] font-sans">
          {language || 'code'}
        </span>
        <div className="flex items-center gap-1.5">
          {isHtml && onPreviewHtml && (
            <button
              type="button"
              onClick={() => onPreviewHtml(code)}
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-[11px] font-sans font-medium hover:bg-emerald-500/25 transition-all"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>Live Preview</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-white dark:bg-[#1e2538] border border-gray-200 dark:border-[#333c54] text-xs hover:bg-gray-50 dark:hover:bg-[#273046] transition-all font-sans"
          >
            {copied ? (
              <>
                <Check className="w-3 h-3 text-emerald-500" />
                <span className="text-emerald-500 font-medium">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3 text-gray-400" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>
      <pre className="p-3.5 text-xs sm:text-sm font-mono overflow-x-auto leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
};

// Parse DeepSeek-R1 thinking trace <think>...</think>
export function parseDeepSeekThinking(rawContent: string): {
  thought: string;
  answer: string;
  isStillThinking: boolean;
} {
  const thinkStart = rawContent.indexOf('<think>');
  if (thinkStart !== -1) {
    const afterStart = rawContent.slice(thinkStart + 7);
    const thinkEnd = afterStart.indexOf('</think>');
    if (thinkEnd !== -1) {
      const thought = afterStart.slice(0, thinkEnd).trim();
      const answer = afterStart.slice(thinkEnd + 8).trim();
      return { thought, answer, isStillThinking: false };
    } else {
      return { thought: afterStart.trim(), answer: '', isStillThinking: true };
    }
  }
  return { thought: '', answer: rawContent, isStillThinking: false };
}

// Collapsible DeepThink Accordion
const DeepThinkAccordion: React.FC<{
  thought: string;
  isStillThinking: boolean;
  durationSeconds?: number;
}> = ({ thought, isStillThinking, durationSeconds = 6 }) => {
  const [isOpen, setIsOpen] = useState(true);

  if (!thought && !isStillThinking) return null;

  return (
    <div className="mb-4 rounded-xl border border-[#4D6BFE]/20 bg-[#4D6BFE]/5 dark:bg-[#4D6BFE]/10 overflow-hidden transition-all">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full px-3.5 py-2 flex items-center justify-between text-xs font-medium text-[#4D6BFE] hover:bg-[#4D6BFE]/10 transition-colors select-none"
      >
        <div className="flex items-center gap-2">
          {isStillThinking ? (
            <div className="w-3.5 h-3.5 rounded-full border-2 border-[#4D6BFE] border-t-transparent animate-spin" />
          ) : (
            <Lightbulb className="w-3.5 h-3.5 text-[#4D6BFE]" />
          )}
          <span className="font-semibold tracking-wide">
            {isStillThinking ? 'Thinking Process...' : `Thought for ${durationSeconds} seconds`}
          </span>
        </div>
        <div className="flex items-center gap-1 text-[11px] text-[#4D6BFE]/80">
          <span>{isOpen ? 'Collapse' : 'Expand'}</span>
          {isOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </div>
      </button>

      {isOpen && (
        <div className="px-4 pb-3.5 pt-1 text-xs sm:text-[13px] leading-relaxed text-gray-600 dark:text-gray-300 border-l-2 border-[#4D6BFE]/40 ml-3.5 my-1 whitespace-pre-wrap select-text font-sans">
          {thought || (isStillThinking ? 'Reasoning through problem constraints...' : '')}
        </div>
      )}
    </div>
  );
};

// Rich message parser for markdown and code
const MessageContent: React.FC<{
  content: string;
  onPreviewHtml?: (html: string) => void;
  isGenerating?: boolean;
}> = ({ content, onPreviewHtml, isGenerating }) => {
  const { thought, answer, isStillThinking } = parseDeepSeekThinking(content);

  const parts = answer.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-3 leading-relaxed text-[15px] sm:text-base break-words font-sans">
      {/* DeepThink Thought Process Accordion */}
      {(thought || isStillThinking) && (
        <DeepThinkAccordion
          thought={thought}
          isStillThinking={isStillThinking && Boolean(isGenerating)}
          durationSeconds={Math.max(3, Math.round((thought.length || 100) / 75))}
        />
      )}

      {/* Answer content */}
      {parts.map((part, idx) => {
        if (part.startsWith('```') && part.endsWith('```')) {
          const lines = part.slice(3, -3).trim().split('\n');
          const lang = lines[0].match(/^[a-z0-9_-]+/i) ? lines[0].trim() : '';
          const code = lang ? lines.slice(1).join('\n') : lines.join('\n');
          return <CodeBlock key={idx} code={code} language={lang} onPreviewHtml={onPreviewHtml} />;
        }

        return (
          <div key={idx} className="whitespace-pre-wrap select-text leading-relaxed">
            {part}
          </div>
        );
      })}
    </div>
  );
};

export const DeepSeekWorkspace: React.FC = () => {
  const { user, refreshUsage, logout, openLoginModal } = useAuth();

  // Theme: DeepSeek Dark (default) or Light
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  // App States
  const [chats, setChats] = useState<ChatSession[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchFilter, setSearchFilter] = useState('');
  const [inputMessage, setInputMessage] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  // DeepSeek Signature Toggles (DeepThink R1 & Web Search)
  const [isDeepThink, setIsDeepThink] = useState(true);
  const [isWebSearchActive, setIsWebSearchActive] = useState(false);

  // Model Selection: DeepSeek-V3 vs DeepSeek-R1
  const [selectedModel, setSelectedModel] = useState<'deepseek-v3' | 'deepseek-r1'>('deepseek-r1');
  const [modelDropdownOpen, setModelDropdownOpen] = useState(false);

  // Modals
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [voiceOverlayOpen, setVoiceOverlayOpen] = useState(false);
  const [htmlPreviewModalOpen, setHtmlPreviewModalOpen] = useState(false);
  const [previewHtmlCode, setPreviewHtmlCode] = useState('');

  // Editing & Pinning chat titles
  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [editingChatTitle, setEditingChatTitle] = useState('');

  // Streaming & Message States
  const [streamingText, setStreamingText] = useState<string>('');
  const [attachedFiles, setAttachedFiles] = useState<AttachedFile[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [friendlyError, setFriendlyError] = useState<{ title: string; message: string } | null>(null);
  const [feedbackGiven, setFeedbackGiven] = useState<Record<string, 'up' | 'down'>>({});

  // Mic dictation
  const [micActive, setMicActive] = useState(false);

  // Refs
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Sync DeepThink state with model selection
  const handleToggleDeepThink = () => {
    setIsDeepThink((prev) => {
      const next = !prev;
      setSelectedModel(next ? 'deepseek-r1' : 'deepseek-v3');
      return next;
    });
  };

  const handleSelectModel = (modelId: 'deepseek-v3' | 'deepseek-r1') => {
    setSelectedModel(modelId);
    setIsDeepThink(modelId === 'deepseek-r1');
    setModelDropdownOpen(false);
  };

  // Load user chats
  const loadChats = async () => {
    try {
      const data = await api.getChats();
      if (Array.isArray(data)) {
        const validChats = data.filter((c): c is ChatSession => Boolean(c && c.id));
        setChats(validChats);
        if (validChats.length > 0 && !activeChatId) {
          setActiveChatId(validChats[0].id);
        }
      }
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    loadChats();
  }, [user]);

  // Auto-scroll messages
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [chats, activeChatId, isGenerating, streamingText]);

  // Active Chat Session
  const activeChat = useMemo(() => {
    return chats.find((c) => c && c.id === activeChatId) || null;
  }, [chats, activeChatId]);

  // Handle New Chat
  const handleNewChat = async () => {
    try {
      const newChat = await api.createChat('New Conversation');
      if (newChat && newChat.id) {
        setChats((prev) => [newChat, ...prev]);
        setActiveChatId(newChat.id);
        setInputMessage('');
        setAttachedFiles([]);
        setFriendlyError(null);
        if (window.innerWidth < 1024) setSidebarOpen(false);
        textareaRef.current?.focus();
      }
    } catch (err: unknown) {
      console.error('Failed to create chat:', err);
    }
  };

  // Handle Delete Chat
  const handleDeleteChat = async (chatId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.deleteChat(chatId);
      setChats((prev) => prev.filter((c) => c.id !== chatId));
      if (activeChatId === chatId) {
        const remaining = chats.filter((c) => c.id !== chatId);
        setActiveChatId(remaining[0]?.id || null);
      }
    } catch (err) {
      console.error('Delete chat error:', err);
    }
  };

  // Pin / Unpin Chat
  const handleTogglePinChat = async (chatId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const chat = chats.find((c) => c.id === chatId);
    if (!chat) return;
    const isPinned = !chat.pinned;
    try {
      await api.updateChat(chatId, { pinned: isPinned });
      setChats((prev) =>
        prev.map((c) => (c.id === chatId ? { ...c, pinned: isPinned } : c))
      );
    } catch (err) {
      console.error('Pin error:', err);
    }
  };

  // Rename Chat Title
  const handleStartRename = (chat: ChatSession, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingChatId(chat.id);
    setEditingChatTitle(chat.title);
  };

  const handleSaveRename = async (chatId: string, e: React.FormEvent) => {
    e.preventDefault();
    if (!editingChatTitle.trim()) {
      setEditingChatId(null);
      return;
    }
    try {
      await api.updateChat(chatId, { title: editingChatTitle.trim() });
      setChats((prev) =>
        prev.map((c) => (c.id === chatId ? { ...c, title: editingChatTitle.trim() } : c))
      );
    } catch (err) {
      console.error('Rename error:', err);
    } finally {
      setEditingChatId(null);
    }
  };

  // Clear all chats
  const handleClearAllChats = async () => {
    if (window.confirm('Are you sure you want to delete all conversation history?')) {
      try {
        await api.deleteAllChats();
        setChats([]);
        setActiveChatId(null);
      } catch (err) {
        console.error('Clear all error:', err);
      }
    }
  };

  // Export Chat
  const handleExportChat = () => {
    if (!activeChat) return;
    const markdown = `# ${activeChat.title || 'DeepSeek Conversation'}\nDate: ${new Date(activeChat.createdAt).toLocaleDateString()}\n\n` +
      activeChat.messages
        .map((m) => `### ${m.role === 'user' ? 'User' : 'DeepSeek'}\n\n${m.content}\n`)
        .join('\n---\n\n');

    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(activeChat.title || 'deepseek_chat').replace(/\s+/g, '_')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // File Attachments
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = (event.target?.result as string) || '';
        setAttachedFiles((prev) => [
          ...prev,
          {
            name: file.name,
            size: file.size,
            type: file.type,
            content,
          },
        ]);
      };
      if (file.type.startsWith('image/')) {
        reader.readAsDataURL(file);
      } else {
        reader.readAsText(file);
      }
    });

    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Mic dictation
  const toggleMic = async () => {
    if (micActive) {
      voiceInput.stop();
      setMicActive(false);
    } else {
      voiceInput.onTranscript((transcript) => {
        setInputMessage((prev) => (prev ? prev + ' ' + transcript : transcript));
      });
      const started = await voiceInput.start({ continuous: true });
      if (started) {
        setMicActive(true);
      }
    }
  };

  // Stop Generation
  const handleStopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsGenerating(false);
    setStreamingText('');
  };

  // Copy Message Content
  const handleCopyMessage = (id: string, text: string) => {
    const { answer } = parseDeepSeekThinking(text);
    navigator.clipboard.writeText(answer || text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // TTS Read Aloud
  const handleSpeak = (id: string, text: string) => {
    if (!('speechSynthesis' in window)) return;

    if (speakingMsgId === id) {
      window.speechSynthesis.cancel();
      setSpeakingMsgId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const { answer } = parseDeepSeekThinking(text);
    const cleanText = (answer || text).replace(/```[\s\S]*?```/g, '').replace(/[#*_`]/g, '');
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.rate = 1.05;
    utterance.onend = () => setSpeakingMsgId(null);
    utterance.onerror = () => setSpeakingMsgId(null);

    setSpeakingMsgId(id);
    window.speechSynthesis.speak(utterance);
  };

  // Send Message with Real-Time DeepSeek Streaming & DeepThink
  const handleSendMessage = async (textToSend?: string) => {
    const rawContent = (textToSend || inputMessage).trim();
    if (!rawContent && attachedFiles.length === 0) return;

    setInputMessage('');
    setFriendlyError(null);

    let targetChatId = activeChatId;
    if (!targetChatId) {
      try {
        const titleSnippet = rawContent.slice(0, 32) || 'New Conversation';
        const newChat = await api.createChat(titleSnippet);
        setChats((prev) => [newChat, ...prev]);
        setActiveChatId(newChat.id);
        targetChatId = newChat.id;
      } catch (err: unknown) {
        console.error('Chat creation failure:', err);
        return;
      }
    }

    const userMsgId = 'msg_' + crypto.randomUUID();
    const userMsg: ChatMessage = {
      id: userMsgId,
      role: 'user',
      content: rawContent,
      timestamp: new Date().toISOString(),
      attachments: attachedFiles.map((f) => ({
        name: f.name,
        type: f.type,
        size: f.size,
      })),
    };

    setChats((prev) =>
      prev.map((c) => (c.id === targetChatId ? { ...c, messages: [...c.messages, userMsg] } : c))
    );

    const attachmentsToSend = [...attachedFiles];
    setAttachedFiles([]);

    setIsGenerating(true);
    setStreamingText('');

    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    try {
      let accumulatedText = '';

      await api.sendMessageStream(
        targetChatId,
        {
          content: rawContent,
          model: selectedModel === 'deepseek-r1' ? 'gemini-3.5-flash' : 'gemini-3.5-flash-lite',
          isResearch: isWebSearchActive,
          isDeepThink,
          fastMode: !isDeepThink,
          attachments: attachmentsToSend.map((f) => ({
            name: f.name,
            type: f.type,
            content: f.content,
          })),
        },
        {
          onChunk: (chunk: string) => {
            accumulatedText += chunk;
            setStreamingText(accumulatedText);
          },
          onDone: ({ message }) => {
            setChats((prev) =>
              prev.map((c) =>
                c.id === targetChatId
                  ? { ...c, messages: [...c.messages, message] }
                  : c
              )
            );

            setStreamingText('');
            setIsGenerating(false);
            refreshUsage();
          },
          onError: (err: any) => {
            setFriendlyError({
              title: 'DeepSeek Notice',
              message: err?.message || 'Generation failed. Please try again.',
            });
            setIsGenerating(false);
          },
        },
        abortController.signal
      );
    } catch (err: unknown) {
      if ((err as any)?.name === 'AbortError') return;
      console.error('Chat error:', err);
      setIsGenerating(false);
    }
  };

  // Regenerate last response
  const handleRegenerate = () => {
    if (!activeChat || activeChat.messages.length === 0) return;
    const lastUserMsg = [...activeChat.messages].reverse().find((m) => m.role === 'user');
    if (lastUserMsg) {
      handleSendMessage(lastUserMsg.content);
    }
  };

  // Filtered Chats
  const filteredChats = useMemo(() => {
    const list = [...chats].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
    if (!searchFilter.trim()) return list;
    return list.filter((c) => c.title.toLowerCase().includes(searchFilter.toLowerCase()));
  }, [chats, searchFilter]);

  return (
    <div
      className={`flex h-screen w-full overflow-hidden font-sans select-none ${
        theme === 'dark'
          ? 'bg-[#131722] text-[#f1f5f9]'
          : 'bg-[#ffffff] text-[#1e293b]'
      }`}
    >
      {/* ============================================================== */}
      {/* 1. LEFT SIDEBAR (DeepSeek chat history & actions) */}
      {/* ============================================================== */}
      <aside
        className={`fixed lg:static top-0 bottom-0 left-0 z-40 w-64 flex flex-col transition-transform duration-200 ease-out border-r shrink-0 ${
          theme === 'dark'
            ? 'bg-[#0e121b] border-[#1e2436]'
            : 'bg-[#f8fafc] border-gray-200'
        } ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:-ml-64'}`}
      >
        {/* Brand & New Chat */}
        <div className="p-3 border-b border-inherit space-y-3">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <DeepSeekLogo size={26} />
              <span className="font-bold text-lg tracking-tight font-sans text-[#4D6BFE]">
                deepseek
              </span>
            </div>
            <button
              onClick={() => setSidebarOpen(false)}
              className="p-1 rounded-lg text-gray-400 hover:text-inherit hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
              title="Close sidebar"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>

          {/* "+ New chat" Button */}
          <button
            onClick={handleNewChat}
            className="w-full py-2 px-3 rounded-xl bg-[#4D6BFE] hover:bg-[#3B5DF7] active:scale-98 text-white font-medium text-xs flex items-center justify-center gap-2 shadow-sm transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>New chat</span>
          </button>

          {/* Search conversations */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Search chats..."
              className={`w-full pl-8 pr-2.5 py-1.5 rounded-lg border text-xs focus:outline-none transition-colors ${
                theme === 'dark'
                  ? 'bg-[#161c2b] border-[#222b40] text-gray-200 placeholder-gray-500 focus:border-[#4D6BFE]'
                  : 'bg-white border-gray-200 text-gray-800 placeholder-gray-400 focus:border-[#4D6BFE]'
              }`}
            />
          </div>
        </div>

        {/* Conversation List */}
        <div className="flex-1 overflow-y-auto px-2 py-2 space-y-1 scrollbar-thin">
          {filteredChats.length === 0 ? (
            <div className="p-4 text-center text-xs text-gray-400">
              No conversations yet
            </div>
          ) : (
            filteredChats.map((chat) => {
              const isActive = chat.id === activeChatId;
              const isEditing = chat.id === editingChatId;

              return (
                <div
                  key={chat.id}
                  onClick={() => {
                    setActiveChatId(chat.id);
                    if (window.innerWidth < 1024) setSidebarOpen(false);
                  }}
                  className={`group relative flex items-center justify-between px-2.5 py-2 rounded-xl text-xs cursor-pointer transition-colors ${
                    isActive
                      ? theme === 'dark'
                        ? 'bg-[#1b2234] text-white font-medium border border-[#2b3652]'
                        : 'bg-white text-gray-900 font-medium border border-gray-200 shadow-xs'
                      : 'text-gray-400 hover:text-inherit hover:bg-black/5 dark:hover:bg-white/5 border border-transparent'
                  }`}
                >
                  {isEditing ? (
                    <form
                      onSubmit={(e) => handleSaveRename(chat.id, e)}
                      onClick={(e) => e.stopPropagation()}
                      className="flex-1 flex items-center gap-1"
                    >
                      <input
                        type="text"
                        value={editingChatTitle}
                        onChange={(e) => setEditingChatTitle(e.target.value)}
                        autoFocus
                        onBlur={(e) => handleSaveRename(chat.id, e)}
                        className="w-full px-1.5 py-0.5 rounded bg-transparent border border-[#4D6BFE] text-xs text-inherit focus:outline-none"
                      />
                    </form>
                  ) : (
                    <>
                      <div className="flex items-center gap-2 truncate pr-2">
                        {chat.pinned ? (
                          <Pin className="w-3 h-3 text-[#4D6BFE] shrink-0 rotate-45" />
                        ) : (
                          <MessageSquare className="w-3 h-3 text-gray-400 shrink-0" />
                        )}
                        <span className="truncate">{chat.title}</span>
                      </div>

                      {/* Action buttons on hover */}
                      <div className="hidden group-hover:flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => handleTogglePinChat(chat.id, e)}
                          className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 text-gray-400 hover:text-inherit"
                          title={chat.pinned ? 'Unpin' : 'Pin'}
                        >
                          <Pin className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleStartRename(chat, e)}
                          className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 text-gray-400 hover:text-inherit"
                          title="Rename"
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteChat(chat.id, e)}
                          className="p-1 rounded hover:bg-red-500/20 text-gray-400 hover:text-red-400"
                          title="Delete"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Sidebar Footer: 100% Free Info & Profile */}
        <div className={`p-3 border-t ${theme === 'dark' ? 'border-[#1e2436]' : 'border-gray-200'} space-y-2`}>
          {/* 100% Free Badge */}
          <div className="px-2 py-1 rounded-lg bg-[#4D6BFE]/10 border border-[#4D6BFE]/20 flex items-center justify-between text-[11px] text-[#4D6BFE]">
            <span className="font-semibold">DeepSeek AI</span>
            <span className="font-medium bg-[#4D6BFE] text-white px-1.5 py-0.2 rounded text-[10px]">
              100% Free
            </span>
          </div>

          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-2 truncate">
              <div className="w-7 h-7 rounded-full bg-[#4D6BFE] text-white flex items-center justify-center font-bold text-xs shrink-0">
                {user?.name?.[0] || 'D'}
              </div>
              <span className="truncate text-xs font-medium">
                {user?.name || 'DeepSeek User'}
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className="p-1.5 rounded-lg text-gray-400 hover:text-inherit hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5 text-gray-600" />}
              </button>

              <button
                type="button"
                onClick={() => setSettingsModalOpen(true)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-inherit hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                title="Settings"
              >
                <Settings className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => (user ? logout() : openLoginModal())}
                className="p-1.5 rounded-lg text-gray-400 hover:text-inherit hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                title={user ? 'Log out' : 'Log in'}
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* ============================================================== */}
      {/* 2. MAIN DEEPSEEK WORKSPACE */}
      {/* ============================================================== */}
      <main className="flex-1 flex flex-col h-full relative overflow-hidden">
        {/* Top Header Bar */}
        <header
          className={`h-13 px-4 flex items-center justify-between z-20 shrink-0 border-b ${
            theme === 'dark'
              ? 'bg-[#131722]/90 border-[#1e2436] backdrop-blur-md'
              : 'bg-white/90 border-gray-200 backdrop-blur-md'
          }`}
        >
          {/* Left: Sidebar Toggle + DeepSeek Brand & Model Selector */}
          <div className="flex items-center gap-3">
            {!sidebarOpen && (
              <button
                onClick={() => setSidebarOpen(true)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-inherit hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                title="Open sidebar"
              >
                <PanelLeft className="w-4 h-4" />
              </button>
            )}

            {/* Model Selector Pill (DeepSeek-V3 vs DeepSeek-R1) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setModelDropdownOpen((prev) => !prev)}
                className={`py-1 px-3 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition-all shadow-xs ${
                  theme === 'dark'
                    ? 'bg-[#1b2234] border-[#2c3652] text-white hover:border-[#4D6BFE]'
                    : 'bg-white border-gray-200 text-gray-900 hover:border-[#4D6BFE]'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-[#4D6BFE]" />
                <span>{selectedModel === 'deepseek-r1' ? 'DeepSeek-R1' : 'DeepSeek-V3'}</span>
                <ChevronDown className="w-3 h-3 text-gray-400" />
              </button>

              {modelDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setModelDropdownOpen(false)} />
                  <div
                    className={`absolute left-0 mt-2 w-64 border rounded-2xl shadow-xl p-2 z-50 space-y-1 animate-in fade-in zoom-in-95 duration-100 ${
                      theme === 'dark'
                        ? 'bg-[#1b2234] border-[#2c3652] text-white'
                        : 'bg-white border-gray-200 text-gray-900'
                    }`}
                  >
                    <div className="px-2 py-1 text-[10px] uppercase font-bold text-gray-400 tracking-wider">
                      Select Model
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelectModel('deepseek-r1')}
                      className={`w-full p-2.5 rounded-xl text-left transition-colors flex flex-col gap-0.5 ${
                        selectedModel === 'deepseek-r1'
                          ? 'bg-[#4D6BFE]/15 text-[#4D6BFE] font-bold'
                          : 'hover:bg-black/5 dark:hover:bg-white/5'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span>DeepSeek-R1</span>
                        <span className="text-[10px] font-normal px-1.5 py-0.2 rounded bg-[#4D6BFE]/20 text-[#4D6BFE]">
                          Reasoning
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-400 font-normal">
                        DeepThink reasoning engine with visible thought trace
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSelectModel('deepseek-v3')}
                      className={`w-full p-2.5 rounded-xl text-left transition-colors flex flex-col gap-0.5 ${
                        selectedModel === 'deepseek-v3'
                          ? 'bg-[#4D6BFE]/15 text-[#4D6BFE] font-bold'
                          : 'hover:bg-black/5 dark:hover:bg-white/5'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span>DeepSeek-V3</span>
                        <span className="text-[10px] font-normal px-1.5 py-0.2 rounded bg-black/5 dark:bg-white/10 text-gray-400">
                          Fast
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-400 font-normal">
                        Lightning-fast responses for coding & everyday chat
                      </p>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-2">
            {/* Real-time Voice Mode */}
            <button
              onClick={() => setVoiceOverlayOpen(true)}
              className="py-1 px-2.5 rounded-full bg-[#4D6BFE]/10 hover:bg-[#4D6BFE]/20 text-[#4D6BFE] border border-[#4D6BFE]/30 text-xs font-medium flex items-center gap-1.5 transition-all"
              title="Open Voice Chat"
            >
              <Radio className="w-3.5 h-3.5 text-[#4D6BFE] animate-pulse" />
              <span className="hidden sm:inline">Voice</span>
            </button>

            {/* Export Chat */}
            {activeChat && activeChat.messages.length > 0 && (
              <button
                onClick={handleExportChat}
                className="p-1.5 rounded-lg text-gray-400 hover:text-inherit hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                title="Export conversation"
              >
                <Download className="w-4 h-4" />
              </button>
            )}

            {/* New Chat quick button */}
            <button
              onClick={handleNewChat}
              className="p-1.5 rounded-lg text-gray-400 hover:text-[#4D6BFE] hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
              title="Start new chat"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* ============================================================== */}
        {/* MESSAGES VIEWPORT */}
        {/* ============================================================== */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 md:px-8 py-6 space-y-6">
          {/* Error Banner */}
          {friendlyError && (
            <div className="max-w-2xl mx-auto p-3.5 rounded-xl border border-red-500/30 bg-red-500/10 text-red-400 flex items-start gap-2.5 text-xs animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="flex-1">
                <div className="font-bold">{friendlyError.title}</div>
                <div>{friendlyError.message}</div>
              </div>
              <button onClick={() => setFriendlyError(null)} className="p-0.5 hover:text-white">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* EMPTY STATE: DeepSeek Welcome Screen */}
          {(!activeChat || activeChat.messages.length === 0) && !isGenerating && (
            <div className="h-full flex flex-col items-center justify-center max-w-2xl mx-auto text-center px-4 pt-8 pb-16 animate-in fade-in duration-300">
              <div className="relative mb-5">
                <DeepSeekLogo size={68} className="drop-shadow-lg" />
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mb-2 font-sans">
                Hi, I'm DeepSeek.
              </h1>
              <p className="text-sm text-gray-400 mb-8 font-sans">
                How can I help you today?
              </p>

              {/* 4 DeepSeek Suggestion Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full text-left">
                <button
                  onClick={() =>
                    handleSendMessage('Write a high-performance Python script to analyze CSV data with Pandas and plot insights')
                  }
                  className={`p-3.5 rounded-xl border text-xs text-left transition-all hover:border-[#4D6BFE] group shadow-xs ${
                    theme === 'dark'
                      ? 'bg-[#181e2d] border-[#222a3e] hover:bg-[#1d2538]'
                      : 'bg-white border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  <div className="font-semibold flex items-center gap-1.5 mb-1 text-[#4D6BFE]">
                    <Code2 className="w-4 h-4" />
                    <span>Code & Engineering</span>
                  </div>
                  <p className="text-[11px] text-gray-400">
                    Write high-performance Python, TypeScript, and SQL queries
                  </p>
                </button>

                <button
                  onClick={() =>
                    handleSendMessage('Solve this mathematical logic riddle step-by-step: If 3 cats catch 3 mice in 3 minutes, how many cats are needed to catch 100 mice in 100 minutes?')
                  }
                  className={`p-3.5 rounded-xl border text-xs text-left transition-all hover:border-[#4D6BFE] group shadow-xs ${
                    theme === 'dark'
                      ? 'bg-[#181e2d] border-[#222a3e] hover:bg-[#1d2538]'
                      : 'bg-white border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  <div className="font-semibold flex items-center gap-1.5 mb-1 text-purple-400">
                    <Brain className="w-4 h-4" />
                    <span>DeepThink Reasoning</span>
                  </div>
                  <p className="text-[11px] text-gray-400">
                    Complex mathematics, probability, algorithms, and logic puzzles
                  </p>
                </button>

                <button
                  onClick={() => {
                    setIsWebSearchActive(true);
                    handleSendMessage('What are the latest breakthroughs and developments in artificial intelligence this week?');
                  }}
                  className={`p-3.5 rounded-xl border text-xs text-left transition-all hover:border-[#4D6BFE] group shadow-xs ${
                    theme === 'dark'
                      ? 'bg-[#181e2d] border-[#222a3e] hover:bg-[#1d2538]'
                      : 'bg-white border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  <div className="font-semibold flex items-center gap-1.5 mb-1 text-cyan-400">
                    <Globe className="w-4 h-4" />
                    <span>Web Search & Grounding</span>
                  </div>
                  <p className="text-[11px] text-gray-400">
                    Search current news, scientific discoveries, and verified web citations
                  </p>
                </button>

                <button
                  onClick={() =>
                    handleSendMessage('Help me design a production-ready, highly scalable microservices architecture with Redis, Kafka, and PostgreSQL')
                  }
                  className={`p-3.5 rounded-xl border text-xs text-left transition-all hover:border-[#4D6BFE] group shadow-xs ${
                    theme === 'dark'
                      ? 'bg-[#181e2d] border-[#222a3e] hover:bg-[#1d2538]'
                      : 'bg-white border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  <div className="font-semibold flex items-center gap-1.5 mb-1 text-emerald-400">
                    <Sparkles className="w-4 h-4" />
                    <span>System Architecture</span>
                  </div>
                  <p className="text-[11px] text-gray-400">
                    Architect distributed systems, design patterns, and cloud scaling
                  </p>
                </button>
              </div>
            </div>
          )}

          {/* ACTIVE CHAT MESSAGES */}
          {activeChat &&
            activeChat.messages.map((msg) => {
              const isUser = msg.role === 'user';

              return (
                <div
                  key={msg.id}
                  className={`max-w-3xl mx-auto flex gap-3 sm:gap-4 ${
                    isUser ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {/* Assistant Avatar */}
                  {!isUser && (
                    <div className="w-8 h-8 rounded-full bg-[#4D6BFE] text-white flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
                      <DeepSeekLogo size={20} />
                    </div>
                  )}

                  {/* Message Bubble / Container */}
                  <div className={`flex flex-col space-y-1.5 ${isUser ? 'items-end max-w-[85%]' : 'flex-1 max-w-full'}`}>
                    {/* User Message */}
                    {isUser ? (
                      <div
                        className={`px-4 py-2.5 rounded-2xl text-[15px] leading-relaxed select-text shadow-xs ${
                          theme === 'dark'
                            ? 'bg-[#1e2538] text-white border border-[#2b354e]'
                            : 'bg-[#f1f5f9] text-gray-900 border border-gray-200'
                        }`}
                      >
                        {msg.content}

                        {/* Attachments preview */}
                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {msg.attachments.map((f, i) => (
                              <div
                                key={i}
                                className="px-2 py-1 rounded bg-black/10 dark:bg-white/10 text-[11px] flex items-center gap-1"
                              >
                                <Paperclip className="w-3 h-3" />
                                <span>{f.name}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      /* Assistant Message */
                      <div className="w-full text-left pl-0.5 space-y-2">
                        {/* Model header info */}
                        <div className="flex items-center gap-2 text-xs text-gray-400 mb-1">
                          <span className="font-semibold text-inherit">DeepSeek</span>
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-[#4D6BFE]/15 text-[#4D6BFE] font-medium">
                            {msg.isDeepThink ? 'DeepSeek-R1' : 'DeepSeek-V3'}
                          </span>
                        </div>

                        {/* Content */}
                        <MessageContent
                          content={msg.content}
                          onPreviewHtml={(code) => {
                            setPreviewHtmlCode(code);
                            setHtmlPreviewModalOpen(true);
                          }}
                        />

                        {/* Search Citations */}
                        {msg.citations && msg.citations.length > 0 && (
                          <div className="pt-2">
                            <div className="text-xs font-semibold text-gray-400 mb-1.5 flex items-center gap-1.5">
                              <Globe className="w-3 h-3 text-[#4D6BFE]" />
                              <span>Search Sources</span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {msg.citations.map((c, i) => (
                                <a
                                  key={i}
                                  href={c.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-[#2b354e] bg-white dark:bg-[#181f30] text-[11px] text-[#4D6BFE] hover:underline flex items-center gap-1.5 shadow-2xs"
                                >
                                  <span>{c.title}</span>
                                  <ExternalLink className="w-3 h-3 shrink-0" />
                                </a>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Message Action Toolbar */}
                        <div className="flex items-center gap-1 pt-1 text-gray-400">
                          {/* Copy */}
                          <button
                            onClick={() => handleCopyMessage(msg.id, msg.content)}
                            className="p-1.5 rounded-lg hover:text-inherit hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                            title="Copy response"
                          >
                            {copiedId === msg.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>

                          {/* Speak TTS */}
                          <button
                            onClick={() => handleSpeak(msg.id, msg.content)}
                            className="p-1.5 rounded-lg hover:text-inherit hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                            title="Read aloud"
                          >
                            {speakingMsgId === msg.id ? (
                              <VolumeX className="w-3.5 h-3.5 text-[#4D6BFE]" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5" />
                            )}
                          </button>

                          {/* Thumbs Up */}
                          <button
                            onClick={() =>
                              setFeedbackGiven((prev) => ({
                                ...prev,
                                [msg.id]: prev[msg.id] === 'up' ? undefined! : 'up',
                              }))
                            }
                            className={`p-1.5 rounded-lg hover:text-inherit hover:bg-black/5 dark:hover:bg-white/5 transition-colors ${
                              feedbackGiven[msg.id] === 'up' ? 'text-[#4D6BFE]' : ''
                            }`}
                            title="Good response"
                          >
                            <ThumbsUp className="w-3.5 h-3.5" />
                          </button>

                          {/* Thumbs Down */}
                          <button
                            onClick={() =>
                              setFeedbackGiven((prev) => ({
                                ...prev,
                                [msg.id]: prev[msg.id] === 'down' ? undefined! : 'down',
                              }))
                            }
                            className={`p-1.5 rounded-lg hover:text-inherit hover:bg-black/5 dark:hover:bg-white/5 transition-colors ${
                              feedbackGiven[msg.id] === 'down' ? 'text-[#4D6BFE]' : ''
                            }`}
                            title="Bad response"
                          >
                            <ThumbsDown className="w-3.5 h-3.5" />
                          </button>

                          {/* Regenerate */}
                          <button
                            onClick={handleRegenerate}
                            className="p-1.5 rounded-lg hover:text-inherit hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                            title="Regenerate response"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* User Avatar */}
                  {isUser && (
                    <div className="w-8 h-8 rounded-full bg-gray-600 text-white flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                      {user?.name?.[0] || 'U'}
                    </div>
                  )}
                </div>
              );
            })}

          {/* STREAMING RESPONSE (In-flight generation) */}
          {isGenerating && streamingText && (
            <div className="max-w-3xl mx-auto flex gap-3 sm:gap-4 justify-start animate-in fade-in">
              <div className="w-8 h-8 rounded-full bg-[#4D6BFE] text-white flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
                <DeepSeekLogo size={20} />
              </div>
              <div className="flex-1 text-left pl-0.5 space-y-2">
                <div className="flex items-center gap-2 text-xs text-gray-400 mb-1">
                  <span className="font-semibold text-inherit">DeepSeek</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-[#4D6BFE]/15 text-[#4D6BFE] font-medium">
                    {isDeepThink ? 'DeepSeek-R1' : 'DeepSeek-V3'}
                  </span>
                </div>

                <MessageContent
                  content={streamingText}
                  isGenerating={true}
                  onPreviewHtml={(code) => {
                    setPreviewHtmlCode(code);
                    setHtmlPreviewModalOpen(true);
                  }}
                />
              </div>
            </div>
          )}

          {/* Thinking / Waiting indicator before first token */}
          {isGenerating && !streamingText && (
            <div className="max-w-3xl mx-auto flex gap-3 sm:gap-4 justify-start animate-in fade-in">
              <div className="w-8 h-8 rounded-full bg-[#4D6BFE] text-white flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
                <DeepSeekLogo size={20} />
              </div>
              <div className="flex items-center gap-2 py-2">
                <div className="w-2 h-2 rounded-full bg-[#4D6BFE] animate-ping" />
                <span className="text-xs text-gray-400 font-sans">
                  {isDeepThink ? 'DeepSeek-R1 is thinking...' : 'DeepSeek-V3 is generating...'}
                </span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} className="h-4" />
        </div>

        {/* ============================================================== */}
        {/* 3. INPUT CAPSULE (Signature DeepSeek Controls) */}
        {/* ============================================================== */}
        <div className="shrink-0 p-4 pt-1 max-w-3xl w-full mx-auto">
          {/* File attachment preview */}
          {attachedFiles.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              {attachedFiles.map((file, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-gray-100 dark:bg-[#1e2538] border border-gray-200 dark:border-[#2b354e] text-xs"
                >
                  <Paperclip className="w-3.5 h-3.5 text-[#4D6BFE]" />
                  <span className="truncate max-w-[140px]">{file.name}</span>
                  <button
                    onClick={() => setAttachedFiles((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-0.5 hover:text-red-400"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Rounded Input Container */}
          <div
            className={`rounded-2xl border transition-all shadow-sm ${
              theme === 'dark'
                ? 'bg-[#181e2d] border-[#252f47] focus-within:border-[#4D6BFE]'
                : 'bg-white border-gray-200 focus-within:border-[#4D6BFE]'
            }`}
          >
            {/* Textarea */}
            <textarea
              ref={textareaRef}
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  if (!isGenerating) handleSendMessage();
                }
              }}
              rows={2}
              placeholder={isGenerating ? 'DeepSeek is replying...' : 'Message DeepSeek...'}
              disabled={isGenerating}
              className="w-full pt-3 px-4 pb-2 bg-transparent text-[15px] resize-none focus:outline-none placeholder:text-gray-400 disabled:opacity-60 leading-relaxed font-sans"
            />

            {/* Bottom Controls: DeepThink, Search, Attach, Mic, Send */}
            <div className="flex items-center justify-between px-3 pb-3 pt-1">
              {/* Left Twin Action Buttons: [DeepThink (R1)] & [Search] & [+] */}
              <div className="flex items-center gap-2">
                {/* 🧠 DeepThink (R1) Button */}
                <button
                  type="button"
                  onClick={handleToggleDeepThink}
                  className={`py-1.5 px-2.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-95 ${
                    isDeepThink
                      ? 'bg-[#4D6BFE]/15 text-[#4D6BFE] border-[#4D6BFE]/40 shadow-xs'
                      : 'bg-transparent text-gray-400 border-gray-200 dark:border-[#2b354e] hover:text-inherit'
                  }`}
                  title={isDeepThink ? 'DeepThink: ON (Reasoning activated)' : 'DeepThink: OFF (Click to activate)'}
                >
                  <Brain className={`w-3.5 h-3.5 ${isDeepThink ? 'text-[#4D6BFE]' : 'text-gray-400'}`} />
                  <span>DeepThink (R1)</span>
                </button>

                {/* 🌐 Search Button */}
                <button
                  type="button"
                  onClick={() => setIsWebSearchActive((prev) => !prev)}
                  className={`py-1.5 px-2.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-95 ${
                    isWebSearchActive
                      ? 'bg-[#4D6BFE]/15 text-[#4D6BFE] border-[#4D6BFE]/40 shadow-xs'
                      : 'bg-transparent text-gray-400 border-gray-200 dark:border-[#2b354e] hover:text-inherit'
                  }`}
                  title={isWebSearchActive ? 'Web Search: ON' : 'Web Search: OFF'}
                >
                  <Globe className={`w-3.5 h-3.5 ${isWebSearchActive ? 'text-[#4D6BFE]' : 'text-gray-400'}`} />
                  <span>Search</span>
                </button>

                {/* File Attachment [+] */}
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  onChange={handleFileSelect}
                  className="hidden"
                  accept="image/*,text/*,.pdf,.csv,.json,.ts,.tsx,.js,.py,.doc,.docx"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="p-1.5 rounded-full text-gray-400 hover:text-inherit hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                  title="Attach file, PDF, or code"
                >
                  <Paperclip className="w-4 h-4" />
                </button>
              </div>

              {/* Right: Mic & Send / Stop Button */}
              <div className="flex items-center gap-2">
                {/* Voice / Mic Button */}
                <button
                  type="button"
                  onClick={toggleMic}
                  className={`p-1.5 rounded-full transition-all ${
                    micActive
                      ? 'bg-red-500 text-white animate-pulse'
                      : 'text-gray-400 hover:text-inherit'
                  }`}
                  title={micActive ? 'Listening... click to stop' : 'Voice input'}
                >
                  <Mic className="w-4 h-4" />
                </button>

                {/* Send / Stop Button */}
                {isGenerating ? (
                  <button
                    type="button"
                    onClick={handleStopGeneration}
                    className="w-8 h-8 rounded-full bg-gray-800 dark:bg-white text-white dark:text-gray-900 flex items-center justify-center hover:opacity-90 active:scale-95 transition-all shadow-md"
                    title="Stop generation"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSendMessage()}
                    disabled={!inputMessage.trim() && attachedFiles.length === 0}
                    className="w-8 h-8 rounded-full bg-[#4D6BFE] hover:bg-[#3B5DF7] disabled:opacity-40 disabled:hover:bg-[#4D6BFE] text-white flex items-center justify-center active:scale-95 transition-all shadow-md"
                    title="Send message"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* DeepSeek Disclaimer */}
          <p className="text-[11px] text-center text-gray-400 pt-2 font-sans select-none">
            DeepSeek can make mistakes. Verify important information.
          </p>
        </div>
      </main>

      {/* Live HTML Preview Sandbox Modal */}
      <LiveHtmlPreviewModal
        isOpen={htmlPreviewModalOpen}
        onClose={() => setHtmlPreviewModalOpen(false)}
        htmlCode={previewHtmlCode}
        title="DeepSeek Code Preview"
      />

      {/* Real-Time Voice Modal */}
      <VoiceDialogueModal
        isOpen={voiceOverlayOpen}
        onClose={() => setVoiceOverlayOpen(false)}
      />

      {/* Settings Modal (Clean DeepSeek Preferences) */}
      <SettingsModal
        isOpen={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        defaultTab="instructions"
      />
    </div>
  );
};
