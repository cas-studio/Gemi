import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  X,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  MinusCircle,
} from 'lucide-react';
import { api } from '../services/api.js';
import type {
  PartnerProviderPublic,
  ProviderId,
  ProviderStatus,
} from '../types/index.js';
import { PartnerLogo } from './PartnerLogos.js';

interface AIPartnersShowcaseProps {
  isOpen: boolean;
  onClose: () => void;
  theme: 'dark' | 'light';
}

interface PartnerDisplayItem {
  id: ProviderId;
  name: string;
  logoUrl: string;
  logoVerified: boolean;
}

/**
 * Exact 12 official technology partners split across two separate
 * opposite-scrolling horizontal marquee rows (6 top, 6 bottom).
 */
const TOP_ROW_SPEC: ReadonlyArray<{ id: ProviderId; name: string }> = [
  { id: 'openai', name: 'OpenAI' },
  { id: 'openrouter', name: 'OpenRouter' },
  { id: 'chutes', name: 'Chutes' },
  { id: 'bfl', name: 'Black Forest Labs (FLUX)' },
  { id: 'fal', name: 'fal.ai' },
  { id: 'google-gemini', name: 'Google Gemini' },
];

const BOTTOM_ROW_SPEC: ReadonlyArray<{ id: ProviderId; name: string }> = [
  { id: 'google-ai-studio', name: 'Google AI Studio' },
  { id: 'anthropic', name: 'Anthropic (Claude)' },
  { id: 'deepseek', name: 'DeepSeek' },
  { id: 'groq', name: 'Groq' },
  { id: 'mistral', name: 'Mistral AI' },
  { id: 'sambanova', name: 'SambaNova' },
];

export function formatRelativeTime(iso: string | null): string {
  if (!iso) return 'Never';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 10) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(iso).toLocaleDateString();
}

export function getStatusVisual(status: ProviderStatus, theme: 'dark' | 'light') {
  switch (status) {
    case 'ACTIVE':
      return {
        dot: 'bg-emerald-500',
        ring: 'bg-emerald-400',
        text: theme === 'dark' ? 'text-emerald-300' : 'text-emerald-700',
        bg: theme === 'dark' ? 'bg-emerald-500/12 border-emerald-500/30' : 'bg-emerald-50 border-emerald-200',
        icon: CheckCircle2,
        pulse: true,
      };
    case 'CHECKING':
      return {
        dot: 'bg-sky-400',
        ring: 'bg-sky-400',
        text: theme === 'dark' ? 'text-sky-300' : 'text-sky-700',
        bg: theme === 'dark' ? 'bg-sky-500/12 border-sky-500/30' : 'bg-sky-50 border-sky-200',
        icon: Loader2,
        pulse: false,
        spin: true,
      };
    case 'INVALID KEY':
      return {
        dot: 'bg-rose-500',
        ring: 'bg-rose-500',
        text: theme === 'dark' ? 'text-rose-300' : 'text-rose-700',
        bg: theme === 'dark' ? 'bg-rose-500/12 border-rose-500/35' : 'bg-rose-50 border-rose-200',
        icon: XCircle,
        pulse: false,
      };
    case 'QUOTA EXCEEDED':
      return {
        dot: 'bg-amber-500',
        ring: 'bg-amber-400',
        text: theme === 'dark' ? 'text-amber-300' : 'text-amber-700',
        bg: theme === 'dark' ? 'bg-amber-500/12 border-amber-500/35' : 'bg-amber-50 border-amber-200',
        icon: AlertTriangle,
        pulse: false,
      };
    case 'MODEL UNAVAILABLE':
      return {
        dot: 'bg-orange-500',
        ring: 'bg-orange-400',
        text: theme === 'dark' ? 'text-orange-300' : 'text-orange-700',
        bg: theme === 'dark' ? 'bg-orange-500/12 border-orange-500/35' : 'bg-orange-50 border-orange-200',
        icon: AlertTriangle,
        pulse: false,
      };
    case 'OFFLINE':
      return {
        dot: 'bg-red-500',
        ring: 'bg-red-400',
        text: theme === 'dark' ? 'text-red-300' : 'text-red-700',
        bg: theme === 'dark' ? 'bg-red-500/12 border-red-500/35' : 'bg-red-50 border-red-200',
        icon: XCircle,
        pulse: false,
      };
    case 'NOT CONFIGURED':
    default:
      return {
        dot: theme === 'dark' ? 'bg-zinc-500' : 'bg-slate-400',
        ring: theme === 'dark' ? 'bg-zinc-500' : 'bg-slate-400',
        text: theme === 'dark' ? 'text-zinc-400' : 'text-slate-600',
        bg: theme === 'dark' ? 'bg-white/[0.04] border-white/10' : 'bg-slate-100 border-slate-200',
        icon: MinusCircle,
        pulse: false,
      };
  }
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    setReduced(mql.matches);
    mql.addEventListener?.('change', onChange);
    return () => mql.removeEventListener?.('change', onChange);
  }, []);

  return reduced;
}

interface PartnerTileProps {
  item: PartnerDisplayItem;
  theme: 'dark' | 'light';
  index: number;
  isDuplicate?: boolean;
}

const PartnerTile: React.FC<PartnerTileProps> = ({
  item,
  theme,
  index,
  isDuplicate = false,
}) => {
  const isDark = theme === 'dark';

  return (
    <div
      aria-hidden={isDuplicate || undefined}
      style={{ animationDelay: `${(index % 6) * 65}ms` }}
      className={`partner-marquee-item flex items-center gap-3.5 sm:gap-4 px-5 sm:px-6 py-3.5 sm:py-4 rounded-2xl border shrink-0 select-none ${
        isDark
          ? 'bg-[#12141a]/90 border-white/[0.09] hover:border-white/[0.22] hover:bg-[#171a22] hover:shadow-[0_12px_30px_-14px_rgba(233,92,90,0.4)]'
          : 'bg-white/95 border-slate-200/90 hover:border-slate-300 hover:bg-white hover:shadow-[0_12px_28px_-14px_rgba(15,23,42,0.16)]'
      }`}
    >
      <PartnerLogo
        providerId={item.id}
        name={item.name}
        logoUrl={item.logoUrl}
        logoVerified={item.logoVerified}
        size={30}
        theme={theme}
        className="partner-marquee-logo"
      />
      <span
        className={`partner-marquee-name text-sm sm:text-base font-semibold tracking-tight whitespace-nowrap ${
          isDark ? 'text-white' : 'text-slate-900'
        }`}
      >
        {item.name}
      </span>
    </div>
  );
};

export const AIPartnersShowcase: React.FC<AIPartnersShowcaseProps> = ({
  isOpen,
  onClose,
  theme,
}) => {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [providers, setProviders] = useState<PartnerProviderPublic[]>([]);
  const [loading, setLoading] = useState(true);

  const loadProviders = useCallback(async () => {
    try {
      setLoading(true);
      const data = await api.getProviders();
      setProviders(data.providers);
    } catch {
      setProviders([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    loadProviders();
  }, [isOpen, loadProviders]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const providerMap = useMemo(() => {
    const map = new Map<ProviderId, PartnerProviderPublic>();
    for (const provider of providers) {
      map.set(provider.id, provider);
    }
    return map;
  }, [providers]);

  const buildVerifiedRow = useCallback(
    (spec: ReadonlyArray<{ id: ProviderId; name: string }>): PartnerDisplayItem[] => {
      const items: PartnerDisplayItem[] = [];
      for (const entry of spec) {
        const verified = providerMap.get(entry.id);
        if (verified && verified.logoVerified && verified.logoUrl) {
          items.push({
            id: entry.id,
            name: entry.name,
            logoUrl: verified.logoUrl,
            logoVerified: true,
          });
        }
      }
      return items;
    },
    [providerMap]
  );

  const topRow = useMemo(() => buildVerifiedRow(TOP_ROW_SPEC), [buildVerifiedRow]);
  const bottomRow = useMemo(() => buildVerifiedRow(BOTTOM_ROW_SPEC), [buildVerifiedRow]);
  const allVerified = useMemo(() => [...topRow, ...bottomRow], [topRow, bottomRow]);

  if (!isOpen) return null;

  const isDark = theme === 'dark';

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col overflow-hidden ${
        isDark ? 'bg-[#07080b] text-white' : 'bg-[#f8f9fc] text-slate-900'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="Technology Partners"
    >
      {/* Subtle Ambient Glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div
          className={`absolute -top-32 -left-24 w-[420px] h-[420px] rounded-full blur-3xl ${
            isDark ? 'bg-[#E95C5A]/[0.08]' : 'bg-[#E95C5A]/[0.06]'
          }`}
        />
        <div
          className={`absolute -bottom-32 -right-24 w-[440px] h-[440px] rounded-full blur-3xl ${
            isDark ? 'bg-indigo-500/[0.06]' : 'bg-indigo-500/[0.05]'
          }`}
        />
      </div>

      {/* Minimal Header */}
      <header
        className={`relative z-20 flex items-center justify-between px-4 sm:px-8 py-4 border-b backdrop-blur-xl ${
          isDark
            ? 'bg-[#07080b]/85 border-white/[0.07]'
            : 'bg-[#f8f9fc]/85 border-slate-200/80'
        }`}
      >
        <h2
          className={`text-lg sm:text-xl font-bold tracking-tight ${
            isDark ? 'text-white' : 'text-slate-900'
          }`}
        >
          Technology Partners
        </h2>

        <button
          type="button"
          onClick={onClose}
          className={`p-2 rounded-xl border transition-colors ${
            isDark
              ? 'bg-white/[0.04] hover:bg-white/[0.1] border-white/10 text-zinc-300 hover:text-white'
              : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-600 hover:text-slate-900'
          }`}
          aria-label="Close Technology Partners"
        >
          <X className="w-5 h-5" />
        </button>
      </header>

      {/* Center Stage: Official Logos + Company Names Only */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center overflow-y-auto py-10 sm:py-16">
        {loading ? (
          <div className="w-full max-w-6xl px-4 sm:px-8 space-y-5">
            {[0, 1].map((row) => (
              <div key={row} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className={`h-16 rounded-2xl border animate-pulse ${
                      isDark
                        ? 'bg-white/[0.03] border-white/[0.07]'
                        : 'bg-white border-slate-200'
                    }`}
                  />
                ))}
              </div>
            ))}
          </div>
        ) : prefersReducedMotion ? (
          /* Accessible static responsive layout when prefers-reduced-motion is enabled */
          <section
            className="w-full max-w-6xl mx-auto px-4 sm:px-8"
            aria-label="Technology Partners List"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {allVerified.map((item, idx) => (
                <PartnerTile
                  key={item.id}
                  item={item}
                  theme={theme}
                  index={idx}
                />
              ))}
            </div>
          </section>
        ) : (
          /* Two separate horizontal scrolling rows moving in opposite directions */
          <section
            className="w-full max-w-[1440px] mx-auto space-y-5 sm:space-y-7"
            aria-label="Technology Partners Marquee"
          >
            {/* Row 1 — Continuous smooth scroll left */}
            <div className="partner-marquee-viewport py-2">
              <div className="partner-marquee-track partner-marquee-track-left">
                <div className="flex items-center gap-4 sm:gap-5 pr-4 sm:pr-5">
                  {topRow.map((item, idx) => (
                    <PartnerTile
                      key={`r1-a-${item.id}`}
                      item={item}
                      theme={theme}
                      index={idx}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-4 sm:gap-5 pr-4 sm:pr-5" aria-hidden="true">
                  {topRow.map((item, idx) => (
                    <PartnerTile
                      key={`r1-b-${item.id}`}
                      item={item}
                      theme={theme}
                      index={idx}
                      isDuplicate
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Row 2 — Continuous smooth scroll right (opposite direction) */}
            <div className="partner-marquee-viewport py-2">
              <div className="partner-marquee-track partner-marquee-track-right">
                <div className="flex items-center gap-4 sm:gap-5 pr-4 sm:pr-5">
                  {bottomRow.map((item, idx) => (
                    <PartnerTile
                      key={`r2-a-${item.id}`}
                      item={item}
                      theme={theme}
                      index={idx}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-4 sm:gap-5 pr-4 sm:pr-5" aria-hidden="true">
                  {bottomRow.map((item, idx) => (
                    <PartnerTile
                      key={`r2-b-${item.id}`}
                      item={item}
                      theme={theme}
                      index={idx}
                      isDuplicate
                    />
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
};
