import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../services/api.js';
import type {
  AdminMetrics,
  PartnerProviderAdmin,
  ProviderId,
  ProvidersSummary,
} from '../types/index.js';
import { PartnerLogo } from './PartnerLogos.js';
import { formatRelativeTime, getStatusVisual } from './AIPartnersShowcase.js';
import { getRecoveryBadge } from './AdminPartnersPanel.js';
import {
  ShieldAlert,
  Users,
  Activity,
  Cpu,
  Server,
  RefreshCw,
  Play,
  Power,
  BadgeCheck,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';

export const AdminDashboard: React.FC = () => {
  const { user } = useAuth();
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [providers, setProviders] = useState<PartnerProviderAdmin[]>([]);
  const [providerSummary, setProviderSummary] = useState<ProvidersSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [testingAll, setTestingAll] = useState(false);
  const [testingId, setTestingId] = useState<ProviderId | null>(null);
  const [togglingId, setTogglingId] = useState<ProviderId | null>(null);

  const fetchAll = useCallback(async () => {
    try {
      const [metricsData, providersData] = await Promise.all([
        api.getAdminMetrics(),
        api.getAdminProviders(),
      ]);
      setMetrics(metricsData);
      setProviders(providersData.providers);
      setProviderSummary(providersData.summary);
    } catch (err) {
      console.error('Failed to load admin telemetry:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'admin') {
      fetchAll();
    } else {
      setIsLoading(false);
    }
  }, [user, fetchAll]);

  const handleTestSingle = async (id: ProviderId) => {
    try {
      setTestingId(id);
      const res = await api.testAdminProvider(id);
      setProviders((prev) => prev.map((p) => (p.id === id ? res.provider : p)));
      setProviderSummary(res.summary);
    } catch (err) {
      console.error('Provider test failed:', err);
    } finally {
      setTestingId(null);
    }
  };

  const handleTestAll = async () => {
    try {
      setTestingAll(true);
      const res = await api.testAllAdminProviders();
      setProviders(res.providers);
      setProviderSummary(res.summary);
    } catch (err) {
      console.error('Batch provider verification failed:', err);
    } finally {
      setTestingAll(false);
    }
  };

  const handleToggleEnabled = async (provider: PartnerProviderAdmin) => {
    try {
      setTogglingId(provider.id);
      const res = await api.toggleAdminProvider(provider.id, provider.manualDisabled);
      setProviders((prev) => prev.map((p) => (p.id === provider.id ? res.provider : p)));
      setProviderSummary(res.summary);
    } catch (err) {
      console.error('Provider toggle failed:', err);
    } finally {
      setTogglingId(null);
    }
  };

  if (!user || user.role !== 'admin') {
    return (
      <div className="p-8 text-center glass-panel rounded-2xl border border-rose-500/20 max-w-md mx-auto my-12">
        <ShieldAlert className="w-12 h-12 text-rose-500 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-white mb-1">Access Denied</h2>
        <p className="text-xs text-slate-400">
          This portal requires verified administrative authorization credentials.
        </p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <RefreshCw className="w-8 h-8 text-cyan-400 animate-spin" />
      </div>
    );
  }

  if (!metrics) {
    return (
      <div className="p-8 text-center glass-panel rounded-2xl border border-white/10">
        <p className="text-slate-400">Unable to load telemetry metrics.</p>
      </div>
    );
  }

  const configuredProviders = providers.filter((p) => p.configured);
  const measuredUptimes = configuredProviders
    .map((p) => p.uptimePercent)
    .filter((v): v is number => v !== null);
  const realAvgUptime =
    measuredUptimes.length > 0
      ? Number((measuredUptimes.reduce((a, b) => a + b, 0) / measuredUptimes.length).toFixed(1))
      : null;

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-rose-500/20 text-rose-300 border border-rose-500/30">
              Admin Gateway
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <ShieldAlert className="w-6 h-6 text-rose-400" />
            System Administration & Telemetry
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Live multi-provider health monitoring, verified official logos, usage telemetry, and recovery controls.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleTestAll}
            disabled={testingAll}
            className="flex items-center gap-2 py-2 px-3.5 rounded-xl bg-[#E95C5A] hover:bg-[#d84c4a] text-xs font-semibold text-white transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${testingAll ? 'animate-spin' : ''}`} />
            <span>{testingAll ? 'Verifying Providers...' : 'Verify All Configured'}</span>
          </button>
          <button
            type="button"
            onClick={fetchAll}
            className="flex items-center gap-2 py-2 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-white transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* System KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 glass-panel rounded-2xl border border-white/10">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Total Registered Users</span>
            <Users className="w-4 h-4 text-cyan-400" />
          </div>
          <span className="text-3xl font-extrabold text-white">{metrics.totalUsers}</span>
          <span className="text-[11px] text-emerald-400 block mt-1">
            {metrics.activeUsers24h} active in past 24h
          </span>
        </div>

        <div className="p-5 glass-panel rounded-2xl border border-white/10">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Total System Tokens</span>
            <Cpu className="w-4 h-4 text-purple-400" />
          </div>
          <span className="text-3xl font-extrabold text-white">
            {metrics.totalTokensConsumed.toLocaleString()}
          </span>
          <span className="text-[11px] text-slate-400 block mt-1">
            Input & Completion tokens
          </span>
        </div>

        <div className="p-5 glass-panel rounded-2xl border border-white/10">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Generations Executed</span>
            <Activity className="w-4 h-4 text-emerald-400" />
          </div>
          <span className="text-3xl font-extrabold text-white">
            {metrics.totalGenerations.toLocaleString()}
          </span>
          <span className="text-[11px] text-emerald-400 block mt-1">Across all modalities</span>
        </div>

        <div className="p-5 glass-panel rounded-2xl border border-white/10">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Live Provider Health</span>
            <Server className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-emerald-400 font-mono tabular-nums">
              {realAvgUptime !== null ? `${realAvgUptime}%` : '—'}
            </span>
            <span className="text-[11px] text-slate-400">Measured Uptime</span>
          </div>
          <span className="text-[11px] text-slate-400 block mt-1 font-mono tabular-nums">
            Avg OK Latency:{' '}
            {providerSummary?.avgSuccessfulLatencyMs !== null &&
            providerSummary?.avgSuccessfulLatencyMs !== undefined
              ? `${providerSummary.avgSuccessfulLatencyMs}ms`
              : '—'}
          </span>
        </div>
      </div>

      {/* Live Multi-Provider Management Section */}
      <div className="p-6 glass-panel rounded-2xl border border-white/10 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">
              AI Partners & Multi-Provider Health Monitor
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Real-time server-verified status, official brand logos, automatic failure removal & recovery.
            </p>
          </div>
          {providerSummary && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums">
              <span className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-slate-200">
                Configured: {providerSummary.configured}/{providerSummary.total}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                Active: {providerSummary.active}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300">
                Disabled: {providerSummary.disabled + providerSummary.degraded}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-slate-400">
                Unconfigured: {providerSummary.unconfigured}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-300">
                Verified Logos: {providerSummary.verifiedLogos}/{providerSummary.total}
              </span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
          {providers.map((provider) => {
            const sv = getStatusVisual(provider.status, 'dark');
            const StatusIcon = sv.icon;
            const recovery = getRecoveryBadge(provider.autoRecoveryStatus, true);
            const isTesting = testingId === provider.id;
            const isToggling = togglingId === provider.id;

            return (
              <div
                key={provider.id}
                className="p-4 rounded-xl bg-slate-900/90 border border-white/10 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <PartnerLogo
                      providerId={provider.id}
                      name={provider.name}
                      logoUrl={provider.logoUrl}
                      logoVerified={provider.logoVerified}
                      size={28}
                      theme="dark"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-white truncate">{provider.name}</span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold ${sv.bg} ${sv.text}`}
                        >
                          <StatusIcon className={`w-3 h-3 ${sv.spin || isTesting ? 'animate-spin' : ''}`} />
                          <span>{isTesting ? 'CHECKING' : provider.status}</span>
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-400 font-mono">
                        <span>{provider.envVarName}</span>
                        {provider.logoVerified && (
                          <span className="inline-flex items-center gap-0.5 text-sky-300 font-sans">
                            <BadgeCheck className="w-3 h-3" />
                            Official Logo
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleTestSingle(provider.id)}
                      disabled={isTesting}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-white"
                    >
                      <Play className="w-3 h-3" />
                      <span>{isTesting ? '...' : 'Test'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleEnabled(provider)}
                      disabled={isToggling}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold ${
                        provider.manualDisabled
                          ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                          : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                      }`}
                    >
                      <Power className="w-3 h-3" />
                      <span>{provider.manualDisabled ? 'Enable' : 'Disable'}</span>
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] text-slate-300">
                  <span className="truncate">{provider.statusMessage}</span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold ${recovery.className}`}
                  >
                    <RotateCcw className="w-2.5 h-2.5" />
                    <span>{recovery.label}</span>
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2 pt-2 border-t border-white/5 text-[10px] font-mono tabular-nums text-slate-300">
                  <div>
                    <span className="text-slate-500 block font-sans">OK Latency</span>
                    <span>{provider.lastLatencyMs !== null ? `${provider.lastLatencyMs}ms` : '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block font-sans">Uptime</span>
                    <span>{provider.uptimePercent !== null ? `${provider.uptimePercent}%` : '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block font-sans">OK / Err</span>
                    <span>
                      <span className="text-emerald-400">{provider.requestSuccessCount}</span>/
                      <span className={provider.requestFailureCount > 0 ? 'text-rose-400' : ''}>
                        {provider.requestFailureCount}
                      </span>
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block font-sans">Checked</span>
                    <span>{formatRelativeTime(provider.lastSuccessAt)}</span>
                  </div>
                </div>

                {provider.lastError && (
                  <div className="rounded-lg bg-rose-500/10 border border-rose-500/20 px-2.5 py-1.5 text-[11px] text-rose-200 flex items-start gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span className="break-words">
                      <span className="font-mono font-semibold mr-1">{provider.lastError.code}:</span>
                      {provider.lastError.message}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Users Table */}
      <div className="p-6 glass-panel rounded-2xl border border-white/10 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">
          User Accounts & Generation Activity
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-slate-400">
                <th className="pb-3 font-semibold">User</th>
                <th className="pb-3 font-semibold">Email</th>
                <th className="pb-3 font-semibold">Role</th>
                <th className="pb-3 font-semibold">Created</th>
                <th className="pb-3 font-semibold text-right">Generations</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {metrics.recentUsers.map((u) => (
                <tr key={u.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 font-medium text-white">{u.name}</td>
                  <td className="py-3 text-slate-400">{u.email}</td>
                  <td className="py-3">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                        u.role === 'admin'
                          ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                          : 'bg-white/5 text-slate-300'
                      }`}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td className="py-3 text-slate-400">{new Date(u.createdAt).toLocaleDateString()}</td>
                  <td className="py-3 text-right font-bold text-cyan-400">{u.generationsCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
