import React, { useEffect, useState } from 'react';
import type { ResponseTiming } from '../types/index.js';

function formatSeconds(ms: number): string {
  const safeMs = Math.max(0, ms);
  return `${(safeMs / 1000).toFixed(2)}s`;
}

export const LiveResponseTimer: React.FC<{
  startTimeMs: number;
  firstTokenMs: number | null;
  mode: 'text' | 'image' | 'builder' | 'quiz';
  theme: 'dark' | 'light';
}> = React.memo(({ startTimeMs, firstTokenMs, mode, theme }) => {
  const [elapsedMs, setElapsedMs] = useState<number>(() =>
    Math.max(0, performance.now() - startTimeMs)
  );

  useEffect(() => {
    setElapsedMs(Math.max(0, performance.now() - startTimeMs));
    const timer = window.setInterval(() => {
      setElapsedMs(Math.max(0, performance.now() - startTimeMs));
    }, 80);
    return () => window.clearInterval(timer);
  }, [startTimeMs]);

  const mutedText = theme === 'dark' ? 'text-gray-400' : 'text-[#5f6368]';

  return (
    <div
      className={`flex items-center flex-wrap gap-x-2.5 gap-y-0.5 text-[11px] font-mono tabular-nums ${mutedText}`}
      aria-live="off"
    >
      {firstTokenMs !== null && mode === 'text' && (
        <span>⚡ First token: {formatSeconds(firstTokenMs)}</span>
      )}
      <span>
        ⏱ {mode === 'image' ? 'Generating' : mode === 'builder' ? 'Building' : mode === 'quiz' ? 'Preparing quiz' : 'Elapsed'}: {formatSeconds(elapsedMs)}
      </span>
    </div>
  );
});

LiveResponseTimer.displayName = 'LiveResponseTimer';

export const CompletedResponseTimeline: React.FC<{
  timing: ResponseTiming;
  theme: 'dark' | 'light';
}> = React.memo(({ timing, theme }) => {
  const mutedText =
    theme === 'dark' ? 'text-gray-400/90' : 'text-[#5f6368]';

  const isError = timing.status === 'error';
  const isCancelled = timing.status === 'cancelled';

  const totalLabel =
    isCancelled
      ? 'Stopped'
      : isError
      ? 'Failed after'
      : timing.kind === 'image'
      ? 'Image generated'
      : timing.kind === 'builder'
      ? 'Build completed'
      : timing.kind === 'quiz'
      ? 'Quiz ready'
      : 'Total response';

  return (
    <div
      className={`flex items-center flex-wrap gap-x-3 gap-y-0.5 text-[11px] font-mono tabular-nums pt-0.5 select-none ${mutedText}`}
    >
      {typeof timing.firstTokenMs === 'number' && timing.kind === 'text' && (
        <span>⚡ First token: {formatSeconds(timing.firstTokenMs)}</span>
      )}
      <span>
        ⏱ {totalLabel}: {formatSeconds(timing.totalMs)}
      </span>
    </div>
  );
});

CompletedResponseTimeline.displayName = 'CompletedResponseTimeline';
