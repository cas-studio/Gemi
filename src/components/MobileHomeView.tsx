import React from 'react';
import { useAuth } from '../context/AuthContext.js';
import { BlackOrbBot } from './BlackOrbBot.js';
import {
  MessageSquare,
  Mic,
  Image as ImageIcon,
  Video,
  FileText,
  Code,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Zap,
} from 'lucide-react';

interface MobileHomeViewProps {
  onNavigate: (tab: string) => void;
  onOpenUsage: () => void;
}

export const MobileHomeView: React.FC<MobileHomeViewProps> = ({ onNavigate, onOpenUsage }) => {
  const { user, isAuthenticated, openLoginModal } = useAuth();

  const quickTools = [
    { id: 'chat', title: 'AI Chat', desc: 'Fast multi-turn conversation', icon: MessageSquare, color: 'text-sky-400', bg: 'bg-sky-500/10' },
    { id: 'voice', title: 'KiroAI Voice', desc: 'Real-time 3D voice dialogue', icon: Mic, color: 'text-purple-400', bg: 'bg-purple-500/10' },
    { id: 'create', title: 'Image Studio', desc: 'High-res neural art', icon: ImageIcon, color: 'text-pink-400', bg: 'bg-pink-500/10' },
    { id: 'create', title: 'Video Generator', desc: 'Cinematic motion sequences', icon: Video, color: 'text-amber-400', bg: 'bg-amber-500/10' },
    { id: 'create', title: 'AI Coding', desc: 'TypeScript, Python & Debug', icon: Code, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
    { id: 'create', title: 'AI Writing', desc: 'Articles, polish & scripts', icon: FileText, color: 'text-blue-400', bg: 'bg-blue-500/10' },
  ];

  return (
    <div className="p-4 space-y-6 pb-24 animate-in fade-in duration-300">
      {/* 3D AI Core in IDLE state */}
      <div className="flex flex-col items-center justify-center pt-2">
        <BlackOrbBot state="idle" size={136} showShadow={true} />
        <div className="text-center mt-3 space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10 mb-0.5">
            <span className="text-[11px] font-bold text-sky-400 tracking-tight">CAS AI + KIRO AI</span>
            <span className="text-[10px] text-slate-500">•</span>
            <span className="text-[10px] font-medium text-slate-300">Same Company & Management</span>
          </div>
          <h2 className="text-xl font-extrabold text-white tracking-tight">
            KIRO AI
          </h2>
          <p className="text-xs font-semibold text-slate-300">
            Founder: Chandan Shanbhag • Free for All
          </p>
          <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
            Your private lightning-fast AI workspace. Chat. Create. Imagine.
          </p>
        </div>
      </div>

      {/* Primary Action Button */}
      <div className="flex gap-2">
        <button
          onClick={() => onNavigate('chat')}
          className="flex-1 py-3 px-4 rounded-2xl bg-gradient-to-r from-cyan-500 via-indigo-600 to-purple-600 hover:from-cyan-400 hover:to-purple-500 text-white font-bold text-xs shadow-lg shadow-cyan-500/25 flex items-center justify-center gap-2 active:scale-95 transition-all"
        >
          <Sparkles className="w-4 h-4" />
          <span>Start New Chat</span>
        </button>

        <button
          onClick={() => onNavigate('voice')}
          className="py-3 px-4 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 text-cyan-300 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all"
        >
          <Mic className="w-4 h-4 text-cyan-400" />
          <span>Voice</span>
        </button>
      </div>

      {/* Personal Usage Sneak Peek Card */}
      <div
        onClick={onOpenUsage}
        className="p-4 rounded-2xl glass-card border border-white/10 flex items-center justify-between cursor-pointer hover:border-cyan-400/30 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
            <Zap className="w-4 h-4 fill-cyan-400" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-white">Personal Usage & Credits</span>
              <span className="text-[10px] text-cyan-400 font-semibold bg-cyan-500/10 px-1.5 py-0.2 rounded">
                8.6k / 10k
              </span>
            </div>
            <p className="text-[10px] text-slate-400 mt-0.5">
              Input tokens: 12.5k • Output: 24.8k • Pro Tier
            </p>
          </div>
        </div>
        <ArrowRight className="w-4 h-4 text-slate-400" />
      </div>

      {/* Studio Intelligence Cards */}
      <div>
        <div className="flex items-center justify-between mb-3 px-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            AI Creative Tools
          </span>
          <button
            onClick={() => onNavigate('create')}
            className="text-[11px] text-cyan-400 font-semibold hover:underline"
          >
            See All →
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {quickTools.map((t, idx) => {
            const Icon = t.icon;
            return (
              <button
                key={idx}
                onClick={() => t?.id && onNavigate(t.id)}
                className="p-3.5 rounded-2xl glass-card border border-white/10 text-left flex flex-col justify-between hover:border-cyan-500/30 active:scale-95 transition-all"
              >
                <div className={`w-8 h-8 rounded-xl ${t.bg} flex items-center justify-center mb-2`}>
                  <Icon className={`w-4 h-4 ${t.color}`} />
                </div>
                <div>
                  <span className="text-xs font-bold text-white block">{t.title}</span>
                  <span className="text-[10px] text-slate-400 block line-clamp-1 mt-0.5">{t.desc}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Security note */}
      <div className="p-3 rounded-xl bg-white/5 border border-white/5 flex items-center gap-2.5 text-[10px] text-slate-400">
        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
        <span>Row-level database encryption. Zero data training on your conversations.</span>
      </div>
    </div>
  );
};
