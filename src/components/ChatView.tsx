import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../services/api.js';
import type { ChatSession, ChatMessage } from '../types/index.js';
import {
  Send,
  Plus,
  Trash2,
  Pin,
  Archive,
  Search,
  Paperclip,
  Image as ImageIcon,
  Mic,
  MicOff,
  Volume2,
  Copy,
  Check,
  RotateCcw,
  Sparkles,
  Globe,
  BrainCircuit,
  StopCircle,
  FileText,
  ExternalLink,
  ChevronDown,
} from 'lucide-react';

interface ChatViewProps {
  onNavigateToUsage?: () => void;
}

export const ChatView: React.FC<ChatViewProps> = () => {
  const { user, openLoginModal } = useAuth();
  const [chats, setChats] = useState<ChatSession[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [inputMessage, setInputMessage] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isResearchMode, setIsResearchMode] = useState(false);
  const [selectedModel, setSelectedModel] = useState('gemini-3.1-flash-lite');
  const [isListening, setIsListening] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [showHistorySidebar, setShowHistorySidebar] = useState(true);
  const [attachment, setAttachment] = useState<{ name: string; type: string; url?: string } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<any>(null);

  // Load user chats
  const loadChats = async () => {
    if (!user) return;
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

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chats, activeChatId, isGenerating]);

  const activeChat = (chats || []).find((c) => Boolean(c && c.id === activeChatId));

  // Create new chat
  const handleNewChat = async () => {
    if (!user) {
      openLoginModal();
      return;
    }
    try {
      const newChat = await api.createChat('New Conversation');
      if (newChat && newChat.id) {
        setChats((prev) => [newChat, ...(prev || []).filter(Boolean)]);
        setActiveChatId(newChat.id);
      }
    } catch (err) {
      console.error('Failed to create chat:', err);
    }
  };

  // Delete chat
  const handleDeleteChat = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.deleteChat(id);
      setChats((prev) => (prev || []).filter((c) => Boolean(c && c.id !== id)));
      if (activeChatId === id) {
        const remaining = (chats || []).filter((c) => Boolean(c && c.id !== id));
        setActiveChatId(remaining.length > 0 && remaining[0]?.id ? remaining[0].id : null);
      }
    } catch (err) {
      console.error('Failed to delete chat:', err);
    }
  };

  // Toggle pin
  const handleTogglePin = async (id: string, currentPinned: boolean, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const updated = await api.updateChat(id, { pinned: !currentPinned });
      setChats((prev) => prev.map((c) => (c.id === id ? updated : c)));
    } catch (err) {
      console.error('Failed to toggle pin:', err);
    }
  };

  // Delete all chats
  const handleDeleteAllChats = async () => {
    if (!confirm('Are you sure you want to permanently delete all private chat conversations?')) return;
    try {
      await api.deleteAllChats();
      setChats([]);
      setActiveChatId(null);
    } catch (err) {
      console.error('Failed to delete all chats:', err);
    }
  };

  // Send message
  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputMessage.trim() && !attachment) return;
    if (!user) {
      openLoginModal();
      return;
    }

    let targetChatId = activeChatId;
    if (!targetChatId) {
      const created = await api.createChat('New Conversation');
      if (created && created.id) {
        setChats((prev) => [created, ...(prev || []).filter(Boolean)]);
        setActiveChatId(created.id);
        targetChatId = created.id;
      }
    }

    if (!targetChatId) return;

    const content = inputMessage.trim();
    const currentAttachment = attachment ? [attachment] : undefined;

    setInputMessage('');
    setAttachment(null);
    setIsGenerating(true);

    // Optimistic user message
    const tempUserMsg: ChatMessage = {
      id: 'temp_' + Date.now(),
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
      attachments: currentAttachment,
    };

    setChats((prev) =>
      (prev || []).filter(Boolean).map((c) =>
        c && c.id === targetChatId ? { ...c, messages: [...(c.messages || []).filter(Boolean), tempUserMsg] } : c
      )
    );

    try {
      const res = await api.sendMessage(targetChatId, {
        content,
        attachments: currentAttachment,
        isResearch: isResearchMode,
        model: selectedModel,
      });

      if (res && res.chat && res.chat.id) {
        setChats((prev) =>
          (prev || []).filter(Boolean).map((c) => (c && c.id === targetChatId ? res.chat : c))
        );
      }
    } catch (err: unknown) {
      console.error('Failed to send message:', err);
      const msg = err instanceof Error ? err.message : String(err);
      // Append assistant error explanation
      const errorMsg: ChatMessage = {
        id: 'err_' + Date.now(),
        role: 'assistant',
        content: `Error generating response: ${msg}. Please check your connection or quota.`,
        timestamp: new Date().toISOString(),
      };
      setChats((prev) =>
        (prev || []).filter(Boolean).map((c) =>
          c && c.id === targetChatId ? { ...c, messages: [...(c.messages || []).filter(Boolean), errorMsg] } : c
        )
      );
    } finally {
      setIsGenerating(false);
    }
  };

  // Regenerate last response
  const handleRegenerate = async () => {
    if (!activeChat || !activeChat.id || !Array.isArray(activeChat.messages) || activeChat.messages.length < 2 || isGenerating) return;
    const lastUserMsg = [...activeChat.messages].reverse().find((m) => Boolean(m && m.role === 'user'));
    if (!lastUserMsg) return;

    setIsGenerating(true);
    try {
      const res = await api.sendMessage(activeChat.id, {
        content: lastUserMsg.content,
        attachments: lastUserMsg.attachments,
        isResearch: isResearchMode,
        model: selectedModel,
      });
      if (res && res.chat && res.chat.id) {
        setChats((prev) => (prev || []).filter(Boolean).map((c) => (c && c.id === activeChat.id ? res.chat : c)));
      }
    } finally {
      setIsGenerating(false);
    }
  };

  // Voice speech-to-text
  const toggleListening = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Speech recognition is not supported in this browser.');
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event: any) => {
      const transcript = Array.from(event.results)
        .map((result: any) => result[0].transcript)
        .join('');
      setInputMessage(transcript);
    };

    recognition.onerror = () => {
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  // Text-to-speech
  const handleSpeak = (text: string, id: string) => {
    if ('speechSynthesis' in window) {
      if (speakingMsgId === id) {
        window.speechSynthesis.cancel();
        setSpeakingMsgId(null);
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.05;
      utterance.onend = () => setSpeakingMsgId(null);
      utterance.onerror = () => setSpeakingMsgId(null);
      setSpeakingMsgId(id);
      window.speechSynthesis.speak(utterance);
    }
  };

  // Copy code/text
  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // File upload handler
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      setAttachment({
        name: file.name,
        type: file.type || 'document',
        url: reader.result as string,
      });
    };
    reader.readAsDataURL(file);
  };

  // Filtered chats for history sidebar
  const filteredChats = chats.filter((c) =>
    c.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex h-[calc(100vh-4rem)] overflow-hidden relative">
      {/* Chats History Sidebar */}
      <div
        className={`${
          showHistorySidebar ? 'w-80' : 'w-0'
        } transition-all duration-300 overflow-hidden flex flex-col border-r border-white/10 glass-panel shrink-0 bg-[#080b12]`}
      >
        <div className="p-4 border-b border-white/5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Private History
            </span>
            <button
              onClick={handleNewChat}
              className="flex items-center gap-1.5 py-1 px-2.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border border-cyan-500/20 text-xs font-semibold transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New</span>
            </button>
          </div>

          {/* Search Box */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search conversations..."
              className="w-full bg-slate-900/90 border border-white/10 rounded-xl pl-9 pr-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>
        </div>

        {/* Chats List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filteredChats.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No conversations found. Click "New" to start chatting.
            </div>
          ) : (
            filteredChats.map((c) => {
              const isActive = c.id === activeChatId;
              return (
                <div
                  key={c.id}
                  onClick={() => setActiveChatId(c.id)}
                  className={`group relative flex items-center justify-between p-2.5 rounded-xl cursor-pointer text-xs transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-cyan-500/20 to-indigo-500/10 text-cyan-300 border border-cyan-500/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center gap-2 overflow-hidden flex-1 mr-2">
                    {c.pinned && <Pin className="w-3 h-3 text-cyan-400 shrink-0 fill-cyan-400" />}
                    <span className="truncate font-medium">{c.title}</span>
                  </div>

                  <div className="hidden group-hover:flex items-center gap-1 shrink-0">
                    <button
                      onClick={(e) => handleTogglePin(c.id, c.pinned, e)}
                      title={c.pinned ? 'Unpin' : 'Pin chat'}
                      className="p-1 hover:text-cyan-400 rounded transition-colors"
                    >
                      <Pin className="w-3 h-3" />
                    </button>
                    <button
                      onClick={(e) => handleDeleteChat(c.id, e)}
                      title="Delete chat"
                      className="p-1 hover:text-rose-400 rounded transition-colors"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Delete all option */}
        {chats.length > 0 && (
          <div className="p-3 border-t border-white/5">
            <button
              onClick={handleDeleteAllChats}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 text-[11px] text-rose-400/80 hover:text-rose-300 hover:bg-rose-500/10 rounded-lg transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete All Chats</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Chat Interface */}
      <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#07090e] relative">
        {/* Top Chat Subheader */}
        <div className="h-12 border-b border-white/5 px-4 flex items-center justify-between glass-panel shrink-0">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowHistorySidebar(!showHistorySidebar)}
              className="text-xs text-slate-400 hover:text-white px-2 py-1 rounded bg-white/5 hover:bg-white/10 transition-colors"
            >
              {showHistorySidebar ? 'Hide History' : 'Show History'}
            </button>
            <span className="text-sm font-semibold text-white truncate max-w-[200px] sm:max-w-md">
              {activeChat ? activeChat.title : 'New Chat Session'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Research mode toggle */}
            <button
              onClick={() => setIsResearchMode(!isResearchMode)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                isResearchMode
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-white/5 text-slate-400 hover:text-white'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Web Research</span>
            </button>

            {/* Model Selector */}
            <div className="relative">
              <select
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                className="bg-slate-900 border border-white/10 rounded-lg px-2.5 py-1 text-xs text-cyan-400 font-medium focus:outline-none focus:border-cyan-400 cursor-pointer"
              >
                <option value="gemini-4-hydrogen">Gemini 4 Flash</option>
                <option value="gemini-3.1-pro-preview">Gemini 3.1 Pro (Deep)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Messages Stream Container */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {!activeChat || activeChat.messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-lg mx-auto py-12">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-cyan-500/20 to-purple-600/20 border border-cyan-500/30 flex items-center justify-center mb-4 shadow-xl shadow-cyan-500/10">
                <Sparkles className="w-8 h-8 text-cyan-400 animate-pulse" />
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-white mb-2">
                CAS AI Assistant
              </h2>
              <p className="text-sm text-slate-400 mb-6">
                Your private AI conversation companion. Enforces strict row-level isolation and zero training without your consent.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full">
                {[
                  'Architect a high-concurrency microservice system in TypeScript',
                  'Synthesize the latest research on Quantum Computing breakthroughs',
                  'Draft a high-conversion SaaS landing page hero and call-to-actions',
                  'Debug memory leaks in modern React 19 concurrent renders',
                ].map((prompt, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      setInputMessage(prompt);
                    }}
                    className="p-3 text-left rounded-xl glass-card border border-white/5 hover:border-cyan-500/30 text-xs text-slate-300 hover:text-white transition-all hover:scale-[1.01]"
                  >
                    "{prompt}"
                  </button>
                ))}
              </div>
            </div>
          ) : (
            (activeChat.messages || []).filter(Boolean).map((msg, mIdx) => {
              const isAssistant = msg.role === 'assistant';
              const msgId = msg.id || `msg_${mIdx}`;
              return (
                <div
                  key={msgId}
                  className={`flex gap-3 max-w-4xl mx-auto ${
                    isAssistant ? 'justify-start' : 'justify-end'
                  }`}
                >
                  {isAssistant && (
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-cyan-500 to-indigo-600 flex items-center justify-center text-white shrink-0 mt-1 shadow-md shadow-cyan-500/20">
                      <Sparkles className="w-4 h-4" />
                    </div>
                  )}

                  <div
                    className={`rounded-2xl p-4 text-sm leading-relaxed max-w-[85%] sm:max-w-[78%] ${
                      isAssistant
                        ? 'glass-card border border-white/10 text-slate-100 shadow-lg'
                        : 'bg-gradient-to-r from-cyan-600 to-indigo-600 text-white shadow-lg shadow-cyan-600/20'
                    }`}
                  >
                    {/* Attachment thumbnail if present */}
                    {msg.attachments && msg.attachments.length > 0 && (
                      <div className="mb-3 flex flex-wrap gap-2">
                        {msg.attachments.map((att, idx) => (
                          <div
                            key={idx}
                            className="flex items-center gap-2 p-2 rounded-lg bg-black/30 border border-white/10 text-xs"
                          >
                            <FileText className="w-4 h-4 text-cyan-300" />
                            <span className="font-medium truncate max-w-[150px]">{att.name}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Content */}
                    <div className="whitespace-pre-wrap font-normal select-text break-words">
                      {msg.content}
                    </div>

                    {/* Citations if Web Research */}
                    {msg.citations && msg.citations.length > 0 && (
                      <div className="mt-4 pt-3 border-t border-white/10 space-y-1.5">
                        <span className="text-[11px] font-semibold text-cyan-300 flex items-center gap-1">
                          <Globe className="w-3.5 h-3.5" />
                          Verified Web Sources & Citations:
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {msg.citations.map((cite, i) => (
                            <a
                              key={i}
                              href={cite.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/5 hover:bg-white/10 text-[11px] text-cyan-400 hover:text-cyan-300 border border-white/10 transition-colors"
                            >
                              <span className="truncate max-w-[180px]">{cite.title}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Actions footer for assistant messages */}
                    {isAssistant && (
                      <div className="mt-3 pt-2 border-t border-white/5 flex items-center justify-between text-xs text-slate-400">
                        <span className="text-[10px] text-slate-500">
                          {new Date(msg.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleSpeak(msg.content, msg.id)}
                            title="Read response aloud"
                            className="p-1 hover:text-cyan-400 rounded transition-colors"
                          >
                            <Volume2 className={`w-3.5 h-3.5 ${speakingMsgId === msg.id ? 'text-cyan-400 animate-pulse' : ''}`} />
                          </button>
                          <button
                            onClick={() => handleCopy(msg.content, msg.id)}
                            title="Copy response"
                            className="p-1 hover:text-cyan-400 rounded transition-colors"
                          >
                            {copiedId === msg.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {!isAssistant && user && (
                    <img
                      src={user.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${user?.id || 'guest'}`}
                      alt={user.name || 'User'}
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded-xl border border-cyan-400/40 object-cover shrink-0 mt-1"
                    />
                  )}
                </div>
              );
            })
          )}

          {isGenerating && (
            <div className="flex gap-3 max-w-4xl mx-auto">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-cyan-500 to-indigo-600 flex items-center justify-center text-white shrink-0 mt-1 shadow-md shadow-cyan-500/20">
                <Sparkles className="w-4 h-4 animate-spin" />
              </div>
              <div className="glass-card rounded-2xl p-4 text-xs text-slate-400 flex items-center gap-3">
                <div className="flex gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                  <div className="w-2 h-2 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                  <div className="w-2 h-2 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
                <span>CAS AI is thinking and formulating response...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Composer */}
        <div className="p-4 border-t border-white/10 glass-panel bg-[#080a10]">
          {/* Active attachment pill */}
          {attachment && (
            <div className="mb-2 inline-flex items-center gap-2 p-1.5 px-3 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-xs text-cyan-300">
              <Paperclip className="w-3.5 h-3.5" />
              <span className="font-medium truncate max-w-[200px]">{attachment.name}</span>
              <button
                onClick={() => setAttachment(null)}
                className="text-slate-400 hover:text-white ml-1 font-bold"
              >
                ×
              </button>
            </div>
          )}

          <form onSubmit={handleSendMessage} className="max-w-4xl mx-auto flex items-end gap-2">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Attach document or image"
              className="p-3 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
            >
              <Paperclip className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleListening}
              title={isListening ? 'Stop listening' : 'Voice input'}
              className={`p-3 rounded-xl transition-all ${
                isListening
                  ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40 animate-pulse'
                  : 'bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white'
              }`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            <div className="relative flex-1">
              <textarea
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
                    ? 'Ask anything (Web Research mode will ground citations)...'
                    : 'Ask CAS AI anything (Shift + Enter for new line)...'
                }
                rows={1}
                className="w-full max-h-32 bg-slate-900/90 border border-white/10 rounded-xl px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 resize-none transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={isGenerating || (!inputMessage.trim() && !attachment)}
              className="p-3 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-semibold transition-all shadow-md shadow-cyan-500/20 disabled:opacity-40 active:scale-95"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>

          <div className="max-w-4xl mx-auto flex items-center justify-between text-[10px] text-slate-500 mt-2 px-1">
            <span>Powered by Gemini 3 series • Private row-level database</span>
            {activeChat && activeChat.messages.length > 1 && (
              <button
                onClick={handleRegenerate}
                disabled={isGenerating}
                className="flex items-center gap-1 hover:text-cyan-400 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Regenerate Response</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
