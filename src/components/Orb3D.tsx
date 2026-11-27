import React, { useEffect, useRef } from 'react';

interface Orb3DProps {
  state?: 'idle' | 'listening' | 'thinking' | 'speaking';
  size?: number;
  className?: string;
}

export const Orb3D: React.FC<Orb3DProps> = ({
  state = 'idle',
  size = 280,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let t = 0;

    // Particle nodes
    const particleCount = 70;
    const particles: { x: number; y: number; z: number; speed: number; radius: number }[] = [];
    for (let i = 0; i < particleCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 2 - 1);
      const rad = 60 + Math.random() * 45;
      particles.push({
        x: rad * Math.sin(phi) * Math.cos(theta),
        y: rad * Math.sin(phi) * Math.sin(theta),
        z: rad * Math.cos(phi),
        speed: 0.008 + Math.random() * 0.015,
        radius: 1.2 + Math.random() * 2,
      });
    }

    const render = () => {
      t += 0.025;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const cx = canvas.width / 2;
      const cy = canvas.height / 2;

      // Pulse dynamic based on state
      let pulseMultiplier = 1;
      let primaryColor = 'rgba(6, 182, 212, '; // Cyan (idle/listening)
      let secondaryColor = 'rgba(168, 85, 247, '; // Purple
      let speedFactor = 1;

      if (state === 'listening') {
        pulseMultiplier = 1 + Math.sin(t * 3.5) * 0.12;
        primaryColor = 'rgba(56, 189, 248, '; // Bright Sky Blue
        secondaryColor = 'rgba(99, 102, 241, ';
        speedFactor = 1.6;
      } else if (state === 'thinking') {
        pulseMultiplier = 1 + Math.sin(t * 5) * 0.08;
        primaryColor = 'rgba(168, 85, 247, '; // Purple/Violet
        secondaryColor = 'rgba(236, 72, 153, '; // Pink
        speedFactor = 2.4;
      } else if (state === 'speaking') {
        pulseMultiplier = 1 + Math.abs(Math.sin(t * 4)) * 0.22;
        primaryColor = 'rgba(16, 185, 129, '; // Emerald
        secondaryColor = 'rgba(6, 182, 212, '; // Cyan
        speedFactor = 2.0;
      }

      // Outer ambient glow ring
      const outerGlow = ctx.createRadialGradient(cx, cy, 30, cx, cy, 130 * pulseMultiplier);
      outerGlow.addColorStop(0, primaryColor + '0.45)');
      outerGlow.addColorStop(0.5, secondaryColor + '0.15)');
      outerGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.fillStyle = outerGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, 140 * pulseMultiplier, 0, Math.PI * 2);
      ctx.fill();

      // Soundwave rings for listening/speaking
      if (state === 'listening' || state === 'speaking') {
        for (let r = 1; r <= 3; r++) {
          const ringRad = (85 + r * 22 + Math.sin(t * 3 + r) * 10) * pulseMultiplier;
          ctx.beginPath();
          ctx.arc(cx, cy, ringRad, 0, Math.PI * 2);
          ctx.strokeStyle = primaryColor + `${0.35 / r})`;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      // Rotating 3D neural particles
      const cosA = Math.cos(t * speedFactor * 0.4);
      const sinA = Math.sin(t * speedFactor * 0.4);
      const cosB = Math.cos(t * speedFactor * 0.25);
      const sinB = Math.sin(t * speedFactor * 0.25);

      particles.forEach((p) => {
        // 3D rotation
        let x1 = p.x * cosA - p.z * sinA;
        let z1 = p.z * cosA + p.x * sinA;
        let y1 = p.y * cosB - z1 * sinB;
        let z2 = z1 * cosB + p.y * sinB;

        const scale = 220 / (220 + z2);
        const px = cx + x1 * scale * pulseMultiplier;
        const py = cy + y1 * scale * pulseMultiplier;
        const alpha = Math.max(0.1, (z2 + 100) / 200);

        ctx.beginPath();
        ctx.arc(px, py, p.radius * scale, 0, Math.PI * 2);
        ctx.fillStyle = primaryColor + `${alpha * 0.8})`;
        ctx.fill();
      });

      // Core luminous sphere
      const coreGrad = ctx.createRadialGradient(
        cx - 20,
        cy - 20,
        5,
        cx,
        cy,
        65 * pulseMultiplier
      );
      coreGrad.addColorStop(0, '#ffffff');
      coreGrad.addColorStop(0.3, primaryColor + '0.9)');
      coreGrad.addColorStop(0.7, secondaryColor + '0.7)');
      coreGrad.addColorStop(1, 'rgba(10, 15, 30, 0.1)');

      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, 65 * pulseMultiplier, 0, Math.PI * 2);
      ctx.fill();

      // Inner energetic refraction ring
      ctx.beginPath();
      ctx.arc(cx, cy, 62 * pulseMultiplier, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [state]);

  return (
    <div className={`relative flex items-center justify-center ${className}`}>
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        className="max-w-full drop-shadow-[0_0_35px_rgba(6,182,212,0.3)] transition-all duration-500"
      />
    </div>
  );
};
