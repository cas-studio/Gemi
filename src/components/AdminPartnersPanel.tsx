import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  X,
  Shield,
  RefreshCw,
  Play,
  Power,
  AlertTriangle,
  Clock,
  Activity,
  ChevronDown,
  ChevronUp,
  Search,
  CheckCircle2,
  Lock,
  BadgeCheck,
  ShieldAlert,
  RotateCcw,
} from 'lucide-react';
import { api } from '../services/api.js';
import type {
  PartnerProviderAdmin,
  ProviderId,
  ProviderRecoveryState,
  ProvidersSummary,
} from '../types/index.js';
import { PartnerLogo } from './PartnerLogos.js';
import { formatRelativeTime, getStatusVisual } from './AIPartnersShowcase.js';

interface AdminPartnersPanelProps {
  isOpen: boolean;
  onClose: () => void;
  theme: 'dark' | 'light';
}

export function getRecoveryBadge(
  state: ProviderRecoveryState,
  isDark: boolean
): { label: string; className: string } {
  switch (state) {
    case 'healthy':
      return {
        label: 'Auto-Recovery: Healthy',
        className: isDark
          ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
          : 'bg-emerald-50 border-emerald-200 text-emerald-700',
      };
    case 'scheduled':
      return {
        label: 'Auto-Recovery: Scheduled',
        className: isDark
          ? 'bg-amber-500/10 border-amber-500/25 text-amber-300'
          : 'bg-amber-50 border-amber-200 text-amber-700',
      };
    case 'recovering':
      return {
        label: 'Auto-Recovery: Verifying',
        className: isDark
          ? 'bg-sky-500/10 border-sky-500/25 text-sky-300'
          : 'bg-sky-50 border-sky-200 text-sky-700',
      };
    case 'manual-disabled':
      return {
        label: 'Manual Disabled',
        className: isDark
          ? 'bg-rose-500/10 border-rose-500/25 text-rose-300'
          : 'bg-rose-50 border-rose-200 text-rose-700',
      };
    default:
      return {
        label: 'Not Configured',
        className: isDark
          ? 'bg-white/[0.04] border-white/10 text-zinc-400'
          : 'bg-slate-100 border-slate-200 text-slate-600',
      };
  }
}

export const AdminPartnersPanel: React.FC<AdminPartnersPanelProps> = ({
  isOpen,
  onClose,
  theme,
}) => {
  const [providers, setProviders] = useState<PartnerProviderAdmin[]>([]);
  const [summary, setSummary] = useState<ProvidersSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [testingAll, setTestingAll] = useState(false);
  const [testingId, setTestingId] = useState<ProviderId | null>(null);
  const [togglingId, setTogglingId] = useState<ProviderId | null>(null);
  const [expandedErrors, setExpandedErrors] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [accessDenied, setAccessDenied] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const showFeedback = (msg: string) => {
    setActionFeedback(msg);
    setTimeout(() => setActionFeedback((cur) => (cur === msg ? null : cur)), 3400);
  };

  const loadAdminProviders = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      setAccessDenied(false);
      const res = await api.getAdminProviders();
      setProviders(res.providers);
      setSummary(res.summary);
    } catch (err: any) {
      if (
        err?.friendlyError?.code === 'FORBIDDEN' ||
        /administrator|forbidden|403/i.test(err?.message || '')
      ) {
        setAccessDenied(true);
      } else {
        setError(err?.message || 'Unable to load provider management state.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    loadAdminProviders();
  }, [isOpen, loadAdminProviders]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const handleTestSingle = async (id: ProviderId) => {
    try {
      setTestingId(id);
      setProviders((prev) =>
        prev.map((p) =>
          p.id === id
            ? { ...p, status: 'CHECKING', statusMessage: 'Testing live API connection...' }
            : p
        )
      );
      const res = await api.testAdminProvider(id);
      setProviders((prev) => prev.map((p) => (p.id === id ? res.provider : p)));
      setSummary(res.summary);
      showFeedback(`${res.provider.name}: ${res.provider.status}`);
    } catch (err: any) {
      showFeedback(err?.message || 'Connection test failed');
    } finally {
      setTestingId(null);
    }
  };

  const handleTestAll = async () => {
    try {
      setTestingAll(true);
      const res = await api.testAllAdminProviders();
      setProviders(res.providers);
      setSummary(res.summary);
      showFeedback(`Verified configured providers (${res.summary.active} active)`);
    } catch (err: any) {
      showFeedback(err?.message || 'Batch verification failed');
    } finally {
      setTestingAll(false);
    }
  };

  const handleToggleEnabled = async (provider: PartnerProviderAdmin) => {
    const nextEnabled = provider.manualDisabled;
    try {
      setTogglingId(provider.id);
      const res = await api.toggleAdminProvider(provider.id, nextEnabled);
      setProviders((prev) => prev.map((p) => (p.id === provider.id ? res.provider : p)));
      setSummary(res.summary);
      showFeedback(
        `${provider.name} ${nextEnabled ? 'enabled for routing' : 'disabled (credentials preserved)'}`
      );
    } catch (err: any) {
      showFeedback(err?.message || 'Failed to update provider state');
    } finally {
      setTogglingId(null);
    }
  };

  const filteredProviders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return providers;
    return providers.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.status.toLowerCase().includes(q) ||
        p.envVarName.toLowerCase().includes(q) ||
        p.categoryBadge.toLowerCase().includes(q)
    );
  }, [providers, searchQuery]);

  if (!isOpen) return null;

  const isDark = theme === 'dark';

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col overflow-hidden ${
        isDark ? 'bg-[#09090b]/96 text-[#f4f4f5]' : 'bg-[#f6f8fc]/96 text-[#111827]'
      } backdrop-blur-xl`}
      role="dialog"
      aria-modal="true"
      aria-label="Admin AI Partners Management"
    >
      {/* Top Bar */}
      <header
        className={`shrink-0 border-b px-4 sm:px-8 py-4 ${
          isDark ? 'border-white/10 bg-[#0d0d10]/90' : 'border-slate-200 bg-white/90'
        }`}
      >
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border ${
                isDark
                  ? 'bg-[#E95C5A]/15 border-[#E95C5A]/35 text-[#ff8a88]'
                  : 'bg-rose-50 border-rose-200 text-[#c93432]'
              }`}
            >
              <Shield className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold tracking-tight truncate">
                Admin Console / AI Partners Management
              </h1>
              <p className={`text-xs truncate ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}>
                Live provider health checks, official logo verification, error logs, auto-recovery & routing controls
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!accessDenied && (
              <button
                type="button"
                onClick={handleTestAll}
                disabled={testingAll || loading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#E95C5A] hover:bg-[#d84c4a] text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${testingAll ? 'animate-spin' : ''}`} />
                <span>{testingAll ? 'Verifying...' : 'Verify All Configured'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Admin Partners Panel"
              className={`p-2 rounded-xl border transition-colors ${
                isDark
                  ? 'bg-white/[0.05] hover:bg-white/[0.1] border-white/10 text-zinc-300'
                  : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Body */}
      <div className="flex-1 overflow-y-auto custom-scrollbar px-4 sm:px-8 py-6">
        <div className="max-w-6xl mx-auto space-y-5 pb-10">
          {actionFeedback && (
            <div
              className={`rounded-xl border px-4 py-2.5 text-xs font-medium flex items-center gap-2 ${
                isDark
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{actionFeedback}</span>
            </div>
          )}

          {accessDenied ? (
            <div
              className={`rounded-3xl border p-10 text-center max-w-md mx-auto mt-10 ${
                isDark ? 'bg-[#121216] border-white/10' : 'bg-white border-slate-200'
              }`}
            >
              <div className="w-12 h-12 rounded-2xl bg-rose-500/15 text-rose-400 flex items-center justify-center mx-auto mb-4">
                <Lock className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold">Administrator Authorization Required</h2>
              <p className={`mt-2 text-xs leading-relaxed ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}>
                This AI Partners management console is protected server-side. Sign in with an authorized
                administrator account to run live connection tests or manage provider routing.
              </p>
            </div>
          ) : (
            <>
              {/* Real Admin KPI Strip (Zero Hardcoded Values) */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                  {
                    label: 'Configured',
                    value: summary ? `${summary.configured}/${summary.total}` : '—',
                    accent: '',
                  },
                  {
                    label: 'Active',
                    value: summary ? String(summary.active) : '—',
                    accent: 'text-emerald-500',
                  },
                  {
                    label: 'Disabled / Issues',
                    value: summary ? String(summary.disabled + summary.degraded) : '—',
                    accent:
                      summary && summary.disabled + summary.degraded > 0 ? 'text-rose-500' : '',
                  },
                  {
                    label: 'Unconfigured',
                    value: summary ? String(summary.unconfigured) : '—',
                    accent: isDark ? 'text-zinc-400' : 'text-slate-500',
                  },
                  {
                    label: 'Verified Logos',
                    value: summary ? `${summary.verifiedLogos}/${summary.total}` : '—',
                    accent: 'text-sky-500',
                  },
                  {
                    label: 'Avg OK Latency',
                    value:
                      summary && summary.avgSuccessfulLatencyMs !== null
                        ? `${summary.avgSuccessfulLatencyMs}ms`
                        : '—',
                    accent: 'text-[#E95C5A]',
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className={`rounded-2xl border px-4 py-3 ${
                      isDark ? 'bg-[#121216] border-white/10' : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className={`text-[11px] font-medium ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                      {stat.label}
                    </div>
                    <div className={`mt-1 text-xl font-bold font-mono tabular-nums ${stat.accent}`}>
                      {stat.value}
                    </div>
                  </div>
                ))}
              </div>

              {/* Filter & Security Reminder */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative w-full sm:w-80">
                  <Search
                    className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${
                      isDark ? 'text-zinc-500' : 'text-slate-400'
                    }`}
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter by provider, status, or env var..."
                    aria-label="Filter admin providers"
                    className={`w-full pl-8 pr-3 py-2 rounded-xl text-xs border outline-none ${
                      isDark
                        ? 'bg-[#121216] border-white/10 text-white placeholder-zinc-500 focus:border-[#E95C5A]'
                        : 'bg-white border-slate-200 text-slate-900 placeholder-slate-400 focus:border-[#E95C5A]'
                    }`}
                  />
                </div>

                <div className={`text-[11px] ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                  API keys stay strictly in server environment variables and are never sent to browsers.
                </div>
              </div>

              {error && (
                <div
                  className={`rounded-xl border p-4 text-xs ${
                    isDark ? 'bg-rose-500/10 border-rose-500/30 text-rose-200' : 'bg-rose-50 border-rose-200 text-rose-700'
                  }`}
                >
                  {error}
                </div>
              )}

              {loading ? (
                <div className="space-y-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div
                      key={i}
                      className={`h-36 rounded-2xl border animate-pulse ${
                        isDark ? 'bg-[#121216] border-white/10' : 'bg-white border-slate-200'
                      }`}
                    />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {filteredProviders.map((provider) => {
                    const sv = getStatusVisual(provider.status, theme);
                    const StatusIcon = sv.icon;
                    const recoveryBadge = getRecoveryBadge(provider.autoRecoveryStatus, isDark);
                    const isExpanded = Boolean(expandedErrors[provider.id]);
                    const isTesting = testingId === provider.id;
                    const isToggling = togglingId === provider.id;

                    return (
                      <div
                        key={provider.id}
                        className={`rounded-2xl border p-4 flex flex-col justify-between gap-3.5 ${
                          isDark ? 'bg-[#121216] border-white/10' : 'bg-white border-slate-200'
                        }`}
                      >
                        {/* Header Row */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <PartnerLogo
                              providerId={provider.id}
                              name={provider.name}
                              logoUrl={provider.logoUrl}
                              logoVerified={provider.logoVerified}
                              size={30}
                              theme={theme}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <h2 className="text-sm font-bold truncate">{provider.name}</h2>
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold ${sv.bg} ${sv.text}`}
                                >
                                  <StatusIcon
                                    className={`w-3 h-3 ${sv.spin || isTesting ? 'animate-spin' : ''}`}
                                  />
                                  <span>{isTesting ? 'CHECKING' : provider.status}</span>
                                </span>
                              </div>
                              <div className="flex items-center gap-2 flex-wrap mt-1">
                                <span
                                  className={`text-[10px] font-mono ${
                                    isDark ? 'text-zinc-400' : 'text-slate-500'
                                  }`}
                                >
                                  {provider.envVarName} • {provider.configured ? 'Key Set' : 'Not Set'}
                                </span>
                                <span
                                  className={`inline-flex items-center gap-1 text-[10px] font-medium ${
                                    provider.logoVerified
                                      ? isDark
                                        ? 'text-sky-300'
                                        : 'text-sky-700'
                                      : isDark
                                      ? 'text-amber-300'
                                      : 'text-amber-700'
                                  }`}
                                >
                                  {provider.logoVerified ? (
                                    <>
                                      <BadgeCheck className="w-3 h-3" />
                                      <span>Official Logo Verified</span>
                                    </>
                                  ) : (
                                    <>
                                      <ShieldAlert className="w-3 h-3" />
                                      <span>Logo Unverified</span>
                                    </>
                                  )}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Controls: Test + Enable/Disable */}
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleTestSingle(provider.id)}
                              disabled={isTesting}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                                isDark
                                  ? 'bg-white/[0.05] hover:bg-white/[0.1] border-white/15 text-zinc-100'
                                  : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
                              }`}
                              title="Run live API connection test"
                            >
                              <Play className="w-3 h-3" />
                              <span>{isTesting ? 'Testing' : 'Test'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleToggleEnabled(provider)}
                              disabled={isToggling}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                                provider.manualDisabled
                                  ? isDark
                                    ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/35 text-emerald-300'
                                    : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-700'
                                  : isDark
                                  ? 'bg-rose-500/12 hover:bg-rose-500/22 border-rose-500/30 text-rose-300'
                                  : 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-700'
                              }`}
                              title={
                                provider.manualDisabled
                                  ? 'Enable provider routing'
                                  : 'Disable provider routing (keeps credentials)'
                              }
                            >
                              <Power className="w-3 h-3" />
                              <span>{provider.manualDisabled ? 'Enable' : 'Disable'}</span>
                            </button>
                          </div>
                        </div>

                        {/* Status + Recovery Badge Row */}
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className={`text-xs ${isDark ? 'text-zinc-300' : 'text-slate-600'}`}>
                            {provider.statusMessage}
                          </div>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold ${recoveryBadge.className}`}
                          >
                            <RotateCcw className="w-2.5 h-2.5" />
                            <span>{recoveryBadge.label}</span>
                          </span>
                        </div>

                        {/* Real Telemetry Grid */}
                        <div
                          className={`grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl border p-2.5 text-[11px] font-mono tabular-nums ${
                            isDark ? 'bg-white/[0.02] border-white/10' : 'bg-slate-50 border-slate-200'
                          }`}
                        >
                          <div>
                            <div className={`text-[10px] font-sans ${isDark ? 'text-zinc-500' : 'text-slate-500'}`}>
                              OK Latency
                            </div>
                            <div className="mt-0.5 font-semibold flex items-center gap-1">
                              <Activity className="w-3 h-3 text-[#E95C5A]" />
                              <span>
                                {provider.lastLatencyMs !== null ? `${provider.lastLatencyMs}ms` : '—'}
                              </span>
                            </div>
                          </div>

                          <div>
                            <div className={`text-[10px] font-sans ${isDark ? 'text-zinc-500' : 'text-slate-500'}`}>
                              Uptime
                            </div>
                            <div className="mt-0.5 font-semibold">
                              {provider.uptimePercent !== null ? `${provider.uptimePercent}%` : '—'}
                            </div>
                          </div>

                          <div>
                            <div className={`text-[10px] font-sans ${isDark ? 'text-zinc-500' : 'text-slate-500'}`}>
                              Requests (OK/Err)
                            </div>
                            <div className="mt-0.5 font-semibold">
                              <span className="text-emerald-500">{provider.requestSuccessCount}</span>
                              {' / '}
                              <span className={provider.requestFailureCount > 0 ? 'text-rose-500' : ''}>
                                {provider.requestFailureCount}
                              </span>
                            </div>
                          </div>

                          <div>
                            <div className={`text-[10px] font-sans ${isDark ? 'text-zinc-500' : 'text-slate-500'}`}>
                              Last Verified
                            </div>
                            <div className="mt-0.5 font-semibold flex items-center gap-1">
                              <Clock className="w-3 h-3 text-zinc-400" />
                              <span>{formatRelativeTime(provider.lastSuccessAt)}</span>
                            </div>
                          </div>
                        </div>

                        {/* Last Error Banner */}
                        {provider.lastError && (
                          <div
                            className={`rounded-lg border px-2.5 py-1.5 text-[11px] flex items-start gap-2 ${
                              isDark
                                ? 'bg-rose-500/10 border-rose-500/25 text-rose-200'
                                : 'bg-rose-50 border-rose-200 text-rose-700'
                            }`}
                          >
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span className="break-words">
                              <span className="font-mono font-semibold mr-1">{provider.lastError.code}:</span>
                              {provider.lastError.message}
                            </span>
                          </div>
                        )}

                        {/* Models Availability */}
                        <div className="flex flex-wrap gap-1.5">
                          {provider.models.map((m) => (
                            <span
                              key={m.id}
                              className={`text-[10px] font-mono px-2 py-0.5 rounded-md border ${
                                m.available
                                  ? isDark
                                    ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                                    : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                  : isDark
                                  ? 'bg-white/[0.03] border-white/10 text-zinc-500'
                                  : 'bg-slate-100 border-slate-200 text-slate-500'
                              }`}
                              title={m.disabledReason || 'Model available'}
                            >
                              {m.id}
                            </span>
                          ))}
                        </div>

                        {/* Error History Toggle */}
                        {provider.errorHistory.length > 0 && (
                          <div className={`pt-2 border-t ${isDark ? 'border-white/10' : 'border-slate-100'}`}>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedErrors((prev) => ({
                                  ...prev,
                                  [provider.id]: !prev[provider.id],
                                }))
                              }
                              className={`w-full flex items-center justify-between text-[11px] font-semibold ${
                                isDark ? 'text-amber-300' : 'text-amber-700'
                              }`}
                            >
                              <span className="inline-flex items-center gap-1.5">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                <span>Error History ({provider.errorHistory.length})</span>
                              </span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>

                            {isExpanded && (
                              <div className="mt-2 space-y-1.5 max-h-40 overflow-y-auto custom-scrollbar">
                                {provider.errorHistory.map((entry) => (
                                  <div
                                    key={entry.id}
                                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] ${
                                      isDark
                                        ? 'bg-black/30 border-white/10 text-zinc-300'
                                        : 'bg-slate-50 border-slate-200 text-slate-700'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2 font-mono text-[10px] opacity-75">
                                      <span>
                                        {entry.status} • {entry.code}
                                        {entry.modelId ? ` • ${entry.modelId}` : ''}
                                      </span>
                                      <span>{formatRelativeTime(entry.timestamp)}</span>
                                    </div>
                                    <div className="mt-0.5 break-words">{entry.message}</div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
