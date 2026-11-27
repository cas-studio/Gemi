import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../services/api.js';
import {
  FileText,
  Sparkles,
  Copy,
  Check,
  RefreshCw,
  Send,
  Languages,
  PenTool,
  Share2,
  Mail,
  Lightbulb,
} from 'lucide-react';

export const WritingView: React.FC = () => {
  const { user, openLoginModal } = useAuth();
  const [activeTool, setActiveTool] = useState('rewrite');
  const [prompt, setPrompt] = useState('');
  const [tone, setTone] = useState('Professional & Persuasive');
  const [language, setLanguage] = useState('English');
  const [output, setOutput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isCopied, setIsCopied] = useState(false);

  const tools = [
    { id: 'rewrite', label: 'Rewrite & Polish', icon: PenTool, desc: 'Improve flow and punchiness' },
    { id: 'summarize', label: 'Summarize', icon: FileText, desc: 'Executive TL;DR and key points' },
    { id: 'translate', label: 'Translate', icon: Languages, desc: 'High-accuracy neural translation' },
    { id: 'email', label: 'Email Drafter', icon: Mail, desc: 'Cold pitches, updates, follow-ups' },
    { id: 'social', label: 'Social Media', icon: Share2, desc: 'Viral Twitter/X, LinkedIn posts' },
    { id: 'ideas', label: 'Idea Brainstorm', icon: Lightbulb, desc: 'Creative angles and hooks' },
    { id: 'script', label: 'Video Scripts', icon: Sparkles, desc: 'Engaging narration outlines' },
    { id: 'titles', label: 'Titles & Hooks', icon: PenTool, desc: 'Click-worthy titles and intros' },
  ];

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    if (!user) {
      openLoginModal();
      return;
    }

    setIsGenerating(true);
    try {
      const res = await api.generateWriting({
        tool: activeTool,
        prompt,
        tone,
        language,
      });
      setOutput(res.text);
    } catch (err: unknown) {
      console.error('Writing generation error:', err);
      alert('Generation error. Please check connection and try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = () => {
    if (!output) return;
    navigator.clipboard.writeText(output);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-300">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-blue-500/20 text-blue-300 border border-blue-500/30">
            Language & Content
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
          <FileText className="w-6 h-6 text-blue-400" />
          AI Writing Studio
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Produce publication-ready prose, executive summaries, marketing copy, and multi-language translations.
        </p>
      </div>

      {/* Tool Category Selector */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
        {tools.map((t, idx) => {
          const Icon = t.icon;
          const isActive = Boolean(t && t.id && activeTool === t.id);
          const toolId = t?.id || `tool_${idx}`;
          return (
            <button
              key={toolId}
              onClick={() => t?.id && setActiveTool(t.id)}
              className={`p-3 rounded-xl border text-left flex flex-col justify-between transition-all ${
                isActive
                  ? 'bg-blue-500/20 text-blue-300 border-blue-400/40 shadow-sm'
                  : 'glass-card border-white/5 text-slate-400 hover:text-white hover:border-white/20'
              }`}
            >
              <Icon className="w-4 h-4 mb-2" />
              <span className="text-xs font-semibold block">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Editor & Output Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Input (6 cols) */}
        <div className="lg:col-span-6 space-y-4">
          <div className="p-6 glass-panel rounded-2xl border border-white/10 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Source Input & Instructions
              </span>
              <div className="flex items-center gap-2">
                <select
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  className="bg-slate-900 border border-white/10 rounded-lg px-2.5 py-1 text-xs text-slate-300 focus:outline-none"
                >
                  <option value="Professional & Persuasive">Professional & Persuasive</option>
                  <option value="Casual & Friendly">Casual & Friendly</option>
                  <option value="Executive & Concise">Executive & Concise</option>
                  <option value="Storyteller & Creative">Storyteller & Creative</option>
                </select>

                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="bg-slate-900 border border-white/10 rounded-lg px-2.5 py-1 text-xs text-slate-300 focus:outline-none"
                >
                  <option value="English">English</option>
                  <option value="Spanish">Spanish</option>
                  <option value="French">French</option>
                  <option value="German">German</option>
                  <option value="Japanese">Japanese</option>
                  <option value="Hindi">Hindi</option>
                </select>
              </div>
            </div>

            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Paste draft copy, raw notes, or describe what you want written..."
              rows={12}
              className="w-full bg-slate-900/90 border border-white/10 rounded-xl p-4 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-400 resize-none leading-relaxed transition-colors"
            />

            <button
              onClick={handleGenerate}
              disabled={isGenerating || !prompt.trim()}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-400 hover:to-indigo-500 text-white font-bold text-sm shadow-xl shadow-blue-500/25 active:scale-95 transition-all disabled:opacity-40"
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Drafting Copy...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Execute AI Writing</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right Output (6 cols) */}
        <div className="lg:col-span-6 space-y-4">
          <div className="h-full min-h-[460px] p-6 glass-panel rounded-2xl border border-white/10 flex flex-col justify-between">
            <div className="flex items-center justify-between pb-3 border-b border-white/5 mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Generated Output
              </span>
              {output && (
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 py-1 px-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-300 hover:text-white transition-colors"
                >
                  {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{isCopied ? 'Copied!' : 'Copy'}</span>
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto max-h-[420px] pr-2">
              {isGenerating ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-8">
                  <Sparkles className="w-8 h-8 text-blue-400 animate-spin mb-3" />
                  <p className="text-sm font-semibold text-white">Synthesizing draft...</p>
                  <p className="text-xs text-slate-400 mt-1">Optimizing tone, flow, and clarity.</p>
                </div>
              ) : output ? (
                <div className="whitespace-pre-wrap text-sm text-slate-200 leading-relaxed font-normal select-text">
                  {output}
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-500">
                  <PenTool className="w-8 h-8 mb-2 opacity-40" />
                  <p className="text-xs">Your generated content will appear here.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
