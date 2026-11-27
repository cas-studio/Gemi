import React from 'react';
import type { CasproAIState } from './CasproCore3D.js';

interface CasAIConstellationCoreProps {
  state?: CasproAIState;
  size?: number;
  className?: string;
  audioVolume?: number;
}

/**
 * CAS AI Constellation Core
 * Directly inspired by the uploaded visual reference:
 * - 3 radiant starlight nodes in orbital constellation formation (∴)
 * - Shimmering starlight rays & breathing neural linkages
 * - State-reactive chromatic energy
 * - 100% GPU-accelerated CSS transforms with zero CPU lag
 */
export const CasAIConstellationCore: React.FC<CasAIConstellationCoreProps> = ({
  state = 'idle',
  size = 40,
  className = '',
  audioVolume = 0,
}) => {
  const isDynamic =
    state === 'thinking' ||
    state === 'listening' ||
    state === 'speaking' ||
    state === 'creating_image' ||
    state === 'generating_video';

  // Determine state-specific glow colors & rotation speed
  const getVisualStyles = () => {
    switch (state) {
      case 'listening':
        return {
          glowColor: '#38bdf8', // Sky cyan
          dotColor: '#0284c7',
          auraColor: 'rgba(56, 189, 248, 0.4)',
          duration: '3s',
          scale: audioVolume > 0 ? 1 + audioVolume * 0.25 : 1.1,
          label: 'Listening',
        };
      case 'thinking':
        return {
          glowColor: '#8b5cf6', // Violet/purple chromatic
          dotColor: '#6d28d9',
          auraColor: 'rgba(139, 92, 246, 0.45)',
          duration: '2.2s',
          scale: 1.15,
          label: 'Thinking',
        };
      case 'speaking':
        return {
          glowColor: '#ec4899', // Rose pink
          dotColor: '#be185d',
          auraColor: 'rgba(236, 72, 153, 0.4)',
          duration: '2.8s',
          scale: audioVolume > 0 ? 1 + audioVolume * 0.2 : 1.08,
          label: 'Speaking',
        };
      case 'creating_image':
      case 'generating_video':
        return {
          glowColor: '#f59e0b', // Amber/orange
          dotColor: '#d97706',
          auraColor: 'rgba(245, 158, 11, 0.45)',
          duration: '2.4s',
          scale: 1.12,
          label: 'Creating',
        };
      default:
        // Idle
        return {
          glowColor: '#0ea5e9', // Subtle sky blue
          dotColor: '#0f172a', // Deep slate
          auraColor: 'rgba(14, 165, 233, 0.25)',
          duration: '6s',
          scale: 1,
          label: 'Ready',
        };
    }
  };

  const style = getVisualStyles();
  const half = size / 2;
  const radius = size * 0.32;

  // 3 nodes in equilateral constellation arrangement (∴)
  const nodeAngles = [
    -Math.PI / 2, // Top
    Math.PI / 6, // Bottom Right
    (5 * Math.PI) / 6, // Bottom Left
  ];

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${className}`}
      style={{
        width: size,
        height: size,
        transform: `scale(${style.scale})`,
        transition: 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      {/* Ambient Pulsing Aura */}
      <div
        className="absolute inset-0 rounded-full filter blur-[10px] transition-colors duration-500 pointer-events-none"
        style={{
          background: style.auraColor,
          transform: isDynamic ? 'scale(1.2)' : 'scale(1)',
        }}
      />

      {/* Rotating Constellation Cluster (∴) */}
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="w-full h-full relative z-10 overflow-visible"
        style={{
          animation: `spin-constellation ${style.duration} linear infinite`,
          willChange: 'transform',
        }}
      >
        <defs>
          <radialGradient id="star-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={style.glowColor} stopOpacity="1" />
            <stop offset="60%" stopColor={style.glowColor} stopOpacity="0.5" />
            <stop offset="100%" stopColor={style.glowColor} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Delicate Connecting Neural Energy Linkage Lines */}
        <polygon
          points={nodeAngles
            .map((a) => {
              const x = half + radius * Math.cos(a);
              const y = half + radius * Math.sin(a);
              return `${x},${y}`;
            })
            .join(' ')}
          fill="none"
          stroke={style.glowColor}
          strokeWidth="0.75"
          strokeOpacity={isDynamic ? '0.45' : '0.2'}
          strokeDasharray={isDynamic ? '2 2' : 'none'}
        />

        {/* 3 Starlight Nodes */}
        {nodeAngles.map((angle, idx) => {
          const x = half + radius * Math.cos(angle);
          const y = half + radius * Math.sin(angle);
          const dotRadius = size * 0.085;

          return (
            <g key={idx}>
              {/* Outer Star Glow */}
              <circle
                cx={x}
                cy={y}
                r={dotRadius * 2.2}
                fill="url(#star-glow)"
                opacity={isDynamic ? 0.9 : 0.6}
              />
              {/* Core Star Node */}
              <circle
                cx={x}
                cy={y}
                r={dotRadius}
                fill={style.dotColor}
                style={{
                  filter: `drop-shadow(0 0 ${dotRadius * 1.5}px ${style.glowColor})`,
                  animation: `twinkle-node 1.5s ease-in-out infinite alternate ${idx * 0.4}s`,
                }}
              />
              {/* Center Starlight Sparkle */}
              <circle
                cx={x}
                cy={y}
                r={dotRadius * 0.4}
                fill="#ffffff"
                opacity={0.9}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
};
