import React, { useEffect, useRef } from 'react';

interface Star {
  x: number;
  y: number;
  size: number;
  alpha: number;
  pulseSpeed: number;
  rotation: number;
  rotationSpeed: number;
}

interface Particle {
  x: number;
  y: number;
  radius: number;
  color: string;
  speedY: number;
  speedX: number;
  alpha: number;
}

interface Orb {
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  sprite: HTMLCanvasElement;
}

function createRadialSprite(radius: number, stops: Array<[number, string]>): HTMLCanvasElement {
  const size = Math.ceil(radius * 2);
  const offscreen = document.createElement('canvas');
  offscreen.width = size;
  offscreen.height = size;
  const octx = offscreen.getContext('2d');
  if (octx) {
    const grad = octx.createRadialGradient(radius, radius, 0, radius, radius, radius);
    for (const [offset, color] of stops) {
      grad.addColorStop(offset, color);
    }
    octx.fillStyle = grad;
    octx.beginPath();
    octx.arc(radius, radius, radius, 0, Math.PI * 2);
    octx.fill();
  }
  return offscreen;
}

export const WaterBubbleCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    let animationFrameId: number | null = null;
    let isDisposed = false;

    const updateSize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    updateSize();
    window.addEventListener('resize', updateSize, { passive: true });

    const width = window.innerWidth;
    const height = window.innerHeight;

    // 1. Pre-baked Luminous Orb sprites (avoids per-frame gradient allocation on mobile CPU)
    const orbs: Orb[] = [
      {
        x: width * 0.2,
        y: height * 0.3,
        radius: 190,
        vx: 0.18,
        vy: 0.12,
        sprite: createRadialSprite(190, [
          [0, 'rgba(59, 130, 246, 0.22)'],
          [1, 'rgba(255, 255, 255, 0)'],
        ]),
      },
      {
        x: width * 0.8,
        y: height * 0.6,
        radius: 240,
        vx: -0.12,
        vy: 0.18,
        sprite: createRadialSprite(240, [
          [0, 'rgba(168, 85, 247, 0.20)'],
          [1, 'rgba(255, 255, 255, 0)'],
        ]),
      },
      {
        x: width * 0.5,
        y: height * 0.8,
        radius: 210,
        vx: 0.15,
        vy: -0.10,
        sprite: createRadialSprite(210, [
          [0, 'rgba(236, 72, 153, 0.18)'],
          [1, 'rgba(255, 255, 255, 0)'],
        ]),
      },
    ];

    // Pre-baked star glow halo sprite
    const starHaloRadius = 32;
    const starHaloSprite = createRadialSprite(starHaloRadius, [
      [0, 'rgba(236, 72, 153, 0.6)'],
      [0.5, 'rgba(147, 197, 253, 0.35)'],
      [1, 'rgba(255, 255, 255, 0)'],
    ]);

    // 2. Glowing Four-Point AI Stars
    const stars: Star[] = Array.from({ length: 14 }).map(() => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: Math.random() * 14 + 7,
      alpha: Math.random() * 0.6 + 0.4,
      pulseSpeed: Math.random() * 0.03 + 0.01,
      rotation: Math.random() * Math.PI,
      rotationSpeed: (Math.random() - 0.5) * 0.01,
    }));

    // 3. Floating Light Particles
    const particles: Particle[] = Array.from({ length: 28 }).map(() => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: Math.random() * 2.5 + 1,
      color: Math.random() > 0.5 ? 'rgba(255, 255, 255, 0.85)' : 'rgba(216, 180, 254, 0.8)',
      speedY: -Math.random() * 0.6 - 0.2,
      speedX: (Math.random() - 0.5) * 0.3,
      alpha: Math.random() * 0.6 + 0.3,
    }));

    let time = 0;
    let lastRenderTs = 0;
    const FRAME_INTERVAL_MS = 33;

    const drawFourPointStar = (cx: number, cy: number, r: number, rot: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.quadraticCurveTo(0, 0, r, 0);
      ctx.quadraticCurveTo(0, 0, 0, r);
      ctx.quadraticCurveTo(0, 0, -r, 0);
      ctx.quadraticCurveTo(0, 0, 0, -r);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const render = (now: number) => {
      if (isDisposed) return;

      if (!document.hidden && (lastRenderTs === 0 || now - lastRenderTs >= FRAME_INTERVAL_MS)) {
        lastRenderTs = now;
        time += 0.045;
        const curW = window.innerWidth;
        const curH = window.innerHeight;

        ctx.clearRect(0, 0, curW, curH);

        // Render Luminous Orbs using pre-baked sprites
        for (const orb of orbs) {
          orb.x += orb.vx + Math.sin(time * 0.5) * 0.4;
          orb.y += orb.vy + Math.cos(time * 0.4) * 0.4;

          if (orb.x < -orb.radius) orb.x = curW + orb.radius;
          if (orb.x > curW + orb.radius) orb.x = -orb.radius;
          if (orb.y < -orb.radius) orb.y = curH + orb.radius;
          if (orb.y > curH + orb.radius) orb.y = -orb.radius;

          ctx.drawImage(orb.sprite, orb.x - orb.radius, orb.y - orb.radius);
        }

        // Render Floating Light Particles
        for (const p of particles) {
          p.y += p.speedY;
          p.x += p.speedX + Math.sin(time + p.y * 0.01) * 0.2;

          if (p.y < -10) {
            p.y = curH + 10;
            p.x = Math.random() * curW;
          }

          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
        }

        // Render Glowing Four-Point AI Stars using pre-baked halo sprite
        for (let i = 0; i < stars.length; i++) {
          const s = stars[i];
          s.rotation += s.rotationSpeed;
          const currentAlpha = s.alpha + Math.sin(time * s.pulseSpeed * 10 + i) * 0.25;
          const haloR = s.size * 2;

          ctx.globalAlpha = Math.max(0.15, Math.min(1, currentAlpha));
          ctx.drawImage(starHaloSprite, s.x - haloR, s.y - haloR, haloR * 2, haloR * 2);

          ctx.fillStyle = '#ffffff';
          drawFourPointStar(s.x, s.y, s.size, s.rotation);
        }
        ctx.globalAlpha = 1;
      }

      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      isDisposed = true;
      window.removeEventListener('resize', updateSize);
      if (animationFrameId !== null) {
        cancelAnimationFrame(animationFrameId);
      }
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none z-0"
      style={{ display: 'block' }}
    />
  );
};
