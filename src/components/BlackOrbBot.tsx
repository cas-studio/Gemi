import React, { useId } from 'react';

export type BlackOrbState = 'idle' | 'thinking' | 'speaking' | 'listening' | 'creating_image' | 'generating_video' | 'error';

interface BlackOrbBotProps {
  size?: number;
  state?: BlackOrbState;
  showShadow?: boolean;
  className?: string;
  onClick?: () => void;
  title?: string;
}

/**
 * BlackOrbBot:
 * Recreates the floating glossy 3D black spherical AI bot with two glowing vertical
 * white capsule eyes looking left/right and blinking above a soft floor shadow.
 */
export const BlackOrbBot: React.FC<BlackOrbBotProps> = ({
  size = 96,
  state = 'idle',
  showShadow = true,
  className = '',
  onClick,
  title,
}) => {
  const uid = useId().replace(/:/g, '');
  const isThinking = state === 'thinking';
  const isSpeaking = state === 'speaking';
  const isListening = state === 'listening';

  const sphereSize = size;
  const containerHeight = showShadow ? Math.round(size * 1.24) : size;
  const shadowWidth = Math.round(size * 0.64);
  const shadowHeight = Math.max(4, Math.round(size * 0.1));

  return (
    <div
      onClick={onClick}
      title={title}
      className={`relative inline-flex flex-col items-center justify-center select-none shrink-0 ${
        onClick ? 'cursor-pointer active:scale-95 transition-transform' : ''
      } ${className}`}
      style={{ width: sphereSize, height: containerHeight }}
    >
      {/* Floating Glossy Black 3D Sphere */}
      <div
        className="relative animate-orb-float"
        style={{
          width: sphereSize,
          height: sphereSize,
          animationDuration: isThinking ? '1.6s' : isSpeaking ? '1.2s' : '3.2s',
        }}
      >
        <svg
          viewBox="0 0 120 120"
          width={sphereSize}
          height={sphereSize}
          className="overflow-visible block"
          aria-hidden="true"
        >
          <defs>
            {/* 3D Glossy Obsidian Sphere Shading */}
            <radialGradient id={`orb-body-${uid}`} cx="36%" cy="28%" r="68%" fx="32%" fy="24%">
              <stop offset="0%" stopColor="#52525b" />
              <stop offset="22%" stopColor="#27272a" />
              <stop offset="55%" stopColor="#09090b" />
              <stop offset="88%" stopColor="#020203" />
              <stop offset="100%" stopColor="#18181b" />
            </radialGradient>

            {/* Subtle top glossy highlight */}
            <radialGradient id={`orb-shine-${uid}`} cx="34%" cy="22%" r="36%">
              <stop offset="0%" stopColor="rgba(255,255,255,0.28)" />
              <stop offset="60%" stopColor="rgba(255,255,255,0.05)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0)" />
            </radialGradient>

            {/* Glowing White Eye Soft Bloom */}
            <filter id={`eye-glow-${uid}`} x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="2.6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle outer rim contrast ring so sphere pops on dark and light backgrounds */}
          <circle
            cx="60"
            cy="60"
            r="56"
            fill={`url(#orb-body-${uid})`}
            stroke={
              isThinking
                ? 'rgba(168, 85, 247, 0.45)'
                : isSpeaking
                ? 'rgba(56, 189, 248, 0.45)'
                : isListening
                ? 'rgba(74, 136, 247, 0.45)'
                : 'rgba(255, 255, 255, 0.16)'
            }
            strokeWidth={sphereSize < 40 ? '2' : '1.2'}
          />

          {/* Top Gloss Specular Reflection */}
          <ellipse cx="46" cy="34" rx="28" ry="18" fill={`url(#orb-shine-${uid})`} />

          {/* Bottom soft rim reflection */}
          <path
            d="M 24 88 A 48 48 0 0 0 96 88"
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Animated Eyes Group: Look left-right + blink */}
          <g className={isThinking ? 'animate-orb-eyes-scan' : 'animate-orb-eyes-look'}>
            <g className="animate-orb-eyes-blink" style={{ transformOrigin: '60px 56px' }}>
              {/* Left Capsule Eye */}
              <rect
                x="41"
                y="45"
                width="10"
                height={isSpeaking ? '23' : '20'}
                rx="5"
                ry="5"
                fill="#ffffff"
                filter={`url(#eye-glow-${uid})`}
              />
              {/* Right Capsule Eye */}
              <rect
                x="63"
                y="45"
                width="10"
                height={isSpeaking ? '23' : '20'}
                rx="5"
                ry="5"
                fill="#ffffff"
                filter={`url(#eye-glow-${uid})`}
              />
            </g>
          </g>
        </svg>
      </div>

      {/* Soft Elliptical Ground Shadow */}
      {showShadow && (
        <div
          className="rounded-full animate-orb-shadow pointer-events-none"
          style={{
            width: shadowWidth,
            height: shadowHeight,
            marginTop: Math.max(4, Math.round(size * 0.08)),
            background: 'radial-gradient(ellipse at center, rgba(15, 23, 42, 0.42) 0%, rgba(15, 23, 42, 0.14) 52%, transparent 78%)',
            filter: 'blur(2px)',
            animationDuration: isThinking ? '1.6s' : isSpeaking ? '1.2s' : '3.2s',
          }}
        />
      )}
    </div>
  );
};
