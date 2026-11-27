import React, { useMemo } from 'react';
import type { CasproAIState } from './CasproCore3D.js';

interface AmbientGeminiBackgroundProps {
  state?: CasproAIState;
  audioVolume?: number; // 0 to 1
  className?: string;
}

export const AmbientGeminiBackground: React.FC<AmbientGeminiBackgroundProps> = ({
  state = 'idle',
  audioVolume = 0,
  className = '',
}) => {
  const isDynamic =
    state === 'listening' ||
    state === 'thinking' ||
    state === 'speaking' ||
    state === 'creating_image' ||
    state === 'generating_video';

  const stateModifiers = useMemo(() => {
    switch (state) {
      case 'listening':
        return {
          baseTint: 'bg-[#f0fdf4]',
          greenOpacity: 'opacity-85',
          redOpacity: 'opacity-50',
          yellowOpacity: 'opacity-75',
          blueOpacity: 'opacity-80',
          purpleOpacity: 'opacity-60',
          scaleBoost: audioVolume > 0 ? 1 + audioVolume * 0.15 : 1.05,
        };
      case 'thinking':
        return {
          baseTint: 'bg-[#fef2f2]',
          greenOpacity: 'opacity-50',
          redOpacity: 'opacity-90',
          yellowOpacity: 'opacity-60',
          blueOpacity: 'opacity-70',
          purpleOpacity: 'opacity-85',
          scaleBoost: 1.08,
        };
      case 'speaking':
        return {
          baseTint: 'bg-[#fefce8]',
          greenOpacity: 'opacity-75',
          redOpacity: 'opacity-70',
          yellowOpacity: 'opacity-95',
          blueOpacity: 'opacity-60',
          purpleOpacity: 'opacity-75',
          scaleBoost: audioVolume > 0 ? 1 + audioVolume * 0.18 : 1.06,
        };
      case 'creating_image':
      case 'generating_video':
        return {
          baseTint: 'bg-[#faf5ff]',
          greenOpacity: 'opacity-60',
          redOpacity: 'opacity-80',
          yellowOpacity: 'opacity-70',
          blueOpacity: 'opacity-75',
          purpleOpacity: 'opacity-95',
          scaleBoost: 1.1,
        };
      default:
        return {
          baseTint: 'bg-[#ffffff]',
          greenOpacity: 'opacity-80',
          redOpacity: 'opacity-75',
          yellowOpacity: 'opacity-85',
          blueOpacity: 'opacity-80',
          purpleOpacity: 'opacity-70',
          scaleBoost: 1,
        };
    }
  }, [state, audioVolume]);

  return (
    <div
      className={`absolute inset-0 overflow-hidden pointer-events-none z-0 transition-colors duration-1000 animate-color-changing ${stateModifiers.baseTint} ${
        isDynamic ? 'ambient-dynamic' : ''
      } ${className}`}
      style={{
        transform: `scale(${stateModifiers.scaleBoost})`,
        transition: 'transform 0.8s cubic-bezier(0.16, 1, 0.3, 1), background-color 1s ease',
      }}
    >
      {/* Underlying Continuous Multi-Color Conic Gradient Sweep featuring Green, Red, Yellow, Blue, Purple */}
      <div
        className="absolute -inset-[30%] opacity-45 filter blur-[90px] animate-ambient-mesh"
        style={{
          background:
            'conic-gradient(from 180deg at 50% 50%, #22c55e 0deg, #ef4444 72deg, #eab308 144deg, #3b82f6 216deg, #a855f7 288deg, #22c55e 360deg)',
        }}
      />

      {/* Dynamic Thinking Chromatic Wave with Green & Red highlights */}
      {state === 'thinking' && (
        <div
          className="absolute inset-0 opacity-60 filter blur-[70px] animate-chromatic-wave pointer-events-none"
          style={{
            background:
              'linear-gradient(135deg, #22c55e 0%, #ef4444 25%, #eab308 50%, #3b82f6 75%, #a855f7 100%)',
            backgroundSize: '250% 250%',
          }}
        />
      )}

      {/* 1. Vibrant Green Blob (Top Right) */}
      <div
        className={`absolute -top-16 -right-16 w-[420px] h-[420px] sm:w-[520px] sm:h-[520px] rounded-full filter blur-[90px] sm:blur-[110px] animate-ambient-lime transition-opacity duration-1000 ${stateModifiers.greenOpacity}`}
        style={{
          background: 'radial-gradient(circle, rgba(34, 197, 94, 0.95) 0%, rgba(22, 163, 74, 0.5) 55%, transparent 75%)',
        }}
      />

      {/* 2. Vibrant Red / Magenta Blob (Top Center / Left) */}
      <div
        className={`absolute -top-12 left-[15%] w-[380px] h-[380px] sm:w-[480px] sm:h-[480px] rounded-full filter blur-[85px] sm:blur-[105px] animate-ambient-pink transition-opacity duration-1000 ${stateModifiers.redOpacity}`}
        style={{
          background: 'radial-gradient(circle, rgba(239, 68, 68, 0.95) 0%, rgba(220, 38, 38, 0.5) 55%, transparent 75%)',
        }}
      />

      {/* 3. Sunlit Yellow Blob (Mid Left) */}
      <div
        className={`absolute top-[12%] -left-20 w-[400px] h-[400px] sm:w-[500px] sm:h-[500px] rounded-full filter blur-[90px] sm:blur-[115px] animate-ambient-yellow transition-opacity duration-1000 ${stateModifiers.yellowOpacity}`}
        style={{
          background: 'radial-gradient(circle, rgba(234, 179, 8, 0.95) 0%, rgba(202, 138, 4, 0.5) 55%, transparent 75%)',
        }}
      />

      {/* 4. Royal Blue Blob (Mid Center) */}
      <div
        className={`absolute top-[32%] left-[25%] w-[420px] h-[420px] sm:w-[520px] sm:h-[520px] rounded-full filter blur-[95px] sm:blur-[120px] animate-ambient-blue transition-opacity duration-1000 ${stateModifiers.blueOpacity}`}
        style={{
          background: 'radial-gradient(circle, rgba(59, 130, 246, 0.9) 0%, rgba(37, 99, 235, 0.45) 55%, transparent 75%)',
        }}
      />

      {/* 5. Rich Purple Blob (Bottom Right / Center) */}
      <div
        className={`absolute top-[45%] -right-16 w-[400px] h-[400px] sm:w-[500px] sm:h-[500px] rounded-full filter blur-[90px] sm:blur-[115px] animate-ambient-purple transition-opacity duration-1000 ${stateModifiers.purpleOpacity}`}
        style={{
          background: 'radial-gradient(circle, rgba(168, 85, 247, 0.9) 0%, rgba(147, 51, 234, 0.5) 55%, transparent 75%)',
        }}
      />

      {/* Premium 3D Transparent Water Bubbles Falling from Top to Bottom */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-1">
        {[
          { size: 18, left: '7%', duration: '8.5s', delay: '0s', wobble: '3s' },
          { size: 28, left: '18%', duration: '12s', delay: '2.5s', wobble: '4s' },
          { size: 12, left: '27%', duration: '6.8s', delay: '1s', wobble: '2.5s' },
          { size: 34, left: '38%', duration: '14s', delay: '4s', wobble: '5s' },
          { size: 16, left: '49%', duration: '9s', delay: '0.5s', wobble: '3.5s' },
          { size: 22, left: '58%', duration: '10.5s', delay: '3s', wobble: '4.2s' },
          { size: 14, left: '67%', duration: '7.5s', delay: '1.8s', wobble: '3s' },
          { size: 30, left: '78%', duration: '13s', delay: '5s', wobble: '4.8s' },
          { size: 20, left: '88%', duration: '9.8s', delay: '2.2s', wobble: '3.8s' },
          { size: 10, left: '94%', duration: '6.2s', delay: '0.8s', wobble: '2.2s' },
          { size: 24, left: '12%', duration: '11s', delay: '6s', wobble: '4s' },
          { size: 15, left: '44%', duration: '8.2s', delay: '3.5s', wobble: '3.2s' },
          { size: 26, left: '72%', duration: '11.5s', delay: '1.2s', wobble: '4.5s' },
        ].map((b, idx) => (
          <div
            key={idx}
            className="absolute rounded-full animate-fall-bubble pointer-events-none"
            style={{
              width: `${b.size}px`,
              height: `${b.size}px`,
              left: b.left,
              animationDuration: `${b.duration}, ${b.wobble}`,
              animationDelay: `${b.delay}, 0s`,
              animationIterationCount: 'infinite, infinite',
              animationTimingFunction: 'linear, ease-in-out',
              background:
                'radial-gradient(circle at 32% 32%, rgba(255, 255, 255, 0.95) 0%, rgba(255, 255, 255, 0.3) 38%, rgba(59, 130, 246, 0.18) 70%, rgba(255, 255, 255, 0.45) 100%)',
              border: '1px solid rgba(255, 255, 255, 0.75)',
              boxShadow:
                'inset 0 2px 5px rgba(255, 255, 255, 0.95), inset -2px -2px 6px rgba(0, 0, 0, 0.08), 0 6px 16px rgba(0, 0, 0, 0.06)',
            }}
          />
        ))}
      </div>

      {/* Soft Frosted Diffusion Veil to unify all colors smoothly */}
      <div className="absolute inset-0 bg-white/30 backdrop-blur-[6px] pointer-events-none" />
    </div>
  );
};
