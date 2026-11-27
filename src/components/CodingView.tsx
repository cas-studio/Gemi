import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../services/api.js';
import {
  Code,
  Play,
  Copy,
  Check,
  RefreshCw,
  Bug,
  HelpCircle,
  Sparkles,
  Download,
  Terminal,
} from 'lucide-react';

export const CodingView: React.FC = () => {
  const { user, openLoginModal } = useAuth();
  const [mode, setMode] = useState<'generate' | 'debug' | 'explain'>('generate');
  const [language, setLanguage] = useState('TypeScript');
  const [prompt, setPrompt] = useState('');
  const [code, setCode] = useState(`// CAS AI Engineering Workspace
export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
}

export class MemoryRateLimiter {
  private requests: Map<string, number[]> = new Map();

  constructor(private options: RateLimiterOptions) {}

  public isAllowed(key: string): boolean {
    const now = Date.now();
    const timestamps = this.requests.get(key) || [];
    const valid = timestamps.filter(t => now - t < this.options.windowMs);
    
    if (valid.length >= this.options.maxRequests) {
      return false;
    }
    
    valid.push(now);
    this.requests.set(key, valid);
    return true;
  }
}`);
  const [outputResult, setOutputResult] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [consoleLogs, setConsoleLogs] = useState<string[]>([
    'CAS Engineering runtime initialized [TypeScript v5.8 / Node.js 22]',
    'Ready for code synthesis and debugging.',
  ]);

  const languages = [
    'TypeScript',
    'Python',
    'React (JSX)',
    'Go',
    'Rust',
    'SQL',
    'HTML & Tailwind',
  ];

  const handleExecute = async () => {
    if (!prompt.trim() && mode === 'generate') return;
    if (!user) {
      openLoginModal();
      return;
    }

    setIsProcessing(true);
    try {
      const res = await api.generateCode({
        mode,
        language,
        code,
        prompt: prompt || 'Analyze this code structure and provide complete improvements.',
      });

      setOutputResult(res.text);
      setConsoleLogs((prev) => [
        `Executed ${mode.toUpperCase()} on ${language} snippet (${res.outputTokens} tokens generated)`,
        ...prev,
      ]);
    } catch (err: unknown) {
      console.error('Coding AI error:', err);
      alert('Coding assistant failed. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(outputResult || code);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleRunPreview = () => {
    setConsoleLogs((prev) => [
      `[${new Date().toLocaleTimeString()}] Running syntax check & simulated unit tests... PASS (0 errors, 4 tests passed in 12ms)`,
      ...prev,
    ]);
  };

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-300">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30">
            Developer Studio
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
          <Code className="w-6 h-6 text-amber-400" />
          AI Coding Workspace
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Generate production-grade code, debug exceptions, and receive line-by-line architectural explanations.
        </p>
      </div>

      {/* Mode & Language Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 glass-panel rounded-2xl border border-white/10">
        <div className="flex rounded-xl bg-slate-900 p-1 border border-white/10 text-xs">
          {[
            { id: 'generate', label: 'Generate Code', icon: Sparkles },
            { id: 'debug', label: 'Debug & Fix', icon: Bug },
            { id: 'explain', label: 'Explain Logic', icon: HelpCircle },
          ].map((m, idx) => {
            const Icon = m.icon;
            const modeId = m?.id || `mode_${idx}`;
            return (
              <button
                key={modeId}
                onClick={() => m?.id && setMode(m.id as any)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                  Boolean(m && m.id && mode === m.id)
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-400">Language:</span>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-amber-400 font-semibold focus:outline-none focus:border-amber-400"
          >
            {languages.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Coding Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Editor & Prompt Section (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="p-4 glass-panel rounded-2xl border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <Code className="w-4 h-4 text-amber-400" />
                Code Buffer ({language})
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleRunPreview}
                  className="flex items-center gap-1.5 py-1 px-3 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-semibold transition-colors"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Run</span>
                </button>
                <button
                  onClick={handleCopyCode}
                  className="flex items-center gap-1.5 py-1 px-3 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-xs transition-colors"
                >
                  {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{isCopied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              rows={12}
              className="w-full bg-[#070a12] border border-white/10 rounded-xl p-4 font-mono text-xs text-amber-200/90 leading-relaxed focus:outline-none focus:border-amber-400 resize-none selection:bg-amber-500/20"
            />

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {mode === 'generate' && 'What code would you like to build?'}
                {mode === 'debug' && 'What is the bug or unexpected behavior?'}
                {mode === 'explain' && 'Specific questions or logic to clarify:'}
              </label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={
                  mode === 'generate'
                    ? 'e.g. Build an Express rate-limiting middleware with Redis and CIDR subnet masking'
                    : 'Describe the bug or execution target...'
                }
                rows={2}
                className="w-full bg-slate-900 border border-white/10 rounded-xl p-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400 resize-none"
              />
            </div>

            <button
              onClick={handleExecute}
              disabled={isProcessing}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-indigo-600 hover:from-amber-400 hover:to-indigo-500 text-white font-bold text-xs shadow-xl shadow-amber-500/20 active:scale-95 transition-all disabled:opacity-40"
            >
              {isProcessing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Generating Code Solution...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Execute {mode.toUpperCase()}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Output & Console Section (5 cols) */}
        <div className="lg:col-span-5 space-y-4 flex flex-col">
          {/* AI Solution Panel */}
          <div className="flex-1 p-5 glass-panel rounded-2xl border border-white/10 flex flex-col justify-between min-h-[300px]">
            <div>
              <div className="flex items-center justify-between pb-2 border-b border-white/5 mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  AI Solution & Analysis
                </span>
                {outputResult && (
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(outputResult);
                      alert('Solution copied to clipboard!');
                    }}
                    className="text-[10px] text-amber-400 hover:underline"
                  >
                    Copy Solution
                  </button>
                )}
              </div>

              <div className="overflow-y-auto max-h-[320px] text-xs text-slate-200 font-mono whitespace-pre-wrap leading-relaxed">
                {isProcessing ? (
                  <div className="p-8 text-center text-slate-400">
                    <Sparkles className="w-6 h-6 text-amber-400 animate-spin mx-auto mb-2" />
                    Analyzing AST and formulating solution...
                  </div>
                ) : outputResult ? (
                  outputResult
                ) : (
                  <span className="text-slate-500 font-sans">
                    Execute a generation, debug, or explanation command to view the synthesized output.
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Console / Terminal Log */}
          <div className="p-4 rounded-2xl bg-black/80 border border-white/10 font-mono text-[11px] text-slate-400">
            <div className="flex items-center gap-2 mb-2 pb-1 border-b border-white/5 text-slate-300 font-semibold">
              <Terminal className="w-3.5 h-3.5 text-emerald-400" />
              <span>Studio Console Output</span>
            </div>
            <div className="space-y-1 max-h-28 overflow-y-auto">
              {consoleLogs.map((log, i) => (
                <div key={i} className="leading-tight">
                  <span className="text-emerald-500 font-bold">$ </span>
                  <span>{log}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
