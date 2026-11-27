import React, { useState, useEffect, useRef } from 'react';
import {
  Menu,
  Plus,
  Compass,
  Code2,
  Lightbulb,
  PenTool,
  Send,
  Mic,
  MicOff,
  Paperclip,
  Image as ImageIcon,
  FileText,
  Volume2,
  VolumeX,
  Copy,
  Check,
  RotateCw,
  ThumbsUp,
  ThumbsDown,
  Share2,
  Search,
  Settings,
  HelpCircle,
  Clock,
  Sparkles,
  ExternalLink,
  ChevronDown,
  Trash2,
  Pin,
  Edit2,
  Moon,
  Sun,
  Globe,
  SlidersHorizontal,
  CheckCircle2,
  BrainCircuit,
  Radio,
  FileCode,
  Play,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../services/api.js';
import { ChatSession, ChatMessage } from '../types/index.js';
import { LiveHtmlPreviewModal } from './LiveHtmlPreviewModal.js';
import { VoiceDialogueModal } from './VoiceDialogueModal.js';
import { SettingsModal } from './SettingsModal.js';
import { BlackOrbBot } from './BlackOrbBot.js';

// Iconic Google Gemini Sparkle Star SVG
export const GeminiStarIcon: React.FC<{ className?: string; size?: number }> = ({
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
      fill="url(#geminiGradientStar)"
    />
    <defs>
      <linearGradient
        id="geminiGradientStar"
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

// Google G Multicolor Icon
const GoogleGIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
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

export const GeminiWorkspace: React.FC = () => {
  const { user, setShowAuthModal } = useAuth();

  // Navigation & Theme
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [model, setModel] = useState<'gemini-2.5-flash' | 'gemini-1.5-pro' | 'gemini-ultra'>('gemini-2.5-flash');
  const [modelDropdownOpen, setModelDropdownOpen] = useState(false);
  const [toolsDropdownOpen, setToolsDropdownOpen] = useState(false);

  // Chats & Messages
  const [chats, setChats] = useState<ChatSession[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [currentChat, setCurrentChat] = useState<ChatSession | null>(null);
  const [loadingChats, setLoadingChats] = useState(true);

  // Prompt & Input
  const [inputPrompt, setInputPrompt] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [searchFilter, setSearchFilter] = useState('');

  // Gemini Signature Features
  const [enableWebSearch, setEnableWebSearch] = useState(false);
  const [enableDeepThink, setEnableDeepThink] = useState(false);

  // Modals
  const [voiceOverlayOpen, setVoiceOverlayOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [htmlPreviewModalOpen, setHtmlPreviewModalOpen] = useState(false);
  const [previewHtmlCode, setPreviewHtmlCode] = useState('');
  const [fileAttachments, setFileAttachments] = useState<string[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [activeMenuMessageId, setActiveMenuMessageId] = useState<string | null>(null);
  const [notificationMsg, setNotificationMsg] = useState<string | null>(null);

  // Renaming chat
  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [editTitleText, setEditTitleText] = useState('');

  const chatContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const speechRecognitionRef = useRef<any>(null);

  // Auto theme synchronization
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  // Load chats on mount
  useEffect(() => {
    loadChatList();
  }, []);

  const loadChatList = async () => {
    try {
      setLoadingChats(true);
      const list = await api.getChats();
      setChats(list);
      if (list.length > 0 && !activeChatId) {
        // keep empty on home or pick first
      }
    } catch (err) {
      console.error('Error fetching chats:', err);
    } finally {
      setLoadingChats(false);
    }
  };

  // Switch chat
  const handleSelectChat = async (chatId: string) => {
    try {
      setActiveChatId(chatId);
      const chat = await api.getChat(chatId);
      setCurrentChat(chat);
    } catch (err) {
      console.error('Failed to load chat:', err);
    }
  };

  // Start new chat
  const handleStartNewChat = () => {
    setActiveChatId(null);
    setCurrentChat(null);
    setInputPrompt('');
    setStreamingContent('');
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  // Auto scroll to bottom
  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [currentChat?.messages, streamingContent]);

  // Adjust textarea height dynamically
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputPrompt(e.target.value);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 220)}px`;
    }
  };

  // Send message
  const handleSendMessage = async (textToSend?: string) => {
    const prompt = (textToSend || inputPrompt).trim();
    if (!prompt || isStreaming) return;

    setInputPrompt('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    let targetChatId = activeChatId;

    // Create chat if none exists
    if (!targetChatId) {
      try {
        const titleSnippet = prompt.slice(0, 36) + (prompt.length > 36 ? '...' : '');
        const newChat = await api.createChat(titleSnippet);
        setChats((prev) => [newChat, ...prev]);
        setActiveChatId(newChat.id);
        setCurrentChat(newChat);
        targetChatId = newChat.id;
      } catch (err) {
        console.error('Could not create new chat:', err);
        return;
      }
    }

    const optimisticUserMsg: ChatMessage = {
      id: 'msg_user_' + Date.now(),
      role: 'user',
      content: prompt,
      timestamp: new Date().toISOString(),
    };

    setCurrentChat((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        messages: [...prev.messages, optimisticUserMsg],
      };
    });

    setIsStreaming(true);
    setStreamingContent('');

    let finalResponseText = '';
    let streamCompleted = false;

    try {
      await api.sendMessageStream(
        targetChatId,
        {
          content: prompt,
          model: model === 'gemini-1.5-pro' ? 'gemini-4-hydrogen' : 'gemini-3.1-flash-lite',
          fastMode: model !== 'gemini-1.5-pro',
          isResearch: enableWebSearch,
          isDeepThink: enableDeepThink,
        },
        {
          onChunk: (chunk) => {
            finalResponseText += chunk;
            setStreamingContent((prev) => prev + chunk);
          },
          onDone: (data) => {
            streamCompleted = true;
            if (data.chat) {
              setCurrentChat(data.chat);
            }
          },
          onError: (err) => {
            console.warn('Stream notice:', err?.message || err);
          },
        }
      );

      if (!streamCompleted) {
        try {
          const updatedChat = await api.getChat(targetChatId);
          setCurrentChat(updatedChat);
        } catch {
          // Ignore refresh error
        }
      }
      loadChatList();
    } catch (err: any) {
      const friendlyMsg =
        err?.friendlyError?.message ||
        err?.message ||
        "Gemi AI couldn't generate a response right now due to high demand. Please try again in a moment.";
      console.warn('Stream notice:', friendlyMsg);
      const fallbackMsg: ChatMessage = {
        id: 'msg_err_' + Date.now(),
        role: 'assistant',
        content: finalResponseText || friendlyMsg,
        timestamp: new Date().toISOString(),
      };
      setCurrentChat((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          messages: [...prev.messages, fallbackMsg],
        };
      });
    } finally {
      setIsStreaming(false);
      setStreamingContent('');
    }
  };

  // Speech Recognition (Google Web Speech API)
  const toggleListening = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      showToast('Speech recognition not supported in this browser.');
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

    recognition.onerror = () => {
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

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

  // Toast helper
  const showToast = (msg: string) => {
    setNotificationMsg(msg);
    setTimeout(() => setNotificationMsg(null), 3000);
  };

  // Copy to clipboard
  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    showToast('Copied to clipboard');
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Double check with Google Search
  const handleGoogleCheck = (text: string) => {
    const query = encodeURIComponent(text.slice(0, 100));
    window.open(`https://www.google.com/search?q=${query}`, '_blank');
  };

  // Delete chat
  const handleDeleteChat = async (chatId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.deleteChat(chatId);
      setChats((prev) => prev.filter((c) => c.id !== chatId));
      if (activeChatId === chatId) {
        handleStartNewChat();
      }
      showToast('Chat deleted');
    } catch (err) {
      console.error('Failed to delete chat:', err);
    }
  };

  // Save renamed chat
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
      console.error('Failed to rename chat:', err);
    }
  };

  // File upload simulation / local file reader
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const file = files[0];
    setFileAttachments((prev) => [...prev, file.name]);
    showToast(`Added attachment: ${file.name}`);
  };

  // Check code blocks for interactive preview
  const handleOpenCodePreview = (code: string) => {
    setPreviewHtmlCode(code);
    setHtmlPreviewModalOpen(true);
  };

  // Render markdown text & code snippets
  const renderMessageContent = (content: string) => {
    const parts = content.split(/(```[\s\S]*?```)/g);

    return parts.map((part, index) => {
      if (part.startsWith('```') && part.endsWith('```')) {
        const lines = part.slice(3, -3).trim().split('\n');
        const language = lines[0].trim();
        const code = lines.slice(1).join('\n');
        const isHtmlOrWeb =
          language === 'html' ||
          language === 'javascript' ||
          language === 'jsx' ||
          language === 'tsx' ||
          code.includes('<!DOCTYPE html>') ||
          code.includes('<html');

        return (
          <div
            key={index}
            className="my-4 rounded-xl overflow-hidden border border-[#2e2f30] bg-[#1e1f20] text-slate-100 font-mono text-xs shadow-md"
          >
            <div className="flex items-center justify-between px-4 py-2 bg-[#282a2c] border-b border-[#37393b] text-slate-400">
              <span className="font-sans font-medium uppercase tracking-wider text-[11px] text-slate-300">
                {language || 'code'}
              </span>
              <div className="flex items-center gap-2">
                {isHtmlOrWeb && (
                  <button
                    onClick={() => handleOpenCodePreview(code)}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-sans font-medium bg-[#1a73e8] text-white hover:bg-[#1557b0] transition-colors"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Live Preview</span>
                  </button>
                )}
                <button
                  onClick={() => copyToClipboard(code, `code_${index}`)}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-sans text-slate-300 hover:text-white hover:bg-[#37393b] transition-colors"
                >
                  {copiedId === `code_${index}` ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy code</span>
                    </>
                  )}
                </button>
              </div>
            </div>
            <pre className="p-4 overflow-x-auto text-[13px] leading-relaxed text-[#c4c7c5]">
              <code>{code}</code>
            </pre>
          </div>
        );
      }

      // Format bold, bullet lists, and paragraphs
      return (
        <div key={index} className="space-y-3 leading-relaxed font-sans text-[15px]">
          {part.split('\n\n').map((paragraph, pIdx) => {
            if (paragraph.startsWith('* ') || paragraph.startsWith('- ')) {
              const items = paragraph.split('\n');
              return (
                <ul key={pIdx} className="list-disc pl-5 space-y-1.5">
                  {items.map((item, itemIdx) => (
                    <li key={itemIdx}>{item.replace(/^[* -]\s+/, '')}</li>
                  ))}
                </ul>
              );
            }
            if (paragraph.startsWith('### ')) {
              return (
                <h3 key={pIdx} className="text-lg font-semibold text-white pt-2">
                  {paragraph.replace('### ', '')}
                </h3>
              );
            }
            if (paragraph.startsWith('## ')) {
              return (
                <h2 key={pIdx} className="text-xl font-bold text-white pt-3">
                  {paragraph.replace('## ', '')}
                </h2>
              );
            }
            return <p key={pIdx}>{paragraph}</p>;
          })}
        </div>
      );
    });
  };

  // Quick Starter Prompts
  const quickStarters = [
    {
      title: 'Help me write',
      desc: 'Draft a friendly follow-up email after a client presentation',
      icon: PenTool,
      color: 'from-amber-500/20 to-orange-500/10 text-amber-400',
    },
    {
      title: 'Analyze & Code',
      desc: 'Build an interactive 3D particle canvas animation in HTML & JavaScript',
      icon: Code2,
      color: 'from-blue-500/20 to-indigo-500/10 text-[#4A88F7]',
    },
    {
      title: 'Plan an itinerary',
      desc: 'Plan a 4-day trip to Tokyo exploring historic shrines and modern cafe culture',
      icon: Compass,
      color: 'from-emerald-500/20 to-teal-500/10 text-emerald-400',
    },
    {
      title: 'Explain concepts',
      desc: 'Explain quantum computing and superposition using simple real-world analogies',
      icon: Lightbulb,
      color: 'from-purple-500/20 to-pink-500/10 text-purple-400',
    },
  ];

  const filteredChats = chats.filter((c) =>
    (c.title || 'New conversation').toLowerCase().includes(searchFilter.toLowerCase())
  );

  return (
    <div
      className={`h-screen w-screen overflow-hidden flex font-sans ${
        theme === 'dark' ? 'bg-[#131314] text-[#e3e3e3]' : 'bg-[#ffffff] text-[#1f1f1f]'
      }`}
    >
      {/* Toast Notification */}
      {notificationMsg && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#282a2c] text-white text-xs font-medium shadow-2xl border border-white/10 flex items-center gap-2 animate-in fade-in slide-in-from-top duration-200">
          <CheckCircle2 className="w-4 h-4 text-[#4A88F7]" />
          <span>{notificationMsg}</span>
        </div>
      )}

      {/* Hidden File Input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileUpload}
        className="hidden"
        accept="image/*,.pdf,.doc,.docx,.txt,.csv,.json"
      />

      {/* LEFT COLLAPSIBLE SIDEBAR */}
      <aside
        className={`${
          sidebarOpen ? 'w-72' : 'w-0'
        } shrink-0 transition-all duration-300 ease-in-out border-r flex flex-col z-30 overflow-hidden ${
          theme === 'dark'
            ? 'bg-[#1e1f20] border-[#2e2f30]'
            : 'bg-[#f0f4f9] border-[#e3e3e3]'
        }`}
      >
        <div className="p-4 flex flex-col h-full w-72">
          {/* Top Bar with New Chat */}
          <div className="flex items-center justify-between mb-4">
            <button
              onClick={() => setSidebarOpen(false)}
              className="p-2 rounded-full hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
              title="Collapse menu"
            >
              <Menu className="w-5 h-5 text-gray-400" />
            </button>
            <button
              onClick={handleStartNewChat}
              className={`flex items-center gap-2.5 px-4 py-2.5 rounded-full font-medium text-sm transition-all shadow-sm ${
                theme === 'dark'
                  ? 'bg-[#131314] hover:bg-[#282a2c] text-white border border-[#2e2f30]'
                  : 'bg-white hover:bg-gray-50 text-gray-800 border border-gray-200'
              }`}
            >
              <Plus className="w-4 h-4 text-[#4A88F7]" />
              <span>New chat</span>
            </button>
          </div>

          {/* Search Conversations */}
          <div className="relative mb-3">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Search chats..."
              className={`w-full pl-9 pr-3 py-1.5 rounded-xl text-xs outline-none transition-colors ${
                theme === 'dark'
                  ? 'bg-[#131314] border border-[#2e2f30] text-white placeholder-gray-500 focus:border-[#4A88F7]'
                  : 'bg-white border border-gray-200 text-gray-900 placeholder-gray-400 focus:border-[#4A88F7]'
              }`}
            />
          </div>

          {/* Recent Conversations */}
          <div className="flex-1 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
            <div className="px-3 py-1 text-[11px] font-semibold text-gray-400 tracking-wider uppercase">
              Recent
            </div>

            {loadingChats ? (
              <div className="p-4 text-center text-xs text-gray-400">Loading chats...</div>
            ) : filteredChats.length === 0 ? (
              <div className="px-3 py-4 text-xs text-gray-400">No conversations yet</div>
            ) : (
              filteredChats.map((chat) => {
                const isActive = activeChatId === chat.id;
                return (
                  <div
                    key={chat.id}
                    onClick={() => handleSelectChat(chat.id)}
                    className={`group relative flex items-center justify-between px-3 py-2 rounded-xl text-xs cursor-pointer transition-all ${
                      isActive
                        ? theme === 'dark'
                          ? 'bg-[#282a2c] text-white font-medium'
                          : 'bg-[#d3e3fd] text-[#041e49] font-medium'
                        : theme === 'dark'
                        ? 'text-gray-300 hover:bg-[#282a2c]/60'
                        : 'text-gray-700 hover:bg-gray-200/60'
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
                          autoFocus
                          className="w-full bg-transparent border-b border-[#4A88F7] outline-none text-xs text-white"
                        />
                      </form>
                    ) : (
                      <span className="truncate pr-2">{chat.title || 'Conversation'}</span>
                    )}

                    <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingChatId(chat.id);
                          setEditTitleText(chat.title || '');
                        }}
                        className="p-1 hover:text-white transition-colors"
                        title="Rename"
                      >
                        <Edit2 className="w-3.5 h-3.5 text-gray-400 hover:text-white" />
                      </button>
                      <button
                        onClick={(e) => handleDeleteChat(chat.id, e)}
                        className="p-1 hover:text-red-400 transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-gray-400 hover:text-red-400" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Gems / AI Tools Section */}
          <div className="pt-3 border-t border-[#2e2f30] space-y-1 mb-2">
            <div className="px-3 py-1 text-[11px] font-semibold text-gray-400 tracking-wider uppercase flex items-center justify-between">
              <span>Gems & Capabilities</span>
              <Sparkles className="w-3 h-3 text-[#B865D6]" />
            </div>
            <button
              onClick={() => {
                setInputPrompt('Act as my dedicated Senior Coding Partner. Help me write and debug complex code.');
                if (textareaRef.current) textareaRef.current.focus();
              }}
              className="w-full text-left px-3 py-1.5 rounded-lg text-xs flex items-center gap-2 text-gray-300 hover:bg-[#282a2c]/60 transition-colors"
            >
              <Code2 className="w-3.5 h-3.5 text-[#4A88F7]" />
              <span>Coding Partner</span>
            </button>
            <button
              onClick={() => {
                setInputPrompt('You are a creative writing and strategic communication coach. Help me refine my pitch.');
                if (textareaRef.current) textareaRef.current.focus();
              }}
              className="w-full text-left px-3 py-1.5 rounded-lg text-xs flex items-center gap-2 text-gray-300 hover:bg-[#282a2c]/60 transition-colors"
            >
              <PenTool className="w-3.5 h-3.5 text-[#B865D6]" />
              <span>Writing Coach</span>
            </button>
          </div>

          {/* Bottom Sidebar Settings & User Profile */}
          <div className="pt-2 border-t border-[#2e2f30] space-y-1">
            <button
              onClick={() => setSettingsModalOpen(true)}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs text-gray-300 hover:bg-[#282a2c] transition-colors"
            >
              <Settings className="w-4 h-4 text-gray-400" />
              <span>Settings</span>
            </button>

            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs text-gray-300 hover:bg-[#282a2c] transition-colors"
            >
              <div className="flex items-center gap-3">
                {theme === 'dark' ? (
                  <Moon className="w-4 h-4 text-gray-400" />
                ) : (
                  <Sun className="w-4 h-4 text-amber-500" />
                )}
                <span>{theme === 'dark' ? 'Dark theme' : 'Light theme'}</span>
              </div>
              <span className="text-[10px] text-gray-400 uppercase">{theme}</span>
            </button>

            {/* Location indicator like real Gemini */}
            <div className="px-3 py-2 text-[11px] text-gray-500 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 inline-block" />
              <span className="truncate">San Francisco, CA · From your IP</span>
            </div>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 flex flex-col h-full min-w-0 relative">
        {/* TOP BAR / HEADER */}
        <header
          className={`h-16 px-4 sm:px-6 flex items-center justify-between border-b shrink-0 z-20 ${
            theme === 'dark'
              ? 'bg-[#131314]/90 border-[#2e2f30]'
              : 'bg-white/90 border-[#e3e3e3]'
          } backdrop-blur-md`}
        >
          {/* Left: Menu & Brand & Model Switcher */}
          <div className="flex items-center gap-3">
            {!sidebarOpen && (
              <button
                onClick={() => setSidebarOpen(true)}
                className="p-2 rounded-full hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
                title="Expand menu"
              >
                <Menu className="w-5 h-5 text-gray-400" />
              </button>
            )}

            {/* Gemini Brand Emblem */}
            <div className="flex items-center gap-2 select-none">
              <BlackOrbBot size={26} state={isStreaming ? 'thinking' : 'idle'} showShadow={false} />
              <span className="text-xl font-normal tracking-tight text-white font-sans">
                Gemini
              </span>
            </div>

            {/* Model Switcher Dropdown */}
            <div className="relative">
              <button
                onClick={() => setModelDropdownOpen(!modelDropdownOpen)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  theme === 'dark'
                    ? 'bg-[#1e1f20] hover:bg-[#282a2c] text-slate-200 border-[#2e2f30]'
                    : 'bg-[#f0f4f9] hover:bg-gray-200 text-gray-800 border-gray-300'
                }`}
              >
                <span>
                  {model === 'gemini-2.5-flash'
                    ? '2.5 Flash'
                    : model === 'gemini-1.5-pro'
                    ? '1.5 Pro'
                    : 'Gemini Ultra'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
              </button>

              {modelDropdownOpen && (
                <div
                  className={`absolute left-0 mt-2 w-56 rounded-2xl p-2 shadow-2xl border z-50 ${
                    theme === 'dark'
                      ? 'bg-[#1e1f20] border-[#2e2f30] text-slate-200'
                      : 'bg-white border-gray-200 text-gray-800'
                  }`}
                >
                  <button
                    onClick={() => {
                      setModel('gemini-2.5-flash');
                      setModelDropdownOpen(false);
                      showToast('Switched to Gemini 2.5 Flash');
                    }}
                    className={`w-full text-left p-2.5 rounded-xl text-xs flex flex-col gap-0.5 transition-colors ${
                      model === 'gemini-2.5-flash'
                        ? 'bg-[#4A88F7]/15 text-[#4A88F7]'
                        : 'hover:bg-white/5'
                    }`}
                  >
                    <div className="font-semibold flex items-center justify-between">
                      <span>Gemini 2.5 Flash</span>
                      {model === 'gemini-2.5-flash' && <Check className="w-3.5 h-3.5" />}
                    </div>
                    <span className="text-[11px] text-gray-400">
                      Fastest, responsive & multi-modal for everyday tasks
                    </span>
                  </button>

                  <button
                    onClick={() => {
                      setModel('gemini-1.5-pro');
                      setModelDropdownOpen(false);
                      showToast('Switched to Gemini 1.5 Pro');
                    }}
                    className={`w-full text-left p-2.5 rounded-xl text-xs flex flex-col gap-0.5 transition-colors ${
                      model === 'gemini-1.5-pro'
                        ? 'bg-[#B865D6]/15 text-[#B865D6]'
                        : 'hover:bg-white/5'
                    }`}
                  >
                    <div className="font-semibold flex items-center justify-between">
                      <span>Gemini 1.5 Pro</span>
                      {model === 'gemini-1.5-pro' && <Check className="w-3.5 h-3.5" />}
                    </div>
                    <span className="text-[11px] text-gray-400">
                      Complex reasoning, large coding projects & document synthesis
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-2">
            {/* Real-time Voice Chat button */}
            <button
              onClick={() => setVoiceOverlayOpen(true)}
              className="flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium bg-[#1e1f20] hover:bg-[#282a2c] text-white border border-[#2e2f30] transition-all shadow-sm"
              title="Start Gemini Live Voice"
            >
              <Radio className="w-3.5 h-3.5 text-[#E95C5A] animate-pulse" />
              <span className="hidden sm:inline">Gemini Live</span>
            </button>

            {/* Try Advanced Pill Button */}
            <button
              onClick={() => showToast('Gemini Advanced features are unlocked and 100% free.')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-gradient-to-r from-[#4A88F7] to-[#B865D6] text-white hover:opacity-95 shadow-md shadow-[#4A88F7]/20 transition-all"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Advanced Free</span>
            </button>

            {/* Google User Avatar / Account */}
            <button
              onClick={() => setShowAuthModal(true)}
              className="w-8 h-8 rounded-full overflow-hidden border border-[#2e2f30] hover:ring-2 hover:ring-[#4A88F7] transition-all flex items-center justify-center bg-[#282a2c]"
              title="Google Account"
            >
              {user?.avatar ? (
                <img src={user.avatar} alt="User" className="w-full h-full object-cover" />
              ) : (
                <span className="text-xs font-semibold text-white">
                  {(user?.name || 'C').charAt(0).toUpperCase()}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* CHAT / CONTENT VIEWPORT */}
        <div
          ref={chatContainerRef}
          className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6 custom-scrollbar"
        >
          <div className="max-w-3xl mx-auto min-h-full flex flex-col justify-between">
            {/* If no messages: Hero Gemini Screen */}
            {(!currentChat || currentChat.messages.length === 0) && (
              <div className="my-auto py-12 flex flex-col items-start space-y-8 animate-in fade-in duration-300">
                <div className="space-y-3">
                  <div className="flex items-center gap-4">
                    <BlackOrbBot size={64} state="idle" showShadow={true} />
                    <h1 className="text-4xl sm:text-5xl font-medium tracking-tight bg-gradient-to-r from-[#4A88F7] via-[#B865D6] to-[#E95C5A] bg-clip-text text-transparent">
                      Hello, {user?.name ? user.name.split(' ')[0] : 'Chandan'}
                    </h1>
                  </div>
                  <p className="text-2xl sm:text-3xl font-light text-[#8e918f]">
                    How can I help you today?
                  </p>
                </div>

                {/* 4 Quick Suggestion Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full pt-4">
                  {quickStarters.map((item, idx) => {
                    const IconComp = item.icon;
                    return (
                      <button
                        key={idx}
                        onClick={() => handleSendMessage(item.desc)}
                        className={`p-4 rounded-2xl text-left border transition-all duration-200 flex flex-col justify-between h-36 group ${
                          theme === 'dark'
                            ? 'bg-[#1e1f20] hover:bg-[#282a2c] border-[#2e2f30] hover:border-[#4A88F7]/50'
                            : 'bg-[#f0f4f9] hover:bg-white border-gray-200 hover:border-[#4A88F7]/50 shadow-sm'
                        }`}
                      >
                        <div className="space-y-1">
                          <span className="text-sm font-semibold text-white block">
                            {item.title}
                          </span>
                          <p className="text-xs text-gray-400 line-clamp-3 leading-relaxed">
                            {item.desc}
                          </p>
                        </div>
                        <div className="flex justify-end">
                          <div
                            className={`w-8 h-8 rounded-full bg-gradient-to-tr ${item.color} flex items-center justify-center transition-transform group-hover:scale-110`}
                          >
                            <IconComp className="w-4 h-4" />
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Conversation Messages */}
            {currentChat && currentChat.messages.length > 0 && (
              <div className="space-y-8 pb-32">
                {currentChat.messages.map((message) => {
                  const isUser = message.role === 'user';
                  const isSpeaking = speakingMessageId === message.id;

                  return (
                    <div
                      key={message.id}
                      className={`flex gap-4 ${isUser ? 'justify-end' : 'justify-start'} animate-in fade-in duration-200`}
                    >
                      {/* Assistant Avatar */}
                      {!isUser && (
                        <div className="shrink-0 mt-1">
                          <BlackOrbBot size={28} state="idle" showShadow={false} />
                        </div>
                      )}

                      {/* Message Content Bubble */}
                      <div className={`max-w-[85%] ${isUser ? 'order-1' : 'order-2'}`}>
                        {isUser ? (
                          <div
                            className={`px-5 py-3 rounded-3xl font-sans text-[15px] leading-relaxed shadow-sm ${
                              theme === 'dark'
                                ? 'bg-[#282a2c] text-white'
                                : 'bg-[#e9eef6] text-[#1f1f1f]'
                            }`}
                          >
                            {message.content}
                          </div>
                        ) : (
                          <div className="space-y-3">
                            <div className="text-[15px] leading-relaxed font-sans text-[#e3e3e3]">
                              {renderMessageContent(message.content)}
                            </div>

                            {/* Gemini Action Toolbar under response */}
                            <div className="flex items-center gap-1 text-gray-400 pt-2 border-t border-white/5">
                              <button
                                onClick={() => showToast('Feedback recorded')}
                                className="p-1.5 rounded-full hover:bg-white/10 hover:text-white transition-colors"
                                title="Good response"
                              >
                                <ThumbsUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => showToast('Feedback recorded')}
                                className="p-1.5 rounded-full hover:bg-white/10 hover:text-white transition-colors"
                                title="Bad response"
                              >
                                <ThumbsDown className="w-3.5 h-3.5" />
                              </button>

                              {/* Google Grounding Check button */}
                              <button
                                onClick={() => handleGoogleCheck(message.content)}
                                className="p-1.5 rounded-full hover:bg-white/10 hover:text-white transition-colors"
                                title="Double-check response with Google Search"
                              >
                                <GoogleGIcon className="w-3.5 h-3.5" />
                              </button>

                              {/* Listen / Text-to-Speech */}
                              <button
                                onClick={() => toggleSpeech(message.id, message.content)}
                                className={`p-1.5 rounded-full transition-colors ${
                                  isSpeaking
                                    ? 'text-[#4A88F7] bg-[#4A88F7]/20 animate-pulse'
                                    : 'hover:bg-white/10 hover:text-white'
                                }`}
                                title="Listen to response"
                              >
                                {isSpeaking ? (
                                  <VolumeX className="w-3.5 h-3.5" />
                                ) : (
                                  <Volume2 className="w-3.5 h-3.5" />
                                )}
                              </button>

                              {/* Copy response */}
                              <button
                                onClick={() => copyToClipboard(message.content, message.id)}
                                className="p-1.5 rounded-full hover:bg-white/10 hover:text-white transition-colors"
                                title="Copy response"
                              >
                                {copiedId === message.id ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>

                              {/* Share response */}
                              <button
                                onClick={() => {
                                  copyToClipboard(message.content, message.id);
                                  showToast('Response ready to share!');
                                }}
                                className="p-1.5 rounded-full hover:bg-white/10 hover:text-white transition-colors"
                                title="Share"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* User Avatar */}
                      {isUser && (
                        <div className="shrink-0 mt-1 order-2">
                          <div className="w-8 h-8 rounded-full overflow-hidden bg-[#282a2c] flex items-center justify-center text-xs font-semibold text-white border border-[#2e2f30]">
                            {(user?.name || 'C').charAt(0).toUpperCase()}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Streaming Assistant Response */}
                {isStreaming && (
                  <div className="flex gap-4 justify-start animate-in fade-in duration-200">
                    <div className="shrink-0 mt-1">
                      <BlackOrbBot size={28} state="thinking" showShadow={false} />
                    </div>
                    <div className="max-w-[85%] space-y-3">
                      <div className="text-[15px] leading-relaxed font-sans text-[#e3e3e3]">
                        {streamingContent ? (
                          renderMessageContent(streamingContent)
                        ) : (
                          <div className="flex items-center gap-2 text-gray-400 text-sm">
                            <span className="w-2 h-2 rounded-full bg-[#4A88F7] animate-ping" />
                            <span>Gemini is thinking...</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* FLOATING GEMINI INPUT CAPSULE (Pinned at Bottom) */}
        <div className="p-4 sm:p-6 w-full max-w-3xl mx-auto shrink-0 z-20">
          {/* Active file attachments chips */}
          {fileAttachments.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-2">
              {fileAttachments.map((file, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs bg-[#282a2c] border border-[#37393b] text-slate-200"
                >
                  <FileText className="w-3.5 h-3.5 text-[#4A88F7]" />
                  <span className="truncate max-w-[150px]">{file}</span>
                  <button
                    onClick={() => setFileAttachments((prev) => prev.filter((_, i) => i !== idx))}
                    className="hover:text-red-400"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Capsule Container */}
          <div
            className={`rounded-[28px] border p-2 sm:p-3 transition-all duration-200 shadow-xl ${
              theme === 'dark'
                ? 'bg-[#1e1f20] border-[#2e2f30] focus-within:border-white/20'
                : 'bg-[#f0f4f9] border-gray-200 focus-within:border-gray-400'
            }`}
          >
            {/* Multiline auto-expanding textarea */}
            <textarea
              ref={textareaRef}
              value={inputPrompt}
              onChange={handleInputChange}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
              rows={1}
              placeholder="Ask Gemini"
              className="w-full bg-transparent px-3 py-2 outline-none resize-none text-[15px] leading-relaxed text-slate-100 placeholder-gray-400 max-h-56"
            />

            {/* Bottom Actions Row inside the capsule */}
            <div className="flex items-center justify-between pt-1 px-1">
              {/* Left Action Buttons: Uploads & Grounding */}
              <div className="flex items-center gap-1">
                {/* Upload Button */}
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="p-2 rounded-full hover:bg-black/10 dark:hover:bg-white/10 text-gray-400 hover:text-white transition-colors"
                  title="Add files, photos, or documents"
                >
                  <Plus className="w-5 h-5" />
                </button>

                {/* Google Web Search Grounding toggle */}
                <button
                  onClick={() => {
                    setEnableWebSearch(!enableWebSearch);
                    showToast(
                      !enableWebSearch
                        ? 'Google Search Grounding activated'
                        : 'Standard mode active'
                    );
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                    enableWebSearch
                      ? 'bg-[#4A88F7]/20 text-[#4A88F7] border-[#4A88F7]/50'
                      : 'bg-transparent text-gray-400 border-transparent hover:bg-white/5'
                  }`}
                  title="Search the web with Google"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Search</span>
                </button>

                {/* Deep Reasoning toggle */}
                <button
                  onClick={() => {
                    setEnableDeepThink(!enableDeepThink);
                    showToast(
                      !enableDeepThink
                        ? 'Deep Reasoning & Thinking activated'
                        : 'Quick response mode active'
                    );
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                    enableDeepThink
                      ? 'bg-[#B865D6]/20 text-[#B865D6] border-[#B865D6]/50'
                      : 'bg-transparent text-gray-400 border-transparent hover:bg-white/5'
                  }`}
                  title="Enable deep reasoning analysis"
                >
                  <BrainCircuit className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Deep Think</span>
                </button>
              </div>

              {/* Right Action Buttons: Mic & Send */}
              <div className="flex items-center gap-1.5">
                {/* Speech recognition toggle */}
                <button
                  onClick={toggleListening}
                  className={`p-2 rounded-full transition-colors ${
                    isListening
                      ? 'bg-red-500/20 text-red-400 animate-pulse'
                      : 'hover:bg-black/10 dark:hover:bg-white/10 text-gray-400 hover:text-white'
                  }`}
                  title={isListening ? 'Stop listening' : 'Dictate with speech'}
                >
                  {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </button>

                {/* Send Button */}
                <button
                  onClick={() => handleSendMessage()}
                  disabled={!inputPrompt.trim() || isStreaming}
                  className={`p-2 rounded-full transition-all ${
                    inputPrompt.trim() && !isStreaming
                      ? 'bg-gradient-to-tr from-[#4A88F7] to-[#B865D6] text-white shadow-md shadow-[#4A88F7]/30 hover:scale-105 active:scale-95'
                      : 'bg-transparent text-gray-500 cursor-not-allowed'
                  }`}
                  title="Send message"
                >
                  <Send className="w-4 h-4 fill-current" />
                </button>
              </div>
            </div>
          </div>

          {/* Gemini Disclaimer */}
          <p className="text-[11px] text-center text-gray-500 pt-2 font-sans select-none">
            Gemini can make mistakes, including about people, so double-check it.
          </p>
        </div>
      </main>

      {/* Live HTML Preview Sandbox Modal */}
      <LiveHtmlPreviewModal
        isOpen={htmlPreviewModalOpen}
        onClose={() => setHtmlPreviewModalOpen(false)}
        htmlCode={previewHtmlCode}
        title="Gemini Code Runner & Preview"
      />

      {/* Real-Time Voice Modal */}
      <VoiceDialogueModal
        isOpen={voiceOverlayOpen}
        onClose={() => setVoiceOverlayOpen(false)}
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        defaultTab="instructions"
      />
    </div>
  );
};
