import React, { useEffect, useRef } from 'react';

export type CasproAIState =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'creating_image'
  | 'generating_video'
  | 'error';

interface CasproCore3DProps {
  state?: CasproAIState;
  size?: number;
  className?: string;
  audioVolume?: number; // 0.0 to 1.0 from microphone or synthesis
  showLabel?: boolean;
  onRetry?: () => void;
  onSwitchModel?: () => void;
  onBack?: () => void;
}

export const CasproCore3D: React.FC<CasproCore3DProps> = ({
  state = 'idle',
  size = 220,
  className = '',
  audioVolume = 0,
  showLabel = true,
  onRetry,
  onSwitchModel,
  onBack,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let t = 0;

    // Mobile-optimized and lightweight particle count to keep AI generation smooth
    const isMobile = window.innerWidth < 640;
    const isHeavyState = state === 'thinking' || state === 'creating_image' || state === 'generating_video';
    const particleCount = isHeavyState ? (isMobile ? 24 : 36) : (isMobile ? 36 : 50);

    const particles: {
      x: number;
      y: number;
      z: number;
      origRad: number;
      speed: number;
      radius: number;
      phi: number;
      theta: number;
    }[] = [];

    for (let i = 0; i < particleCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 2 - 1);
      const rad = 50 + Math.random() * 38;
      particles.push({
        x: rad * Math.sin(phi) * Math.cos(theta),
        y: rad * Math.sin(phi) * Math.sin(theta),
        z: rad * Math.cos(phi),
        origRad: rad,
        speed: 0.008 + Math.random() * 0.015,
        radius: 1.2 + Math.random() * 1.8,
        phi,
        theta,
      });
    }

    const render = () => {
      t += 0.024;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();

      const baseSize = 330;
      const scaleFactor = canvas.width / baseSize;
      ctx.scale(scaleFactor, scaleFactor);

      const cx = baseSize / 2;
      const cy = baseSize / 2;

      let primaryColor = 'rgba(6, 182, 212, '; // Cyan
      let secondaryColor = 'rgba(99, 102, 241, '; // Indigo
      let speedFactor = 1;
      let pulse = 1;

      if (state === 'listening') {
        const volBump = audioVolume > 0 ? audioVolume * 0.4 : Math.sin(t * 3.5) * 0.12;
        pulse = 1 + volBump;
        primaryColor = 'rgba(56, 189, 248, '; // Bright Sky Blue
        secondaryColor = 'rgba(6, 182, 212, ';
        speedFactor = 1.4;
      } else if (state === 'thinking') {
        pulse = 1 + Math.sin(t * 5) * 0.08;
        primaryColor = 'rgba(168, 85, 247, '; // Purple/Violet
        secondaryColor = 'rgba(236, 72, 153, ';
        speedFactor = 2.2;
      } else if (state === 'speaking') {
        const volBump = audioVolume > 0 ? audioVolume * 0.5 : Math.abs(Math.sin(t * 4)) * 0.22;
        pulse = 1 + volBump;
        primaryColor = 'rgba(16, 185, 129, '; // Emerald
        secondaryColor = 'rgba(6, 182, 212, ';
        speedFactor = 1.8;
      } else if (state === 'creating_image') {
        pulse = 1 + Math.sin(t * 3) * 0.1;
        primaryColor = 'rgba(244, 63, 94, '; // Rose / Pink
        secondaryColor = 'rgba(168, 85, 247, ';
        speedFactor = 1.6;
      } else if (state === 'generating_video') {
        pulse = 1 + Math.sin(t * 4) * 0.12;
        primaryColor = 'rgba(245, 158, 11, '; // Amber
        secondaryColor = 'rgba(244, 63, 94, ';
        speedFactor = 1.9;
      } else if (state === 'error') {
        pulse = 1 + Math.sin(t * 2) * 0.05;
        primaryColor = 'rgba(239, 68, 68, '; // Red
        secondaryColor = 'rgba(245, 158, 11, ';
        speedFactor = 0.8;
      } else {
        // Idle
        pulse = 1 + Math.sin(t * 2) * 0.04; // subtle breathing
        speedFactor = 0.8;
      }

      // Outer Ambient Glow
      const glowGrad = ctx.createRadialGradient(cx, cy, 20, cx, cy, 95 * pulse);
      glowGrad.addColorStop(0, primaryColor + '0.35)');
      glowGrad.addColorStop(0.6, secondaryColor + '0.12)');
      glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, 105 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // State specific rings
      if (state === 'listening' || state === 'speaking') {
        // Expanding sound-wave rings
        for (let r = 1; r <= 3; r++) {
          const ringRad = (55 + r * 16 + Math.sin(t * 3 + r) * 7) * pulse;
          ctx.beginPath();
          ctx.arc(cx, cy, ringRad, 0, Math.PI * 2);
          ctx.strokeStyle = primaryColor + `${0.4 / r})`;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      } else if (state === 'thinking') {
        // 3D Neural Rings rotating
        for (let r = 0; r < 3; r++) {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(t * speedFactor * (r % 2 === 0 ? 0.8 : -0.8) + r);
          ctx.scale(1, 0.45);
          ctx.beginPath();
          ctx.arc(0, 0, (52 + r * 10) * pulse, 0, Math.PI * 2);
          ctx.strokeStyle = primaryColor + '0.45)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.restore();
        }
      } else if (state === 'creating_image') {
        // Particles forming image frame
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(t * 0.5);
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.4)';
        ctx.lineWidth = 1.5;
        const rectSize = 75 * pulse;
        ctx.strokeRect(-rectSize / 2, -rectSize / 2, rectSize, rectSize);
        ctx.restore();
      } else if (state === 'generating_video') {
        // Cinematic timeline ring
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(t * 0.7);
        ctx.beginPath();
        ctx.arc(0, 0, 68 * pulse, 0, Math.PI * 1.5);
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.6)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }

      // 3D Particles rotation & convergence
      const cosA = Math.cos(t * speedFactor * 0.35);
      const sinA = Math.sin(t * speedFactor * 0.35);
      const cosB = Math.cos(t * speedFactor * 0.2);
      const sinB = Math.sin(t * speedFactor * 0.2);

      particles.forEach((p) => {
        // If listening, pull particles toward orb
        let rMult = pulse;
        if (state === 'listening') {
          rMult = Math.max(0.7, pulse - 0.15);
        }

        const x0 = p.x * rMult;
        const y0 = p.y * rMult;
        const z0 = p.z * rMult;

        const x1 = x0 * cosA - z0 * sinA;
        const z1 = z0 * cosA + x0 * sinA;
        const y1 = y0 * cosB - z1 * sinB;
        const z2 = z1 * cosB + y0 * sinB;

        const scale = 180 / (180 + z2);
        const px = cx + x1 * scale;
        const py = cy + y1 * scale;
        const alpha = Math.max(0.15, (z2 + 80) / 160);

        ctx.beginPath();
        ctx.arc(px, py, p.radius * scale, 0, Math.PI * 2);
        ctx.fillStyle = primaryColor + `${alpha * 0.75})`;
        ctx.fill();
      });

      // Core Luminous Neural Sphere
      const coreGrad = ctx.createRadialGradient(cx - 12, cy - 12, 3, cx, cy, 48 * pulse);
      coreGrad.addColorStop(0, '#ffffff');
      coreGrad.addColorStop(0.3, primaryColor + '0.9)');
      coreGrad.addColorStop(0.7, secondaryColor + '0.7)');
      coreGrad.addColorStop(1, 'rgba(8, 12, 24, 0.15)');

      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, 46 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Energy reflection rim
      ctx.beginPath();
      ctx.arc(cx, cy, 44 * pulse, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [state, audioVolume]);

  const renderStateText = () => {
    switch (state) {
      case 'listening':
        return (
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 font-bold text-xs shadow-md shadow-cyan-500/20">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
            <span>Listening…</span>
          </div>
        );
      case 'thinking':
        return (
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/20 border border-purple-400/40 text-purple-300 font-bold text-xs shadow-md shadow-purple-500/20">
            <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
            <span>Thinking…</span>
          </div>
        );
      case 'speaking':
        return (
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-bold text-xs shadow-md shadow-emerald-500/20">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Speaking…</span>
          </div>
        );
      case 'creating_image':
        return (
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-300 font-bold text-xs shadow-md shadow-rose-500/20">
            <span className="w-2 h-2 rounded-full bg-rose-400 animate-spin" />
            <span>Creating your image…</span>
          </div>
        );
      case 'generating_video':
        return (
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 font-bold text-xs shadow-md shadow-amber-500/20">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-spin" />
            <span>Creating your video…</span>
          </div>
        );
      case 'error':
        return (
          <div className="space-y-2 text-center max-w-xs animate-in fade-in">
            <div className="px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 font-bold text-xs inline-block">
              CASPRO is taking longer than usual.
            </div>
            <p className="text-[11px] text-slate-400">
              The AI service is experiencing high demand.
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              {onRetry && (
                <button
                  onClick={onRetry}
                  className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-bold text-xs transition-colors shadow-md shadow-cyan-500/20"
                >
                  Retry
                </button>
              )}
              {onSwitchModel && (
                <button
                  onClick={onSwitchModel}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 text-xs transition-colors"
                >
                  Switch Model
                </button>
              )}
              {onBack && (
                <button
                  onClick={onBack}
                  className="px-2.5 py-1.5 rounded-lg text-slate-400 hover:text-white text-xs"
                >
                  Back
                </button>
              )}
            </div>
          </div>
        );
      default:
        return (
          <span className="text-xs font-bold tracking-wider text-slate-300 uppercase">
            CASPRO
          </span>
        );
    }
  };

  return (
    <div className={`relative flex flex-col items-center justify-center ${className}`}>
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        className="drop-shadow-[0_0_25px_rgba(6,182,212,0.25)] transition-all duration-300"
      />
      {showLabel && <div className="mt-2">{renderStateText()}</div>}
    </div>
  );
};
