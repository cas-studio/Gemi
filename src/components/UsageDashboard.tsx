import React, { useState, useEffect } from 'react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import type { UserUsageStats, UserActivityLog } from '../types/index.js';
import {
  Zap,
  Activity,
  Cpu,
  Layers,
  Sparkles,
  RefreshCw,
  MessageSquare,
  Image as ImageIcon,
  Mic,
  Code,
  FileText,
  Video,
  Clock,
  Coins,
  ShieldCheck,
  Crown,
  HardDrive,
  Music,
  ArrowUpRight,
} from 'lucide-react';

interface UsageDashboardProps {
  onNavigate?: (tab: string) => void;
}

export const UsageDashboard: React.FC<UsageDashboardProps> = ({ onNavigate }) => {
  const [stats, setStats] = useState<UserUsageStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [filterType, setFilterType] = useState<string>('all');
  const [message, setMessage] = useState<string | null>(null);

  const fetchStats = async () => {
    try {
      const data = await api.getUsageStats();
      setStats(data);
    } catch (err) {
      console.error('Failed to load user usage stats:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const { openSubscriptionModal } = useAuth();

  const handleRefreshCredits = async () => {
    setIsRefreshing(true);
    setMessage(null);
    try {
      const res = await api.refreshCredits();
      setStats(res.stats);
      setMessage('Your monthly AI credits have been successfully refreshed to full quota!');
      setTimeout(() => setMessage(null), 4000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setMessage(`Refresh error: ${msg}`);
    } finally {
      setIsRefreshing(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="w-8 h-8 text-cyan-400 animate-spin" />
          <p className="text-sm text-slate-400">Loading your personal usage statistics...</p>
        </div>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="p-8 text-center glass-panel rounded-2xl border border-white/10">
        <p className="text-slate-400">Unable to retrieve usage data. Please try signing in again.</p>
      </div>
    );
  }

  const { credits, tokensUsed, totalGenerations, recentActivities, storage } = stats;
  const creditsPercent = Math.min(100, Math.round((credits.remaining / credits.totalMax) * 100));

  const filteredActivities = (recentActivities || [])
    .filter((a): a is UserActivityLog => Boolean(a && a.id))
    .filter((a) => filterType === 'all' || a.type === filterType);

  const categoryCards = [
    {
      title: 'Chat Interactions',
      count: totalGenerations.chats,
      icon: MessageSquare,
      color: 'text-cyan-400',
      bg: 'bg-cyan-500/10',
      border: 'border-cyan-500/20',
      tab: 'chat',
    },
    {
      title: 'Images Generated',
      count: totalGenerations.images,
      icon: ImageIcon,
      color: 'text-purple-400',
      bg: 'bg-purple-500/10',
      border: 'border-purple-500/20',
      tab: 'images',
    },
    {
      title: 'Voice Minutes',
      count: totalGenerations.voiceMinutes,
      icon: Mic,
      color: 'text-emerald-400',
      bg: 'bg-emerald-500/10',
      border: 'border-emerald-500/20',
      tab: 'voice',
    },
    {
      title: 'Music Compositions',
      count: totalGenerations.music || 0,
      icon: Music,
      color: 'text-amber-400',
      bg: 'bg-amber-500/10',
      border: 'border-amber-500/20',
      tab: 'music',
    },
    {
      title: 'Code Executions',
      count: totalGenerations.codeSnippets,
      icon: Code,
      color: 'text-indigo-400',
      bg: 'bg-indigo-500/10',
      border: 'border-indigo-500/20',
      tab: 'coding',
    },
    {
      title: 'Writing Assists',
      count: totalGenerations.writing,
      icon: FileText,
      color: 'text-blue-400',
      bg: 'bg-blue-500/10',
      border: 'border-blue-500/20',
      tab: 'writing',
    },
    {
      title: 'Videos Rendered',
      count: totalGenerations.videos,
      icon: Video,
      color: 'text-rose-400',
      bg: 'bg-rose-500/10',
      border: 'border-rose-500/20',
      tab: 'videos',
    },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Banner & Refresh */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 glass-panel rounded-2xl border border-white/10 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-bl from-cyan-500/10 via-purple-500/10 to-transparent blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 flex items-center gap-1">
              <Crown className="w-3 h-3" />
              {credits.tier}
            </span>
            <span className="flex items-center gap-1 text-xs text-emerald-400 font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              Accurate Usage Tracking
            </span>
          </div>
          <h1 className="text-xl md:text-2xl font-black tracking-tight text-white">
            Personal Usage & AI Credits
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Founded by Chandan Shanbhag • 100% Free for All with full AI compute & storage.
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2">
          <button
            onClick={() => openSubscriptionModal('credits')}
            className="flex items-center gap-1.5 py-2 px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs shadow-md shadow-emerald-500/20 active:scale-95 transition-all"
          >
            <Coins className="w-3.5 h-3.5 fill-slate-950" />
            <span>Free Credit Refill</span>
          </button>
          <button
            onClick={() => openSubscriptionModal('plans')}
            className="flex items-center gap-1.5 py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs border border-white/10 active:scale-95 transition-all"
          >
            <Crown className="w-3.5 h-3.5 text-cyan-400" />
            <span>100% Free Plans</span>
          </button>
          <button
            onClick={handleRefreshCredits}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-xs border border-white/10 active:scale-95 transition-all disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Refresh Quota</span>
          </button>
        </div>
      </div>

      {message && (
        <div className="p-3.5 rounded-xl text-xs font-semibold text-emerald-300 bg-emerald-950/60 border border-emerald-500/30 flex items-center gap-2 animate-in fade-in">
          <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {/* Main KPI Stats Grid (4 Cards: Credits, Storage, Tokens, Operations) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. Remaining Credits Card */}
        <div className="p-5 glass-card rounded-2xl border border-white/10 relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Remaining Credits
            </span>
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              <Coins className="w-4 h-4" />
            </div>
          </div>

          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-black tracking-tight text-white">
                {credits.remaining.toLocaleString()}
              </span>
              <span className="text-xs text-slate-400 font-medium">/ {credits.totalMax.toLocaleString()}</span>
            </div>
            <div className="w-full bg-slate-800 rounded-full h-2 mt-2.5 overflow-hidden">
              <div
                className="bg-gradient-to-r from-cyan-400 to-indigo-500 h-2 rounded-full transition-all duration-700"
                style={{ width: `${creditsPercent}%` }}
              />
            </div>
          </div>

          <div className="mt-3 pt-2.5 border-t border-white/5 flex items-center justify-between text-[11px] text-slate-400">
            <span>Cycle resets:</span>
            <span className="text-slate-200 font-medium">
              {new Date(credits.resetDate).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
              })}
            </span>
          </div>
        </div>

        {/* 2. Cloud Storage Quota Card */}
        <div className="p-5 glass-card rounded-2xl border border-white/10 relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Studio Storage
            </span>
            <div className="p-2 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20">
              <HardDrive className="w-4 h-4" />
            </div>
          </div>

          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-black tracking-tight text-white">
                {storage?.formattedUsed || '0 Bytes'}
              </span>
              <span className="text-xs text-slate-400 font-medium">/ {storage?.formattedMax || '500 MB'}</span>
            </div>
            <div className="w-full bg-slate-800 rounded-full h-2 mt-2.5 overflow-hidden">
              <div
                className="bg-gradient-to-r from-purple-400 to-pink-500 h-2 rounded-full transition-all duration-700"
                style={{ width: `${Math.max(3, storage?.percentUsed || 1)}%` }}
              />
            </div>
          </div>

          <div className="mt-3 pt-2.5 border-t border-white/5 flex items-center justify-between text-[11px] text-slate-400">
            <span>Storage load:</span>
            <span className="text-purple-300 font-bold">{storage?.percentUsed || 0}% used</span>
          </div>
        </div>

        {/* 3. Token Consumption Card */}
        <div className="p-5 glass-card rounded-2xl border border-white/10 relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Token Metrics
            </span>
            <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              <Cpu className="w-4 h-4" />
            </div>
          </div>

          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-black tracking-tight text-white">
                {tokensUsed.total.toLocaleString()}
              </span>
              <span className="text-[10px] text-indigo-400 font-semibold bg-indigo-500/10 px-1.5 py-0.5 rounded-full border border-indigo-500/20">
                Tokens
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 mt-2 text-[10px]">
              <div className="p-1.5 rounded-lg bg-white/5">
                <span className="text-slate-400 block">Prompt:</span>
                <span className="text-white font-bold">{tokensUsed.input.toLocaleString()}</span>
              </div>
              <div className="p-1.5 rounded-lg bg-white/5">
                <span className="text-slate-400 block">Output:</span>
                <span className="text-white font-bold">{tokensUsed.output.toLocaleString()}</span>
              </div>
            </div>
          </div>

          <div className="mt-3 pt-2.5 border-t border-white/5 flex items-center justify-between text-[11px] text-slate-400">
            <span>Model tier:</span>
            <span className="text-slate-200 font-medium">Gemini 3 Flash</span>
          </div>
        </div>

        {/* 4. Total Generations Card */}
        <div className="p-5 glass-card rounded-2xl border border-white/10 relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Total Generations
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Activity className="w-4 h-4" />
            </div>
          </div>

          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-black tracking-tight text-white">
                {totalGenerations.total.toLocaleString()}
              </span>
              <span className="text-[10px] text-emerald-400 font-semibold bg-emerald-500/10 px-1.5 py-0.5 rounded-full border border-emerald-500/20">
                Lifetime
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-2 line-clamp-2">
              Chats, high-res images, synthesized music, voice minutes, videos, and code.
            </p>
          </div>

          <div className="mt-3 pt-2.5 border-t border-white/5 flex items-center justify-between text-[11px] text-slate-400">
            <span>Primary engine:</span>
            <span className="text-slate-200 font-medium">CAS + KIRO AI</span>
          </div>
        </div>
      </div>

      {/* Generations by Modality / Category */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-cyan-400" />
            Generations by Studio Modality
          </h2>
          <span className="text-xs text-slate-400">Click any card to open workspace</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {categoryCards.map((cat, i) => {
            const Icon = cat.icon;
            return (
              <button
                key={i}
                onClick={() => onNavigate?.(cat.tab)}
                className="p-4 rounded-xl glass-card-hover glass-card border border-white/10 text-left flex flex-col justify-between group transition-all"
              >
                <div className={`p-2.5 rounded-xl ${cat.bg} ${cat.color} ${cat.border} w-fit mb-3`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-2xl font-bold text-white group-hover:text-cyan-300 transition-colors">
                    {cat.count}
                  </span>
                  <span className="block text-xs text-slate-400 mt-0.5 font-medium truncate">
                    {cat.title}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Activity Log */}
      <div className="p-6 glass-panel rounded-2xl border border-white/10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-cyan-400" />
              Recent Generation History & Cost Ledger
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Individual audit trail of tokens and credits deducted per operation.
            </p>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-slate-900/80 border border-white/10 text-xs">
            {['all', 'chat', 'image', 'voice', 'code', 'writing'].map((f) => (
              <button
                key={f}
                onClick={() => setFilterType(f)}
                className={`px-3 py-1 rounded-lg capitalize transition-colors ${
                  filterType === f
                    ? 'bg-cyan-500/20 text-cyan-300 font-semibold border border-cyan-500/30'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {filteredActivities.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No generation activities recorded in this filter yet.
          </div>
        ) : (
          <div className="divide-y divide-white/5 overflow-hidden">
            {filteredActivities.map((act, actIdx) => (
              <div
                key={act?.id || `act_${actIdx}`}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-white/[0.02] px-2 rounded-xl transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-white/5 border border-white/5 text-cyan-400 shrink-0">
                    <Zap className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-sm font-medium text-slate-200 line-clamp-1">
                      {act.title}
                    </span>
                    <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400">
                      <span className="uppercase text-[10px] tracking-wider px-1.5 py-0.2 rounded bg-white/5 border border-white/5">
                        {act.type}
                      </span>
                      <span>•</span>
                      <span>{new Date(act.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      <span>•</span>
                      <span>{new Date(act.timestamp).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-xs shrink-0 self-end sm:self-center">
                  <div className="text-right">
                    <span className="text-slate-300 font-semibold">{act.tokens.toLocaleString()} tokens</span>
                    <span className="block text-[11px] text-slate-500">Consumed</span>
                  </div>
                  <div className="px-2.5 py-1 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 font-semibold text-right">
                    -{act.creditsCost} credits
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
