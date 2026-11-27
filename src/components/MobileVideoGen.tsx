import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../services/api.js';
import { CasproCore3D } from './CasproCore3D.js';
import {
  Video,
  Sparkles,
  Play,
  Download,
  Share2,
  FolderPlus,
  RotateCcw,
  AlertCircle,
  KeyRound,
  Film,
} from 'lucide-react';

export const MobileVideoGen: React.FC = () => {
  const { user, openLoginModal } = useAuth();
  const [mode, setMode] = useState<'text' | 'image'>('text');
  const [prompt, setPrompt] = useState('');
  const [duration, setDuration] = useState(5);
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [quality, setQuality] = useState('1080p');
  const [isGenerating, setIsGenerating] = useState(false);
  const [progressStage, setProgressStage] = useState('Preparing');
  const [progressPercent, setProgressPercent] = useState(0);
  const [providerConfigured, setProviderConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    // Check provider connection
    fetch('/api/video/status')
      .then((res) => res.json())
      .then((data) => setProviderConfigured(Boolean(data.configured)))
      .catch(() => setProviderConfigured(false));
  }, []);

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    if (!user) {
      openLoginModal();
      return;
    }

    if (!providerConfigured) {
      // Do not produce fake result
      return;
    }

    setIsGenerating(true);
    setProgressPercent(10);
    setProgressStage('Preparing');

    const stages = ['Preparing', 'Generating', 'Rendering', 'Finalizing'];
    let idx = 0;

    const interval = setInterval(() => {
      setProgressPercent((p) => {
        if (p < 90) {
          idx = Math.min(3, Math.floor(p / 25));
          setProgressStage(stages[idx]);
          return p + 15;
        }
        clearInterval(interval);
        return 95;
      });
    }, 1000);

    try {
      await api.generateVideo({ prompt, duration, aspectRatio, quality });
    } catch {
      clearInterval(interval);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="p-4 space-y-5 pb-24 animate-in fade-in duration-300">
      {/* 3D Cinematic Animation Core */}
      <div className="flex flex-col items-center justify-center">
        <CasproCore3D
          state={isGenerating ? 'generating_video' : 'idle'}
          size={isGenerating ? 180 : 140}
          showLabel={isGenerating}
        />
      </div>

      {/* Generation Stage Progress Tracker */}
      {isGenerating && (
        <div className="glass-panel p-4 rounded-2xl border border-amber-500/30 text-center space-y-2 animate-in fade-in">
          <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-amber-300">
            <Film className="w-4 h-4 animate-spin text-amber-400" />
            <span>{progressStage} cinematic frames ({progressPercent}%)</span>
          </div>
          <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
            <div
              className="bg-gradient-to-r from-amber-500 to-rose-500 h-2 rounded-full transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p className="text-[10px] text-slate-400">
            Flow: Preparing → Generating → Rendering → Finalizing
          </p>
        </div>
      )}

      {/* Provider Status Check: No fake functionality */}
      {!providerConfigured && (
        <div className="p-4 rounded-2xl bg-slate-900/90 border border-amber-500/25 space-y-2 text-left">
          <div className="flex items-center gap-2 text-amber-300 text-xs font-bold">
            <KeyRound className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Video generation isn't configured yet</span>
          </div>
          <p className="text-[11px] text-slate-300 leading-relaxed">
            The Google Veo cinema video pipeline is architected and ready. Connect a Veo video provider credential in settings to enable cinematic video rendering without mock fallbacks.
          </p>
          <div className="pt-1">
            <span className="text-[10px] text-slate-400 bg-white/5 px-2 py-0.5 rounded border border-white/5">
              Provider status: Pending Veo API Configuration
            </span>
          </div>
        </div>
      )}

      {/* Video Generation Config Form */}
      <div className="glass-panel p-4 rounded-2xl border border-white/10 space-y-4">
        {/* Mode Selector */}
        <div className="flex rounded-xl bg-slate-900 p-1 border border-white/10 text-xs">
          <button
            onClick={() => setMode('text')}
            className={`flex-1 py-1.5 rounded-lg font-bold transition-colors ${
              mode === 'text'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'text-slate-400'
            }`}
          >
            Text-to-Video
          </button>
          <button
            onClick={() => setMode('image')}
            className={`flex-1 py-1.5 rounded-lg font-bold transition-colors ${
              mode === 'image'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'text-slate-400'
            }`}
          >
            Image-to-Video
          </button>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
            Motion Prompt
          </label>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="A cinematic drone flythrough of ancient moss-covered ruins at sunset, smooth camera pan, 4k..."
            rows={3}
            className="w-full bg-slate-900 border border-white/10 rounded-xl p-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400 resize-none"
          />
        </div>

        {/* Duration */}
        <div>
          <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
            Duration
          </span>
          <div className="grid grid-cols-4 gap-2">
            {[3, 5, 7, 10].map((d) => (
              <button
                key={d}
                onClick={() => setDuration(d)}
                className={`py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  duration === d
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-slate-900 text-slate-400 border border-white/5'
                }`}
              >
                {d}s
              </button>
            ))}
          </div>
        </div>

        {/* Aspect Ratio */}
        <div>
          <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
            Aspect Ratio
          </span>
          <div className="flex gap-2">
            {[
              { val: '16:9', label: 'Landscape 16:9' },
              { val: '9:16', label: 'Reels / Shorts 9:16' },
            ].map((ar) => (
              <button
                key={ar.val}
                onClick={() => setAspectRatio(ar.val)}
                className={`flex-1 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  aspectRatio === ar.val
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-slate-900 text-slate-400 border border-white/5'
                }`}
              >
                {ar.label}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={handleGenerate}
          disabled={isGenerating || !prompt.trim() || !providerConfigured}
          className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 via-orange-600 to-rose-600 text-white font-bold text-xs shadow-lg shadow-amber-500/25 active:scale-95 disabled:opacity-40 transition-all flex items-center justify-center gap-2"
        >
          <Video className="w-4 h-4" />
          <span>
            {!providerConfigured
              ? "Video Provider Unconfigured"
              : isGenerating
              ? 'Rendering Video…'
              : 'Generate Cinematic Video'}
          </span>
        </button>
      </div>
    </div>
  );
};
