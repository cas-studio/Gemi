import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../services/api.js';
import type { ChatSession, ChatMessage } from '../types/index.js';
import { voiceInput } from '../services/voiceInputManager.js';
import { LiveHtmlPreviewModal } from './LiveHtmlPreviewModal.js';
import { ToolsStudioModal } from './ToolsStudioModal.js';
import { SettingsModal } from './SettingsModal.js';
import { VoiceDialogueModal } from './VoiceDialogueModal.js';
import { VideoStudioModal } from './VideoStudioModal.js';
import { ChartRenderer, type ChartDataPoint } from './ChartRenderer.js';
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
  PanelLeftClose,
  PanelLeft,
  X,
  Square,
  ArrowUp,
  Brain,
  Image as ImageIcon,
  Crown,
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
  Wrench,
  Settings,
  Film,
  Zap,
  Bot,
  FileCode,
  FileText,
  SlidersHorizontal,
  Code2,
  Youtube,
} from 'lucide-react';

interface AttachedFile {
  name: string;
  size: number;
  type: string;
  content: string;
}

// Iconic Claude Sunburst / Asterisk Logo in Terracotta (#d97757)
export const ClaudeAsteriskLogo: React.FC<{ className?: string; size?: number }> = ({
  className = '',
  size = 32,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`shrink-0 ${className}`}
  >
    <path
      d="M12 2C12.5523 2 13 2.44772 13 3V6.5C13 7.05228 12.5523 7.5 12 7.5C11.4477 7.5 11 7.05228 11 6.5V3C11 2.44772 11.4477 2 12 2Z"
      fill="#d97757"
    />
    <path
      d="M12 16.5C12.5523 16.5 13 16.9477 13 17.5V21C13 21.5523 12.5523 22 12 22C11.4477 22 11 21.5523 11 21V17.5C11 16.9477 11.4477 16.5 12 16.5Z"
      fill="#d97757"
    />
    <path
      d="M2 12C2 11.4477 2.44772 11 3 11H6.5C7.05228 11 7.5 11.4477 7.5 12C7.5 12.5523 7.05228 13 6.5 13H3C2.44772 13 2 12.5523 2 12Z"
      fill="#d97757"
    />
    <path
      d="M16.5 12C16.5 11.4477 16.9477 11 17.5 11H21C21.5523 11 22 11.4477 22 12C22 12.5523 21.5523 13 21 13H17.5C16.9477 13 16.5 12.5523 16.5 12Z"
      fill="#d97757"
    />
    <path
      d="M4.92893 4.92893C5.31946 4.53841 5.95262 4.53841 6.34315 4.92893L8.81802 7.40381C9.20854 7.79433 9.20854 8.42749 8.81802 8.81802C8.42749 9.20854 7.79433 9.20854 7.40381 8.81802L4.92893 6.34315C4.53841 5.95262 4.53841 5.31946 4.92893 4.92893Z"
      fill="#d97757"
    />
    <path
      d="M15.182 15.182C15.5725 14.7915 16.2057 14.7915 16.5962 15.182L19.0711 17.6569C19.4616 18.0474 19.4616 18.6805 19.0711 19.0711C18.6805 19.4616 18.0474 19.4616 17.6569 19.0711L15.182 16.5962C14.7915 16.2057 14.7915 15.5725 15.182 15.182Z"
      fill="#d97757"
    />
    <path
      d="M19.0711 4.92893C19.4616 5.31946 19.4616 5.95262 19.0711 6.34315L16.5962 8.81802C16.2057 9.20854 15.5725 9.20854 15.182 8.81802C14.7915 8.42749 14.7915 7.79433 15.182 7.40381L17.6569 4.92893C18.0474 4.53841 18.6805 4.53841 19.0711 4.92893Z"
      fill="#d97757"
    />
    <path
      d="M8.81802 15.182C9.20854 15.5725 9.20854 16.2057 8.81802 16.5962L6.34315 19.0711C5.95262 19.4616 5.31946 19.4616 4.92893 19.0711C4.53841 18.6805 4.53841 18.0474 4.92893 17.6569L7.40381 15.182C7.79433 14.7915 8.42749 14.7915 8.81802 15.182Z"
      fill="#d97757"
    />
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
    <div className="my-3 rounded-xl overflow-hidden border border-[#e5e3dc] dark:border-[#33322e] bg-[#f5f3ec] dark:bg-[#1a1916] text-[#1f1e1d] dark:text-[#f3f2ee] font-mono text-xs sm:text-sm shadow-sm">
      <div className="flex items-center justify-between px-3.5 py-1.5 bg-[#edeae1] dark:bg-[#23221e] border-b border-[#e5e3dc] dark:border-[#33322e] text-xs text-[#706e68] dark:text-[#9e9c94]">
        <span className="font-semibold text-[#d97757] uppercase tracking-wider text-[11px] font-sans">
          {language || 'code'}
        </span>
        <div className="flex items-center gap-1.5">
          {isHtml && onPreviewHtml && (
            <button
              type="button"
              onClick={() => onPreviewHtml(code)}
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[11px] font-sans font-bold hover:bg-emerald-500/30 transition-all"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>Live Preview</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-white dark:bg-[#2e2d28] border border-[#dcd9d0] dark:border-[#3e3d37] text-xs hover:bg-[#fcfbf9] transition-all font-sans"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span className="text-emerald-600 dark:text-emerald-400 font-sans">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span className="font-sans">Copy</span>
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

// Rich message parser for markdown, code, and tables
const MessageContent: React.FC<{
  content: string;
  onPreviewHtml?: (html: string) => void;
}> = ({ content, onPreviewHtml }) => {
  const parts = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-3 leading-relaxed text-[15px] sm:text-base break-words font-sans selection:bg-[#d97757]/20">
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

export const NeoBotWorkspace: React.FC = () => {
  const { user, openSubscriptionModal, subscription, refreshUsage, logout, openLoginModal } = useAuth();

  // App Theme: Claude Warm Cream (default) or Dark
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  // App States
  const [chats, setChats] = useState<ChatSession[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchFilter, setSearchFilter] = useState('');
  const [inputMessage, setInputMessage] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  // Model Selection (Default to active quota & ultra-fast Gemini 3.5 Flash Lite)
  const [currentModel, setCurrentModel] = useState<string>('gemini-3.1-flash-lite');
  const [modelDropdownOpen, setModelDropdownOpen] = useState(false);

  // Features Toggles - Fast Response Active by default for lightning-fast replies
  const [isWebSearchActive, setIsWebSearchActive] = useState(false);
  const [isDeepReasoning, setIsDeepReasoning] = useState(false);
  const [isAgentMode, setIsAgentMode] = useState(false);
  const [isQuickResponseMode, setIsQuickResponseMode] = useState(true);

  // Custom AI Personas
  const [selectedPersona, setSelectedPersona] = useState<
    'default' | 'architect' | 'storyteller' | 'youtube' | 'data_scientist'
  >('default');
  const [personaDropdownOpen, setPersonaDropdownOpen] = useState(false);

  // Modals on the Single Page
  const [toolsModalOpen, setToolsModalOpen] = useState(false);
  const [toolsDefaultCategory, setToolsDefaultCategory] = useState('youtube_titles');
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [settingsDefaultTab, setSettingsDefaultTab] = useState<'instructions' | 'memory' | 'usage' | 'admin' | 'privacy'>('instructions');
  const [voiceOverlayOpen, setVoiceOverlayOpen] = useState(false);
  const [videoStudioOpen, setVideoStudioOpen] = useState(false);
  const [htmlPreviewModalOpen, setHtmlPreviewModalOpen] = useState(false);
  const [previewHtmlCode, setPreviewHtmlCode] = useState('');
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  // Editing & Pinning chat titles
  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [editingChatTitle, setEditingChatTitle] = useState('');

  // Streaming & Message States
  const [streamingText, setStreamingText] = useState<string>('');
  const [attachedFiles, setAttachedFiles] = useState<AttachedFile[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [friendlyError, setFriendlyError] = useState<{ title: string; message: string; code?: string } | null>(null);
  const [feedbackGiven, setFeedbackGiven] = useState<Record<string, 'up' | 'down'>>({});

  // Speech Recognition (Mic)
  const [micActive, setMicActive] = useState(false);

  // Refs
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Dynamic greeting: "Happy [Weekday], [Name]"
  const greetingText = useMemo(() => {
    const dayName = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(new Date());
    const firstName = user?.name?.split(' ')[0] || 'Chandan';
    return `Happy ${dayName}, ${firstName}`;
  }, [user]);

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
        setSidebarOpen(false);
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

  const handleSaveRename = async (chatId: string) => {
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

  // Export Chat
  const handleExportChat = () => {
    if (!activeChat) return;
    const markdown = `# ${activeChat.title || 'Conversation'}\nDate: ${new Date(activeChat.createdAt).toLocaleDateString()}\n\n` +
      activeChat.messages
        .map((m) => `### ${m.role === 'user' ? 'User' : 'neo bot'}\n\n${m.content}\n`)
        .join('\n---\n\n');

    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(activeChat.title || 'neo-bot-chat').replace(/\s+/g, '_')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Switch Active Chat
  const handleSelectChat = (chatId: string) => {
    setActiveChatId(chatId);
    setFriendlyError(null);
    setSidebarOpen(false);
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

  // Speech Recognition (Mic dictation)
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
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Text-To-Speech Read Aloud
  const handleSpeak = (id: string, text: string) => {
    if (!('speechSynthesis' in window)) return;

    if (speakingMsgId === id) {
      window.speechSynthesis.cancel();
      setSpeakingMsgId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const cleanText = text.replace(/```[\s\S]*?```/g, '').replace(/[#*_`]/g, '');
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.rate = 1.05;
    utterance.onend = () => setSpeakingMsgId(null);
    utterance.onerror = () => setSpeakingMsgId(null);

    setSpeakingMsgId(id);
    window.speechSynthesis.speak(utterance);
  };

  // Send Message with Streaming & 3-Dot Animation
  const handleSendMessage = async (textToSend?: string) => {
    const rawContent = (textToSend || inputMessage).trim();
    if (!rawContent && attachedFiles.length === 0) return;

    setInputMessage('');
    setFriendlyError(null);

    // Ensure we have an active chat session immediately without extra round-trip
    let targetChatId = activeChatId;
    if (!targetChatId) {
      const titleSnippet = rawContent.slice(0, 32) || 'New Conversation';
      targetChatId = 'chat_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
      const optimisticChat: ChatSession = {
        id: targetChatId,
        userId: user?.id || 'guest',
        title: titleSnippet,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        pinned: false,
        archived: false,
        messages: [],
      };
      setChats((prev) => [optimisticChat, ...prev]);
      setActiveChatId(targetChatId);
    }

    // Append User Message to UI instantly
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

    // Set 3-dot thinking state
    setIsGenerating(true);
    setStreamingText('');

    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    // Check for Image generation command
    if (rawContent.startsWith('/image') || rawContent.startsWith('/draw')) {
      const cleanPrompt = rawContent.replace(/^\/(image|draw)\s*/i, '').trim();
      try {
        const genImage = await api.generateImage({
          prompt: cleanPrompt,
          aspectRatio: '1:1',
          style: 'photorealistic',
        });

        const imgUrl = (genImage as any).imageUrl || (genImage as any).url || '';
        const assistantMsg: ChatMessage = {
          id: 'msg_' + crypto.randomUUID(),
          role: 'assistant',
          content: `Here is your generated image for: **"${cleanPrompt}"**`,
          timestamp: new Date().toISOString(),
          image: {
            ...genImage,
            imageUrl: imgUrl,
          },
        };

        setChats((prev) =>
          prev.map((c) =>
            c.id === targetChatId ? { ...c, messages: [...c.messages, assistantMsg] } : c
          )
        );
        refreshUsage();
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        setFriendlyError({
          title: 'Image Studio Notice',
          message: msg,
        });
      } finally {
        setIsGenerating(false);
      }
      return;
    }

    // Build persona-conditioned prompt if persona is specialized
    let finalPrompt = rawContent;
    if (isAgentMode) {
      finalPrompt = `[AGENT MODE: Execute as autonomous multi-step agent]\nStep 1: Plan and break down the objective\nStep 2: Retrieve verified knowledge or code\nStep 3: Execute and synthesize the solution\nStep 4: Quality review and summary\n\nTask: ${rawContent}`;
    } else if (selectedPersona === 'architect') {
      finalPrompt = `[PERSONA: Principal Software Architect - Provide rigorous, clean code architecture, type definitions, and debugging]:\n${rawContent}`;
    } else if (selectedPersona === 'storyteller') {
      finalPrompt = `[PERSONA: Master Creative Writer & Storyteller - Craft compelling narratives with cinematic imagery and dialogue]:\n${rawContent}`;
    } else if (selectedPersona === 'youtube') {
      finalPrompt = `[PERSONA: Top YouTube & SEO Strategist - Optimize for high CTR, retention hooks, and search discoverability]:\n${rawContent}`;
    } else if (selectedPersona === 'data_scientist') {
      finalPrompt = `[PERSONA: Lead Data Scientist & Quantitative Analyst - Deliver mathematical precision, statistical analysis, and data insight]:\n${rawContent}`;
    }

    if (isQuickResponseMode) {
      finalPrompt += `\n[INSTRUCTION: Answer in under 2 concise, ultra-clear bullet points without fluff.]`;
    }

    // Standard Chat Streaming (Claude / ChatGPT speed)
    try {
      let accumulatedText = '';

      await api.sendMessageStream(
        targetChatId,
        {
          content: finalPrompt,
          model: currentModel,
          isResearch: isWebSearchActive,
          fastMode: isQuickResponseMode || !isAgentMode,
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
              title: 'neo bot Notice',
              message: err?.message || 'Streaming failed. Please try again.',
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

  // Regenerate / Retry last response
  const handleRegenerate = () => {
    if (!activeChat || activeChat.messages.length === 0) return;
    const lastUserMsg = [...activeChat.messages].reverse().find((m) => m.role === 'user');
    if (lastUserMsg) {
      handleSendMessage(lastUserMsg.content);
    }
  };

  // Share conversation
  const handleShare = async () => {
    if (!activeChat) return;
    const shareText = activeChat.messages
      .map((m) => `${m.role === 'user' ? 'User' : 'neo bot'}:\n${m.content}`)
      .join('\n\n');

    if (navigator.share) {
      try {
        await navigator.share({
          title: activeChat.title || 'neo bot conversation',
          text: shareText,
        });
      } catch {
        // user cancelled
      }
    } else {
      navigator.clipboard.writeText(shareText);
      alert('Conversation copied to clipboard!');
    }
  };

  // Open Live HTML preview
  const handleOpenHtmlPreview = (code: string, title?: string) => {
    setPreviewHtmlCode(code);
    setHtmlPreviewModalOpen(true);
  };

  // Filtered Chats (sorted with pinned chats first)
  const filteredChats = useMemo(() => {
    const list = [...chats].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
    if (!searchFilter.trim()) return list;
    return list.filter((c) => c.title.toLowerCase().includes(searchFilter.toLowerCase()));
  }, [chats, searchFilter]);

  // Claude & Gemini Model Options (Active quota models with zero-latency streaming)
  const models = [
    {
      id: 'gemini-3.5-flash-lite',
      name: 'Haiku 3.5 Flash',
      badge: '⚡ Instant (<500ms)',
      desc: 'Instant, lightweight responses with zero-latency streaming',
    },
    {
      id: 'gemini-3.5-flash',
      name: 'Sonnet 3.5 Medium',
      badge: '⚡ High Intelligence',
      desc: 'High-speed, intelligent responses for chat, coding, and writing',
    },
    {
      id: 'gemini-3.6-flash',
      name: 'Opus 3.5 Pro',
      badge: 'Pro Tier',
      desc: 'Deep Think reasoning, complex architecture & analysis',
    },
  ];

  const currentModelObj = models.find((m) => m.id === currentModel) || models[0];

  return (
    <div
      className={`flex h-screen w-full overflow-hidden font-sans select-none ${
        theme === 'light'
          ? 'bg-[#faf9f5] text-[#1f1e1d]'
          : 'bg-[#181817] text-[#f4f2ed]'
      }`}
    >
      {/* ============================================================== */}
      {/* 1. LEFT SIDEBAR (Claude style with Pins & Rename) */}
      {/* ============================================================== */}
      <aside
        className={`fixed lg:static top-0 bottom-0 left-0 z-40 w-72 flex flex-col transition-transform duration-200 ease-out border-r ${
          theme === 'light'
            ? 'bg-[#f5f3ec] border-[#e5e3dc]'
            : 'bg-[#141413] border-[#292825]'
        } ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:-ml-72'}`}
      >
        {/* Sidebar Header */}
        <div className="p-4 border-b border-inherit flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ClaudeAsteriskLogo size={24} />
            <div>
              <h1 className="font-bold text-base tracking-tight font-serif">neo bot</h1>
              <p className="text-[10px] text-[#8c8a83]">AI Chatbot Suite</p>
            </div>
          </div>

          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-[#8c8a83] hover:text-inherit"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* New Chat Primary Button */}
        <div className="p-3">
          <button
            onClick={handleNewChat}
            className={`w-full py-2.5 px-3.5 rounded-xl font-medium text-xs flex items-center justify-between transition-all border shadow-sm ${
              theme === 'light'
                ? 'bg-white hover:bg-[#faf9f5] border-[#e5e3dc] text-[#1f1e1d]'
                : 'bg-[#24231f] hover:bg-[#2b2a26] border-[#383733] text-white'
            }`}
          >
            <span className="flex items-center gap-2 font-medium">
              <Plus className="w-4 h-4 text-[#d97757]" />
              <span>Start new chat</span>
            </span>
            <kbd className="text-[10px] opacity-60">⌘K</kbd>
          </button>
        </div>

        {/* Search Conversations Input */}
        <div className="px-3 py-1">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#8c8a83] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search chat history..."
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className={`w-full rounded-lg pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-[#d97757] border ${
                theme === 'light'
                  ? 'bg-white border-[#e5e3dc] text-[#1f1e1d]'
                  : 'bg-[#1f1e1c] border-[#33322e] text-white'
              }`}
            />
          </div>
        </div>

        {/* Conversations History List with Pin & Rename */}
        <div className="flex-1 overflow-y-auto px-2 py-2 space-y-1">
          <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#8c8a83] flex items-center justify-between">
            <span>Conversations</span>
            <span className="font-mono text-[9px]">{chats.length}</span>
          </div>

          {filteredChats.length === 0 ? (
            <div className="p-4 text-center text-xs text-[#8c8a83] italic">No conversations yet</div>
          ) : (
            filteredChats.map((chat) => {
              const isActive = chat.id === activeChatId;
              const isEditing = editingChatId === chat.id;

              return (
                <div
                  key={chat.id}
                  onClick={() => !isEditing && handleSelectChat(chat.id)}
                  className={`group relative flex items-center justify-between px-3 py-2 rounded-xl text-xs cursor-pointer transition-all ${
                    isActive
                      ? theme === 'light'
                        ? 'bg-[#eae7dd] text-[#1f1e1d] font-semibold'
                        : 'bg-[#2b2a26] text-white font-semibold'
                      : 'text-[#6b6963] hover:text-inherit hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate pr-2 flex-1">
                    {chat.pinned ? (
                      <Pin className="w-3.5 h-3.5 shrink-0 text-[#d97757]" />
                    ) : (
                      <MessageSquare className="w-3.5 h-3.5 shrink-0 opacity-70" />
                    )}

                    {isEditing ? (
                      <input
                        type="text"
                        autoFocus
                        value={editingChatTitle}
                        onChange={(e) => setEditingChatTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveRename(chat.id);
                          if (e.key === 'Escape') setEditingChatId(null);
                        }}
                        onBlur={() => handleSaveRename(chat.id)}
                        className="bg-white/20 border border-white/20 rounded px-1.5 py-0.5 text-xs text-white focus:outline-none w-full"
                      />
                    ) : (
                      <span className="truncate">{chat.title || 'New Conversation'}</span>
                    )}
                  </div>

                  {/* Actions on hover: Pin, Rename, Delete */}
                  {!isEditing && (
                    <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 transition-opacity">
                      <button
                        onClick={(e) => handleTogglePinChat(chat.id, e)}
                        className={`p-1 rounded hover:text-[#d97757] ${chat.pinned ? 'text-[#d97757]' : 'text-[#8c8a83]'}`}
                        title={chat.pinned ? 'Unpin chat' : 'Pin chat to top'}
                      >
                        <Pin className="w-3 h-3" />
                      </button>

                      <button
                        onClick={(e) => handleStartRename(chat, e)}
                        className="p-1 rounded text-[#8c8a83] hover:text-inherit"
                        title="Rename conversation"
                      >
                        <Edit2 className="w-3 h-3" />
                      </button>

                      <button
                        onClick={(e) => handleDeleteChat(chat.id, e)}
                        className="p-1 rounded text-[#8c8a83] hover:text-red-500"
                        title="Delete chat"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Quick Tools Shortcuts in Sidebar */}
        <div className={`p-2.5 border-t space-y-1 ${theme === 'light' ? 'border-[#e5e3dc]' : 'border-[#292825]'}`}>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => {
                setToolsDefaultCategory('youtube_titles');
                setToolsModalOpen(true);
              }}
              className="p-2 rounded-xl border text-[11px] font-semibold flex items-center gap-1.5 transition-all text-slate-300 hover:text-white bg-white/5 border-white/5 hover:border-white/10"
            >
              <Wrench className="w-3.5 h-3.5 text-[#d97757]" />
              <span>AI Tools</span>
            </button>

            <button
              onClick={() => setVideoStudioOpen(true)}
              className="p-2 rounded-xl border text-[11px] font-semibold flex items-center gap-1.5 transition-all text-slate-300 hover:text-white bg-white/5 border-white/5 hover:border-white/10"
            >
              <Film className="w-3.5 h-3.5 text-purple-400" />
              <span>AI Video</span>
            </button>
          </div>
        </div>

        {/* Sidebar Bottom: Plan & Settings */}
        <div className={`p-3 border-t ${theme === 'light' ? 'border-[#e5e3dc]' : 'border-[#292825]'}`}>
          {/* Plan Widget */}
          <div
            onClick={() => openSubscriptionModal('plans')}
            className={`p-3 rounded-2xl border transition-all cursor-pointer group mb-2.5 ${
              theme === 'light'
                ? 'bg-white hover:border-[#d97757]/60 border-[#e5e3dc] shadow-sm'
                : 'bg-[#21201d] hover:border-[#d97757]/60 border-[#33322e]'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-500 flex items-center gap-1">
                <Crown className="w-3 h-3 text-emerald-500" />
                {subscription?.tierName || 'Free for All'}
              </span>
              <span className="text-[10px] text-[#8c8a83] group-hover:text-[#d97757] font-semibold transition-colors">
                100% Free →
              </span>
            </div>
            <p className="text-[11px] text-[#8c8a83] leading-snug">
              Founded by Chandan Shanbhag. Completely free for all.
            </p>
          </div>

          {/* User Profile & Settings */}
          <div className="flex items-center justify-between text-xs pt-1">
            <div className="flex items-center gap-2 truncate">
              <div className="w-6 h-6 rounded-full bg-[#d97757] text-white flex items-center justify-center text-[10px] font-bold shrink-0">
                {user?.name?.[0] || 'C'}
              </div>
              <span className="truncate font-medium text-[11px]">
                {user?.name || 'Chandan'}
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setSettingsModalOpen(true)}
                className="p-1 rounded text-[#8c8a83] hover:text-inherit"
                title="System Settings"
              >
                <Settings className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => {
                  if (user && user.role !== 'user') logout();
                  else openLoginModal();
                }}
                className="p-1 rounded text-[#8c8a83] hover:text-inherit"
                title={user ? 'Sign Out' : 'Sign In'}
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
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-sm lg:hidden transition-opacity"
        />
      )}

      {/* ============================================================== */}
      {/* 2. MAIN CLAUDE WORKSPACE */}
      {/* ============================================================== */}
      <main className="flex-1 flex flex-col h-full relative overflow-hidden">
        {/* Top Header Bar */}
        <header
          className={`h-14 px-4 flex items-center justify-between z-20 shrink-0 border-b ${
            theme === 'light'
              ? 'bg-[#faf9f5]/90 border-[#e5e3dc] backdrop-blur-md'
              : 'bg-[#181817]/90 border-[#292825] backdrop-blur-md'
          }`}
        >
          {/* Left: Sidebar Toggle + Model Selector */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen((prev) => !prev)}
              className="p-2 rounded-xl text-[#8c8a83] hover:text-inherit transition-colors"
              title="Toggle sidebar"
            >
              <PanelLeft className="w-5 h-5" />
            </button>

            {/* Persona Switcher Pill */}
            <div className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => setPersonaDropdownOpen((prev) => !prev)}
                className={`py-1 px-2.5 rounded-full border text-xs font-medium flex items-center gap-1.5 transition-all ${
                  theme === 'light'
                    ? 'bg-white border-[#e5e3dc] text-[#1f1e1d]'
                    : 'bg-[#24231f] border-[#383733] text-white'
                }`}
              >
                <Bot className="w-3.5 h-3.5 text-[#d97757]" />
                <span className="capitalize">
                  {selectedPersona === 'default'
                    ? 'Persona: Default'
                    : selectedPersona === 'architect'
                    ? 'Persona: Senior Architect'
                    : selectedPersona === 'storyteller'
                    ? 'Persona: Storyteller'
                    : selectedPersona === 'youtube'
                    ? 'Persona: YouTube & SEO'
                    : 'Persona: Data & Math'}
                </span>
                <ChevronDown className="w-3 h-3 text-[#8c8a83]" />
              </button>

              {personaDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setPersonaDropdownOpen(false)} />
                  <div
                    className={`absolute left-0 mt-2 w-64 border rounded-2xl shadow-xl p-2 z-50 space-y-1 animate-in fade-in zoom-in-95 duration-100 ${
                      theme === 'light'
                        ? 'bg-white border-[#e5e3dc] text-[#1f1e1d]'
                        : 'bg-[#24231f] border-[#383733] text-white'
                    }`}
                  >
                    {[
                      { id: 'default', label: 'Neo Default', desc: 'Balanced, thoughtful conversation' },
                      { id: 'architect', label: 'Senior Architect', desc: 'Code architecture, refactoring & debugging' },
                      { id: 'storyteller', label: 'Creative Storyteller', desc: 'Screenplays, narratives & creative prose' },
                      { id: 'youtube', label: 'YouTube & SEO Growth', desc: 'Viral titles, tags, descriptions & hooks' },
                      { id: 'data_scientist', label: 'Data & Math Scientist', desc: 'Step-by-step calculus, CSV analysis & stats' },
                    ].map((p) => (
                      <button
                        key={p.id}
                        onClick={() => {
                          setSelectedPersona(p.id as any);
                          setPersonaDropdownOpen(false);
                        }}
                        className={`w-full p-2 rounded-xl text-left text-xs transition-colors ${
                          selectedPersona === p.id
                            ? 'bg-[#d97757]/15 text-[#d97757] font-bold'
                            : 'hover:bg-black/5 dark:hover:bg-white/5'
                        }`}
                      >
                        <div className="font-semibold">{p.label}</div>
                        <div className="text-[10px] text-[#8c8a83]">{p.desc}</div>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Right Header Controls: Fast Reply, Agent Mode, Tools, Voice, Export, Theme, Upgrade */}
          <div className="flex items-center gap-2">
            {/* ⚡ Fast Reply Toggle */}
            <button
              onClick={() => setIsQuickResponseMode((prev) => !prev)}
              className={`py-1.5 px-3 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-95 border ${
                isQuickResponseMode
                  ? 'bg-amber-500/15 text-amber-500 border-amber-500/35 shadow-sm'
                  : 'bg-white/5 hover:bg-white/10 text-[#8c8a83] border-transparent'
              }`}
              title={isQuickResponseMode ? 'Fast Reply: ON (Sub-second response speed)' : 'Fast Reply: OFF (Standard speed)'}
            >
              <Zap className={`w-3.5 h-3.5 ${isQuickResponseMode ? 'text-amber-500 fill-amber-500 animate-pulse' : ''}`} />
              <span className="hidden sm:inline">{isQuickResponseMode ? '⚡ Fast Reply: ON' : 'Fast Reply'}</span>
            </button>

            {/* Agent Mode Toggle */}
            <button
              onClick={() => setIsAgentMode((prev) => !prev)}
              className={`py-1.5 px-3 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-95 border ${
                isAgentMode
                  ? 'bg-purple-500/20 text-purple-300 border-purple-500/40 shadow-sm'
                  : 'bg-white/5 hover:bg-white/10 text-[#8c8a83] border-transparent'
              }`}
              title="Multi-step autonomous agent mode"
            >
              <Sparkles className={`w-3.5 h-3.5 ${isAgentMode ? 'text-purple-400 animate-spin' : ''}`} />
              <span className="hidden md:inline">Agent Mode</span>
            </button>

            {/* Real-Time Voice Mode Button */}
            <button
              onClick={() => setVoiceOverlayOpen(true)}
              className="py-1.5 px-3 rounded-full bg-[#d97757]/15 hover:bg-[#d97757]/25 text-[#d97757] border border-[#d97757]/30 text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-95"
              title="Open Real-Time Voice Chat"
            >
              <Radio className="w-3.5 h-3.5 text-[#d97757] animate-pulse" />
              <span className="hidden sm:inline">Voice Mode</span>
            </button>

            {/* AI Tools Studio Button */}
            <button
              onClick={() => {
                setToolsDefaultCategory('youtube_titles');
                setToolsModalOpen(true);
              }}
              className="p-2 rounded-full border border-inherit hover:border-[#d97757] text-[#8c8a83] hover:text-[#d97757] transition-all"
              title="AI Tools & Generators"
            >
              <Wrench className="w-4 h-4" />
            </button>

            {/* Export Conversation Button */}
            {activeChat && activeChat.messages.length > 0 && (
              <button
                onClick={handleExportChat}
                className="p-2 rounded-full border border-inherit hover:border-cyan-500 text-[#8c8a83] hover:text-cyan-400 transition-all"
                title="Export conversation as Markdown"
              >
                <Download className="w-4 h-4" />
              </button>
            )}

            {/* Theme Toggle */}
            <button
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              className={`p-2 rounded-full border transition-all ${
                theme === 'light'
                  ? 'bg-white border-[#e5e3dc] text-[#6b6963] hover:text-[#1f1e1d]'
                  : 'bg-[#24231f] border-[#383733] text-[#a8a69f] hover:text-white'
              }`}
              title="Toggle Light/Dark Theme"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            {/* Free Pro Access Button */}
            <button
              onClick={() => openSubscriptionModal('plans')}
              className="py-1.5 px-3 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm active:scale-95 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
            >
              <Crown className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">100% Free Access</span>
            </button>
          </div>
        </header>

        {/* Center Scrollable Messages Feed */}
        <div className="flex-1 overflow-y-auto px-4 py-6 scroll-smooth">
          <div className="max-w-2xl mx-auto space-y-6">
            {/* Friendly Error Banner */}
            {friendlyError && (
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs flex items-start justify-between gap-3 animate-in fade-in">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold">{friendlyError.title}</h4>
                    <p className="mt-0.5">{friendlyError.message}</p>
                  </div>
                </div>
                <button
                  onClick={() => setFriendlyError(null)}
                  className="p-1 rounded text-amber-500 hover:opacity-80"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* ============================================================== */}
            {/* HERO / EMPTY STATE: CLAUDE GREETING + SUGGESTED PROMPTS */}
            {/* ============================================================== */}
            {(!activeChat || activeChat.messages.length === 0) && (
              <div className="py-12 sm:py-16 text-center space-y-6 animate-in fade-in duration-200">
                {/* Terracotta Sunburst Logo */}
                <div className="flex justify-center mb-1">
                  <ClaudeAsteriskLogo size={44} />
                </div>

                {/* Greeting in Serif: "Happy Tuesday, Chandan" */}
                <h2 className="text-3xl sm:text-4xl font-normal tracking-tight font-serif">
                  {greetingText}
                </h2>

                {/* Suggested Prompts Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-xl mx-auto text-left pt-2">
                  <button
                    onClick={() =>
                      handleSendMessage(
                        'Build an interactive landing page in HTML with Tailwind CSS and JavaScript for a modern design studio.'
                      )
                    }
                    className="p-3 rounded-2xl border text-xs text-left transition-all hover:border-[#d97757]/60 bg-white/5 border-inherit shadow-sm group active:scale-98"
                  >
                    <div className="font-bold flex items-center gap-1.5 mb-0.5 group-hover:text-[#d97757] transition-colors">
                      <FileCode className="w-3.5 h-3.5 text-[#d97757]" />
                      <span>Website Builder</span>
                    </div>
                    <p className="text-[11px] text-[#8c8a83]">
                      Generate complete single-file website with live preview sandbox
                    </p>
                  </button>

                  <button
                    onClick={() =>
                      handleSendMessage(
                        'Debug this React code and fix the infinite re-render loop in useEffect with proper dependency array.'
                      )
                    }
                    className="p-3 rounded-2xl border text-xs text-left transition-all hover:border-cyan-500/60 bg-white/5 border-inherit shadow-sm group active:scale-98"
                  >
                    <div className="font-bold flex items-center gap-1.5 mb-0.5 group-hover:text-cyan-400 transition-colors">
                      <Code2 className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Code Debugging</span>
                    </div>
                    <p className="text-[11px] text-[#8c8a83]">
                      Step-by-step root cause analysis and refactored code
                    </p>
                  </button>

                  <button
                    onClick={() =>
                      handleSendMessage(
                        'Generate 5 viral YouTube video titles and high-CTR hooks for an AI documentary.'
                      )
                    }
                    className="p-3 rounded-2xl border text-xs text-left transition-all hover:border-red-500/60 bg-white/5 border-inherit shadow-sm group active:scale-98"
                  >
                    <div className="font-bold flex items-center gap-1.5 mb-0.5 group-hover:text-red-400 transition-colors">
                      <Youtube className="w-3.5 h-3.5 text-red-500" />
                      <span>YouTube & SEO Growth</span>
                    </div>
                    <p className="text-[11px] text-[#8c8a83]">
                      High-converting titles, descriptions, and 30 master tags
                    </p>
                  </button>

                  <button
                    onClick={() =>
                      handleSendMessage(
                        '/image A breathtaking cinematic visual of an ancient library in space with constellations glowing through glass domes, 8K ultra-detailed'
                      )
                    }
                    className="p-3 rounded-2xl border text-xs text-left transition-all hover:border-purple-500/60 bg-white/5 border-inherit shadow-sm group active:scale-98"
                  >
                    <div className="font-bold flex items-center gap-1.5 mb-0.5 group-hover:text-purple-400 transition-colors">
                      <ImageIcon className="w-3.5 h-3.5 text-purple-400" />
                      <span>AI Image Studio</span>
                    </div>
                    <p className="text-[11px] text-[#8c8a83]">
                      Photorealistic 4K render powered by Google Imagen
                    </p>
                  </button>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* MESSAGE THREAD (User & Assistant) */}
            {/* ============================================================== */}
            {activeChat &&
              activeChat.messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col animate-neo-slide-up ${
                      isUser ? 'items-end' : 'items-start'
                    }`}
                  >
                    {/* User Bubble (Right side capsule) */}
                    {isUser ? (
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-[15px] font-sans border shadow-sm ${
                          theme === 'light'
                            ? 'bg-[#f0eee6] text-[#1f1e1d] border-[#e5e3dc]'
                            : 'bg-[#2e2d2a] text-[#f4f2ed] border-[#3a3936]'
                        }`}
                      >
                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="mb-2 flex flex-wrap gap-1.5">
                            {msg.attachments.map((file, fIdx) => (
                              <span
                                key={fIdx}
                                className="text-[11px] px-2 py-0.5 rounded-lg bg-black/10 dark:bg-white/10 flex items-center gap-1"
                              >
                                <Paperclip className="w-3 h-3" />
                                <span className="truncate max-w-[140px]">{file.name}</span>
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="whitespace-pre-wrap select-text">{msg.content}</div>
                      </div>
                    ) : (
                      /* Assistant Message (Left side clean font) */
                      <div className="w-full space-y-2 text-left pl-0.5">
                        <MessageContent
                          content={msg.content}
                          onPreviewHtml={(code) => handleOpenHtmlPreview(code, 'Website Sandbox Preview')}
                        />

                        {/* Embedded Generated Image */}
                        {msg.image && (() => {
                          const imgUrl = (msg.image as any).imageUrl || (msg.image as any).url || '';
                          return (
                            <div className="mt-3 rounded-2xl overflow-hidden border border-inherit shadow-md bg-black/40 relative group">
                              <img
                                src={imgUrl}
                                alt="Generated Art"
                                className="w-full max-h-96 object-cover cursor-pointer hover:scale-[1.01] transition-transform"
                                onClick={() => setPreviewImage(imgUrl)}
                              />
                              <div className="p-3 bg-[#111]/90 flex items-center justify-between text-xs text-white">
                                <span className="truncate pr-2 font-medium">{msg.image.prompt}</span>
                                <a
                                  href={imgUrl}
                                  download="neo-bot-art.png"
                                  target="_blank"
                                  rel="noreferrer"
                                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center gap-1 shrink-0"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>Download</span>
                                </a>
                              </div>
                            </div>
                          );
                        })()}

                        {/* Citations if available */}
                        {msg.citations && msg.citations.length > 0 && (
                          <div className="mt-3 pt-2 border-t border-inherit/40 text-xs">
                            <div className="text-[11px] font-semibold text-[#8c8a83] mb-1 flex items-center gap-1">
                              <Globe className="w-3 h-3 text-[#d97757]" />
                              <span>Verified Web Sources</span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {msg.citations.map((cite, cIdx) => (
                                <a
                                  key={cIdx}
                                  href={cite.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className={`px-2 py-0.5 rounded text-[11px] flex items-center gap-1 border transition-all ${
                                    theme === 'light'
                                      ? 'bg-white border-[#e5e3dc] text-[#d97757] hover:underline'
                                      : 'bg-[#24231f] border-[#383733] text-[#e0896c] hover:underline'
                                  }`}
                                >
                                  <ExternalLink className="w-2.5 h-2.5" />
                                  <span className="truncate max-w-[180px]">{cite.title}</span>
                                </a>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Action Icons Row: Copy, Share, Listen TTS, Thumbs Up, Thumbs Down, Retry */}
                        <div className="pt-2 flex items-center justify-between text-[#8c8a83] text-xs">
                          <div className="flex items-center gap-1">
                            {/* Copy button */}
                            <button
                              onClick={() => handleCopyMessage(msg.id, msg.content)}
                              className="p-1.5 rounded-lg hover:text-inherit hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                              title="Copy response"
                            >
                              {copiedId === msg.id ? (
                                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                              ) : (
                                <Copy className="w-4 h-4" />
                              )}
                            </button>

                            {/* Share button */}
                            <button
                              onClick={handleShare}
                              className="p-1.5 rounded-lg hover:text-inherit hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                              title="Share response"
                            >
                              <Share2 className="w-4 h-4" />
                            </button>

                            {/* Text to Speech Read Aloud */}
                            <button
                              onClick={() => handleSpeak(msg.id, msg.content)}
                              className={`p-1.5 rounded-lg hover:text-inherit hover:bg-black/5 dark:hover:bg-white/5 transition-colors ${
                                speakingMsgId === msg.id ? 'text-[#d97757]' : ''
                              }`}
                              title={speakingMsgId === msg.id ? 'Stop reading' : 'Read aloud (TTS)'}
                            >
                              {speakingMsgId === msg.id ? (
                                <VolumeX className="w-4 h-4 text-[#d97757] animate-pulse" />
                              ) : (
                                <Volume2 className="w-4 h-4" />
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
                                feedbackGiven[msg.id] === 'up' ? 'text-[#d97757]' : ''
                              }`}
                              title="Good response"
                            >
                              <ThumbsUp className="w-4 h-4" />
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
                                feedbackGiven[msg.id] === 'down' ? 'text-[#d97757]' : ''
                              }`}
                              title="Bad response"
                            >
                              <ThumbsDown className="w-4 h-4" />
                            </button>

                            {/* Retry / Regenerate */}
                            <button
                              onClick={handleRegenerate}
                              className="p-1.5 rounded-lg hover:text-inherit hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                              title="Regenerate response"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* Claude Disclaimer */}
                        <p className="text-[11px] text-[#8c8a83] pt-0.5">
                          neo bot is AI and can make mistakes.
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}

            {/* ============================================================== */}
            {/* 3-DOT / TERRACOTTA DOT ANIMATION (Exact match to video) */}
            {/* ============================================================== */}
            {isGenerating && !streamingText && (
              <div className="flex items-center gap-2 py-3 pl-1 animate-in fade-in duration-150">
                {/* Glowing Terracotta Breathing Dot */}
                <span className="w-3 h-3 rounded-full bg-[#d97757] animate-claude-dot inline-block shadow-sm shadow-[#d97757]/40" />

                {/* 3-Dot Staggered Bounce Animation */}
                <div className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#d97757]/80 animate-claude-dot-1 inline-block" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#d97757]/80 animate-claude-dot-2 inline-block" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#d97757]/80 animate-claude-dot-3 inline-block" />
                </div>
              </div>
            )}

            {/* LIVE STREAMING TEXT */}
            {isGenerating && streamingText && (
              <div className="w-full text-left pl-0.5 space-y-2 animate-neo-slide-up">
                <div className="whitespace-pre-wrap select-text leading-relaxed text-[15px] sm:text-base font-sans">
                  {streamingText}
                  <span className="inline-block w-1.5 h-4 ml-1 bg-[#d97757] animate-neo-cursor align-middle rounded-sm" />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* ============================================================== */}
        {/* 3. CLAUDE BOTTOM DOCKED INPUT BAR WITH TOOLBAR */}
        {/* ============================================================== */}
        <div className="p-3 sm:p-5 max-w-2xl w-full mx-auto z-20 shrink-0">
          {/* Quick Capability Toggles above input */}
          <div className="flex items-center justify-between px-2 mb-1.5 text-xs">
            <div className="flex items-center gap-2 overflow-x-auto py-0.5">
              {/* Web Search Grounding Toggle */}
              <button
                type="button"
                onClick={() => setIsWebSearchActive((prev) => !prev)}
                className={`py-1 px-2.5 rounded-full border text-[11px] font-semibold flex items-center gap-1 transition-all ${
                  isWebSearchActive
                    ? 'bg-[#d97757]/20 border-[#d97757] text-[#d97757]'
                    : 'bg-white/5 border-inherit text-[#8c8a83] hover:text-inherit'
                }`}
                title="Web search grounding with live sources"
              >
                <Globe className="w-3 h-3" />
                <span>Web Search</span>
              </button>

              {/* Deep Reasoning Toggle */}
              <button
                type="button"
                onClick={() => setIsDeepReasoning((prev) => !prev)}
                className={`py-1 px-2.5 rounded-full border text-[11px] font-semibold flex items-center gap-1 transition-all ${
                  isDeepReasoning
                    ? 'bg-purple-500/20 border-purple-500 text-purple-400'
                    : 'bg-white/5 border-inherit text-[#8c8a83] hover:text-inherit'
                }`}
                title="Extended chain-of-thought deep reasoning"
              >
                <Brain className="w-3 h-3" />
                <span>Deep Think</span>
              </button>

              {/* Quick Response Mode Toggle */}
              <button
                type="button"
                onClick={() => setIsQuickResponseMode((prev) => !prev)}
                className={`py-1 px-2.5 rounded-full border text-[11px] font-semibold flex items-center gap-1 transition-all ${
                  isQuickResponseMode
                    ? 'bg-amber-500/20 border-amber-500 text-amber-400'
                    : 'bg-white/5 border-inherit text-[#8c8a83] hover:text-inherit'
                }`}
                title="Concise high-speed answers"
              >
                <Zap className="w-3 h-3" />
                <span>Quick Mode</span>
              </button>
            </div>

            {/* Free Access Badge */}
            {(!activeChat || activeChat.messages.length === 0) && (
              <button
                onClick={() => openSubscriptionModal('plans')}
                className="text-emerald-500 hover:underline font-semibold text-xs shrink-0 ml-2"
              >
                100% Free for All
              </button>
            )}
          </div>

          {/* Attachment preview pills */}
          {attachedFiles.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2 px-2">
              {attachedFiles.map((file, index) => (
                <div
                  key={index}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs border ${
                    theme === 'light'
                      ? 'bg-white border-[#e5e3dc] text-[#d97757]'
                      : 'bg-[#24231f] border-[#383733] text-[#e0896c]'
                  }`}
                >
                  <Paperclip className="w-3.5 h-3.5" />
                  <span className="truncate max-w-[160px] font-medium">{file.name}</span>
                  <button
                    onClick={() => setAttachedFiles((prev) => prev.filter((_, i) => i !== index))}
                    className="hover:text-red-500 p-0.5"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Rounded Input Container (Exact Claude shape & controls) */}
          <div
            className={`rounded-2xl border transition-all shadow-sm ${
              theme === 'light'
                ? 'bg-white border-[#e5e3dc] focus-within:border-[#c5c2b8]'
                : 'bg-[#252422] border-[#383734] focus-within:border-[#4d4b47]'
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
              placeholder={isGenerating ? 'Sending...' : 'Reply to neo bot...'}
              disabled={isGenerating}
              className="w-full pt-3.5 px-4 pb-2 bg-transparent text-[15px] resize-none focus:outline-none placeholder:text-[#8c8a83] disabled:opacity-60 leading-relaxed font-sans"
            />

            {/* Bottom Controls Row: [+] [Model Selector] [Mic] [Send Button] */}
            <div className="flex items-center justify-between px-3 pb-3 pt-1">
              {/* Left: [+] file attachment button + Model selector pill */}
              <div className="flex items-center gap-2">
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
                  className={`p-1.5 rounded-full text-[#8c8a83] hover:text-inherit transition-colors ${
                    theme === 'light' ? 'hover:bg-[#f0eee6]' : 'hover:bg-white/10'
                  }`}
                  title="Attach file, PDF, or image"
                >
                  <Plus className="w-5 h-5" />
                </button>

                {/* Model Selector Pill (e.g. Sonnet 3.5 Medium) */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setModelDropdownOpen((prev) => !prev)}
                    className={`py-1.5 px-3 rounded-full border flex items-center gap-1.5 text-xs font-medium transition-all active:scale-95 ${
                      theme === 'light'
                        ? 'bg-[#f5f3ec] hover:bg-[#eae7dd] border-[#e5e3dc] text-[#1f1e1d]'
                        : 'bg-[#1c1b18] hover:bg-[#2e2d28] border-[#383733] text-[#f4f2ed]'
                    }`}
                  >
                    <span>{currentModelObj.name}</span>
                    <ChevronDown className="w-3 h-3 text-[#8c8a83]" />
                  </button>

                  {modelDropdownOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setModelDropdownOpen(false)}
                      />
                      <div
                        className={`absolute left-0 bottom-full mb-2 w-72 border rounded-2xl shadow-xl p-2 z-50 space-y-1 animate-in fade-in zoom-in-95 duration-100 ${
                          theme === 'light'
                            ? 'bg-white border-[#e5e3dc] text-[#1f1e1d]'
                            : 'bg-[#24231f] border-[#383733] text-white'
                        }`}
                      >
                        <div className="px-2 py-1 text-[10px] uppercase font-bold text-[#8c8a83]">
                          Choose Engine
                        </div>
                        {models.map((m) => (
                          <button
                            key={m.id}
                            onClick={() => {
                              setCurrentModel(m.id);
                              setModelDropdownOpen(false);
                            }}
                            className={`w-full p-2.5 rounded-xl text-left transition-all flex flex-col gap-0.5 ${
                              currentModel === m.id
                                ? 'bg-[#d97757]/15 text-[#d97757] font-semibold'
                                : 'hover:bg-black/5 dark:hover:bg-white/5'
                            }`}
                          >
                            <div className="flex items-center justify-between text-xs font-bold">
                              <span>{m.name}</span>
                              <span className="text-[10px] font-normal px-1.5 py-0.2 rounded bg-black/5 dark:bg-white/10">
                                {m.badge}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#8c8a83]">{m.desc}</p>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                {/* ⚡ Fast Mode Toggle Pill */}
                <button
                  type="button"
                  onClick={() => setIsQuickResponseMode((prev) => !prev)}
                  className={`py-1.5 px-2.5 rounded-full border flex items-center gap-1 text-xs font-medium transition-all active:scale-95 ${
                    isQuickResponseMode
                      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/40 shadow-sm'
                      : 'bg-black/5 dark:bg-white/5 text-[#8c8a83] border-transparent hover:text-inherit'
                  }`}
                  title={isQuickResponseMode ? '⚡ Ultra-fast reply active (<200ms TTFT)' : 'Click to enable ultra-fast replies'}
                >
                  <Zap className={`w-3.5 h-3.5 ${isQuickResponseMode ? 'text-amber-500 fill-amber-500' : ''}`} />
                  <span className="hidden sm:inline">{isQuickResponseMode ? '⚡ Fast: ON' : 'Fast: OFF'}</span>
                </button>
              </div>

              {/* Right: Mic Button + Terracotta Send Button (or Stop Button) */}
              <div className="flex items-center gap-2">
                {/* Voice / Mic Button */}
                <button
                  type="button"
                  onClick={toggleMic}
                  className={`p-2 rounded-full transition-all ${
                    micActive
                      ? 'bg-red-500 text-white animate-pulse'
                      : 'text-[#8c8a83] hover:text-inherit'
                  }`}
                  title={micActive ? 'Listening... click to stop' : 'Voice input'}
                >
                  <Mic className="w-5 h-5" />
                </button>

                {/* Send / Stop Button */}
                {isGenerating ? (
                  <button
                    type="button"
                    onClick={handleStopGeneration}
                    className="w-8 h-8 rounded-full bg-[#1f1e1d] dark:bg-white text-white dark:text-[#1f1e1d] flex items-center justify-center hover:opacity-90 active:scale-95 transition-all shadow-md"
                    title="Stop generation"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSendMessage()}
                    disabled={!inputMessage.trim() && attachedFiles.length === 0}
                    className="w-8 h-8 rounded-full bg-[#d97757] hover:bg-[#c66042] disabled:opacity-40 text-white flex items-center justify-center active:scale-95 transition-all shadow-md"
                    title="Send message"
                  >
                    <ArrowUp className="w-4 h-4 stroke-[2.5]" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* ============================================================== */}
      {/* 4. MODALS (Single Page Architecture) */}
      {/* ============================================================== */}
      {/* AI Tools & Studio Modal */}
      <ToolsStudioModal
        isOpen={toolsModalOpen}
        onClose={() => setToolsModalOpen(false)}
        defaultCategory={toolsDefaultCategory}
        onSendToChat={(promptText) => {
          handleSendMessage(promptText);
        }}
        onPreviewHtml={(code, title) => {
          handleOpenHtmlPreview(code, title);
        }}
      />

      {/* Settings Modal (Custom Instructions, Memory, Usage, Admin, Privacy) */}
      <SettingsModal
        isOpen={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        defaultTab={settingsDefaultTab}
      />

      {/* Real-Time Voice Mode Modal */}
      <VoiceDialogueModal
        isOpen={voiceOverlayOpen}
        onClose={() => setVoiceOverlayOpen(false)}
        onSendUserVoiceText={(query) => {
          // Keep chat in sync with spoken conversation
          handleSendMessage(query);
        }}
      />

      {/* AI Video Studio Modal */}
      <VideoStudioModal
        isOpen={videoStudioOpen}
        onClose={() => setVideoStudioOpen(false)}
        onSendToChat={(promptText) => handleSendMessage(promptText)}
      />

      {/* Live HTML Preview Sandbox Modal */}
      <LiveHtmlPreviewModal
        isOpen={htmlPreviewModalOpen}
        onClose={() => setHtmlPreviewModalOpen(false)}
        htmlCode={previewHtmlCode}
        title="Live Code & Website Preview"
      />

      {/* Full-Screen Image Lightbox Preview */}
      {previewImage && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md animate-in fade-in"
          onClick={() => setPreviewImage(null)}
        >
          <div className="relative max-w-4xl max-h-[90vh]">
            <img
              src={previewImage}
              alt="Enlarged Art"
              className="w-full h-full object-contain rounded-2xl shadow-2xl"
            />
            <button
              onClick={() => setPreviewImage(null)}
              className="absolute top-3 right-3 p-2 rounded-full bg-black/60 text-white hover:bg-black/90 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
