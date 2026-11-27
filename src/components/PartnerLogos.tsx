import React, { useState } from 'react';
import type { ProviderId } from '../types/index.js';

interface PartnerLogoProps {
  providerId: ProviderId;
  name: string;
  logoUrl?: string | null;
  logoVerified?: boolean;
  size?: number;
  theme?: 'dark' | 'light';
  className?: string;
}

/**
 * Renders verified official company logo assets served from /partner-logos/*.
 * Preserves each logo's original colors, proportions, and shape via object-contain
 * on a neutral white backdrop. If a logo cannot be verified or fails to load,
 * falls back honestly to a neutral monogram placeholder marked unverified.
 */
export const PartnerLogo: React.FC<PartnerLogoProps> = ({
  providerId,
  name,
  logoUrl,
  logoVerified = false,
  size = 28,
  theme = 'dark',
  className = '',
}) => {
  const [loadFailed, setLoadFailed] = useState(false);

  const initials = name
    .split(/[\s—-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() || '')
    .join('') || 'AI';

  const canRenderOfficialLogo = Boolean(logoVerified && logoUrl && !loadFailed);

  if (!canRenderOfficialLogo) {
    return (
      <div
        className={`flex items-center justify-center rounded-lg font-mono font-bold select-none ${
          theme === 'dark'
            ? 'bg-zinc-800 text-zinc-300 border border-zinc-700'
            : 'bg-slate-200 text-slate-700 border border-slate-300'
        } ${className}`}
        style={{ width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.36)) }}
        title={`${name} (logo unverified)`}
        aria-label={`${name} placeholder logo (unverified)`}
      >
        {initials}
      </div>
    );
  }

  return (
    <div
      className={`flex items-center justify-center rounded-xl bg-white p-1.5 border border-black/[0.08] shadow-xs overflow-hidden shrink-0 ${className}`}
      style={{ width: size + 12, height: size + 12 }}
    >
      <img
        src={logoUrl!}
        alt={`${name} official logo`}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        onError={() => setLoadFailed(true)}
        data-provider-logo={providerId}
        className="w-full h-full object-contain select-none pointer-events-none"
      />
    </div>
  );
};
