import React, { useEffect, useRef } from 'react';
import type { CasproAIState } from './CasproCore3D.js';

export type KiroAIState = CasproAIState;

interface KiroCore3DProps {
  state?: KiroAIState;
  size?: number;
  className?: string;
  showLabel?: boolean;
  audioVolume?: number; // 0 to 1
}

interface Particle3D {
  x: number;
  y: number;
  z: number;
  size: number;
  speed: number;
  opacity: number;
  angle: number;
  radius: number;
}

/**
 * KiroCore3D:
 * Faithfully re-creates the 3D celestial gyroscope visual from the uploaded reference:
 * - 4-pointed prismatic diamond star core (✦)
 * - Intersecting gyroscopic glass rings with cyan/purple/pink chromatic refraction
 * - Orbiting light comets with trailing energy beads
 * - Audio-reactive concentric acoustic shockwaves
 * - Lightweight 60fps canvas, hardware-accelerated, zero memory leaks
 */
export const KiroCore3D: React.FC<KiroCore3DProps> = ({
  state = 'idle',
  size = 240,
  className = '',
  showLabel = false,
  audioVolume = 0,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let time = 0;
    let isVisible = true;

    // Visibility change handler to save battery & CPU when backgrounded
    const handleVisibility = () => {
      isVisible = !document.hidden;
    };
    document.addEventListener('visibilitychange', handleVisibility);

    // Generate floating ambient particles
    const particleCount = size > 180 ? 24 : 14;
    const particles: Particle3D[] = [];
    for (let i = 0; i < particleCount; i++) {
      const radius = 30 + Math.random() * (size * 0.42);
      const angle = Math.random() * Math.PI * 2;
      particles.push({
        x: Math.cos(angle) * radius,
        y: (Math.random() - 0.5) * 50,
        z: Math.sin(angle) * radius,
        size: 1 + Math.random() * 2.2,
        speed: 0.005 + Math.random() * 0.015,
        opacity: 0.3 + Math.random() * 0.6,
        angle,
        radius,
      });
    }

    // Concentric acoustic rings pool
    const acousticRings: { radius: number; maxRadius: number; opacity: number }[] = [];

    const render = () => {
      if (!isVisible) {
        animFrameRef.current = requestAnimationFrame(render);
        return;
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;

      // Dynamic speed factor according to state
      let speedFactor = 1.0;
      let pulse = 1.0;
      let ring1Tilt = 0.45;
      let ring2Tilt = -0.55;

      switch (state) {
        case 'listening':
          speedFactor = 1.6;
          pulse = 1 + Math.sin(time * 4) * 0.06 + audioVolume * 0.15;
          break;
        case 'thinking':
          speedFactor = 2.4;
          pulse = 1 + Math.sin(time * 6) * 0.08;
          ring1Tilt = 0.45 + Math.sin(time * 2) * 0.15;
          ring2Tilt = -0.55 + Math.cos(time * 2) * 0.15;
          break;
        case 'speaking':
          speedFactor = 1.8;
          pulse = 1 + Math.sin(time * 5) * 0.07 + audioVolume * 0.2;
          if (time % 12 < 1) {
            acousticRings.push({ radius: 25, maxRadius: size * 0.52, opacity: 0.8 });
          }
          break;
        case 'creating_image':
        case 'generating_video':
          speedFactor = 2.0;
          pulse = 1 + Math.sin(time * 4.5) * 0.09;
          break;
        default:
          speedFactor = 0.9;
          pulse = 1 + Math.sin(time * 1.5) * 0.03;
      }

      time += 0.016 * speedFactor;

      // 1. Concentric Acoustic Waves (during speaking / audio reactive)
      for (let i = acousticRings.length - 1; i >= 0; i--) {
        const ring = acousticRings[i];
        ring.radius += 2.2;
        ring.opacity *= 0.96;
        if (ring.radius > ring.maxRadius || ring.opacity < 0.02) {
          acousticRings.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.beginPath();
        ctx.ellipse(cx, cy, ring.radius, ring.radius * 0.6, time * 0.2, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(147, 197, 253, ${ring.opacity * 0.5})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }

      // 2. Ambient Floating Diamond Dust Particles
      particles.forEach((p) => {
        p.angle += p.speed;
        const px = Math.cos(p.angle) * p.radius;
        const pz = Math.sin(p.angle) * p.radius;
        const py = p.y + Math.sin(time + p.angle) * 8;

        // 3D projection
        const fov = 200;
        const scale = fov / (fov + pz);
        const screenX = cx + px * scale;
        const screenY = cy + py * scale;

        ctx.fillStyle = `rgba(224, 231, 255, ${p.opacity * scale})`;
        ctx.beginPath();
        ctx.arc(screenX, screenY, p.size * scale, 0, Math.PI * 2);
        ctx.fill();
      });

      // 3. Central Ambient Multi-Chromat Glow
      const glowRad = (size * 0.38) * pulse;
      const glowGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, glowRad);
      if (state === 'thinking') {
        glowGrad.addColorStop(0, 'rgba(168, 85, 247, 0.45)');
        glowGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.2)');
        glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else if (state === 'speaking') {
        glowGrad.addColorStop(0, 'rgba(244, 114, 182, 0.45)');
        glowGrad.addColorStop(0.5, 'rgba(192, 132, 252, 0.2)');
        glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else if (state === 'listening') {
        glowGrad.addColorStop(0, 'rgba(56, 189, 248, 0.5)');
        glowGrad.addColorStop(0.5, 'rgba(163, 230, 53, 0.2)');
        glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else {
        glowGrad.addColorStop(0, 'rgba(147, 197, 253, 0.35)');
        glowGrad.addColorStop(0.5, 'rgba(216, 180, 254, 0.15)');
        glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, glowRad, 0, Math.PI * 2);
      ctx.fill();

      // 4. Primary Gyroscopic Glass Ring (Horizontal / Tilted)
      const ringRadius = (size * 0.32) * pulse;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ring1Tilt + Math.sin(time * 0.5) * 0.08);

      // Glass Ring Outer Body
      ctx.beginPath();
      ctx.ellipse(0, 0, ringRadius, ringRadius * 0.35, 0, 0, Math.PI * 2);
      const ringGrad = ctx.createLinearGradient(-ringRadius, 0, ringRadius, 0);
      ringGrad.addColorStop(0, 'rgba(56, 189, 248, 0.7)'); // Cyan
      ringGrad.addColorStop(0.5, 'rgba(192, 132, 252, 0.85)'); // Purple
      ringGrad.addColorStop(1, 'rgba(244, 114, 182, 0.7)'); // Pink
      ctx.strokeStyle = ringGrad;
      ctx.lineWidth = size > 180 ? 4.5 : 3.5;
      ctx.stroke();

      // Inner Light Edge
      ctx.beginPath();
      ctx.ellipse(0, 0, ringRadius - 1.5, (ringRadius - 1.5) * 0.35, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Orbiting Comet 1 along Ring 1
      const comet1Angle = time * 2;
      const c1X = Math.cos(comet1Angle) * ringRadius;
      const c1Y = Math.sin(comet1Angle) * (ringRadius * 0.35);

      // Comet 1 Glow & Trail
      for (let t = 0; t < 5; t++) {
        const trailAngle = comet1Angle - t * 0.12;
        const tx = Math.cos(trailAngle) * ringRadius;
        const ty = Math.sin(trailAngle) * (ringRadius * 0.35);
        ctx.fillStyle = `rgba(125, 211, 252, ${0.7 - t * 0.12})`;
        ctx.beginPath();
        ctx.arc(tx, ty, Math.max(1, 3.5 - t * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }

      // Comet Head
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(c1X, c1Y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.restore();

      // 5. Secondary Intersecting Gyroscopic Ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ring2Tilt - Math.cos(time * 0.4) * 0.08);

      ctx.beginPath();
      ctx.ellipse(0, 0, ringRadius * 0.95, (ringRadius * 0.95) * 0.38, 0, 0, Math.PI * 2);
      const ring2Grad = ctx.createLinearGradient(-ringRadius, 0, ringRadius, 0);
      ring2Grad.addColorStop(0, 'rgba(216, 180, 254, 0.7)');
      ring2Grad.addColorStop(0.5, 'rgba(56, 189, 248, 0.75)');
      ring2Grad.addColorStop(1, 'rgba(167, 243, 208, 0.7)');
      ctx.strokeStyle = ring2Grad;
      ctx.lineWidth = size > 180 ? 4 : 3;
      ctx.stroke();

      // Comet 2 along Ring 2
      const comet2Angle = -time * 2.3 + Math.PI;
      const c2X = Math.cos(comet2Angle) * (ringRadius * 0.95);
      const c2Y = Math.sin(comet2Angle) * (ringRadius * 0.95 * 0.38);

      for (let t = 0; t < 4; t++) {
        const trailAngle = comet2Angle + t * 0.12;
        const tx = Math.cos(trailAngle) * (ringRadius * 0.95);
        const ty = Math.sin(trailAngle) * (ringRadius * 0.95 * 0.38);
        ctx.fillStyle = `rgba(244, 114, 182, ${0.6 - t * 0.12})`;
        ctx.beginPath();
        ctx.arc(tx, ty, Math.max(1, 3 - t * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#f472b6';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(c2X, c2Y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.restore();

      // 6. Central 4-Pointed Prismatic Diamond Star (✦)
      const starSpan = (size * 0.22) * pulse;
      const starThickness = starSpan * 0.24;

      ctx.save();
      ctx.translate(cx, cy);
      // Gentle 3D precession rotation
      ctx.rotate(time * 0.35);

      // Star Path: 4 outer tips, 4 inner acute valleys
      ctx.beginPath();
      ctx.moveTo(0, -starSpan); // Top tip
      ctx.quadraticCurveTo(0, -starThickness, starThickness, -starThickness);
      ctx.lineTo(starSpan, 0); // Right tip
      ctx.quadraticCurveTo(starThickness, 0, starThickness, starThickness);
      ctx.lineTo(0, starSpan); // Bottom tip
      ctx.quadraticCurveTo(0, starThickness, -starThickness, starThickness);
      ctx.lineTo(-starSpan, 0); // Left tip
      ctx.quadraticCurveTo(-starThickness, 0, -starThickness, -starThickness);
      ctx.closePath();

      // Iridescent Metallic Gradient
      const starGrad = ctx.createLinearGradient(-starSpan, -starSpan, starSpan, starSpan);
      starGrad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      starGrad.addColorStop(0.25, 'rgba(199, 210, 254, 0.9)');
      starGrad.addColorStop(0.5, 'rgba(165, 243, 252, 0.95)');
      starGrad.addColorStop(0.75, 'rgba(245, 208, 254, 0.9)');
      starGrad.addColorStop(1, 'rgba(255, 255, 255, 0.98)');

      ctx.fillStyle = starGrad;
      ctx.shadowColor = '#7dd3fc';
      ctx.shadowBlur = 15;
      ctx.fill();
      ctx.shadowBlur = 0;

      // Facet highlights for 3D prismatic gemstone appearance
      ctx.beginPath();
      ctx.moveTo(0, -starSpan);
      ctx.lineTo(0, starSpan);
      ctx.moveTo(-starSpan, 0);
      ctx.lineTo(starSpan, 0);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Center bright glint
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      animFrameRef.current = requestAnimationFrame(render);
    };

    animFrameRef.current = requestAnimationFrame(render);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [state, size, audioVolume]);

  const renderStateText = () => {
    switch (state) {
      case 'listening':
        return <span className="text-xs font-bold text-sky-600 tracking-wide uppercase">Listening</span>;
      case 'thinking':
        return <span className="text-xs font-bold text-purple-600 tracking-wide uppercase">Thinking</span>;
      case 'speaking':
        return <span className="text-xs font-bold text-pink-600 tracking-wide uppercase">Speaking</span>;
      case 'creating_image':
      case 'generating_video':
        return <span className="text-xs font-bold text-amber-600 tracking-wide uppercase">Creating</span>;
      default:
        return <span className="text-xs font-semibold text-slate-500 tracking-wide uppercase">KiroAI Ready</span>;
    }
  };

  return (
    <div className={`relative flex flex-col items-center justify-center select-none ${className}`}>
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        className="transition-all duration-300 drop-shadow-md"
      />
      {showLabel && <div className="mt-2 text-center">{renderStateText()}</div>}
    </div>
  );
};
