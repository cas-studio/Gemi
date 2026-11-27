import React, { useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  AlertCircle,
  Circle,
  ChevronDown,
  ChevronUp,
  Terminal,
  Hammer,
  Gamepad2,
} from 'lucide-react';
import type {
  BuilderLogEntry,
  BuilderProjectType,
  BuilderStageId,
  BuilderStageProgress,
} from '../types/index.js';

export const INITIAL_BUILDER_STAGES: BuilderStageProgress[] = [
  { id: 'understanding', label: 'Understanding requirements', status: 'pending' },
  { id: 'planning', label: 'Planning project', status: 'pending' },
  { id: 'generating', label: 'Generating code', status: 'pending' },
  { id: 'creating_files', label: 'Creating project files', status: 'pending' },
  { id: 'installing_deps', label: 'Installing dependencies', status: 'pending' },
  { id: 'running', label: 'Running application', status: 'pending' },
  { id: 'testing', label: 'Testing and fixing errors', status: 'pending' },
  { id: 'preparing_preview', label: 'Preparing live preview', status: 'pending' },
];

export function updateStageProgress(
  stages: BuilderStageProgress[],
  stageId: BuilderStageId,
  status: BuilderStageProgress['status'],
  detail?: string
): BuilderStageProgress[] {
  return stages.map((s) =>
    s.id === stageId ? { ...s, status, detail: detail ?? s.detail } : s
  );
}

interface BuilderLiveProgressProps {
  stages: BuilderStageProgress[];
  logs: BuilderLogEntry[];
  projectType: BuilderProjectType;
  isEditing?: boolean;
  theme: 'dark' | 'light';
}

export const BuilderLiveProgress: React.FC<BuilderLiveProgressProps> = ({
  stages,
  logs,
  projectType,
  isEditing = false,
  theme,
}) => {
  const [logsExpanded, setLogsExpanded] = useState(false);
  const isDark = theme === 'dark';

  const activeStage = stages.find((s) => s.status === 'active');

  return (
    <div
      className={`w-full max-w-xl rounded-2xl border overflow-hidden transition-all ${
        isDark
          ? 'bg-[#1a1c20] border-[#2e3138] text-zinc-100'
          : 'bg-white border-slate-200 text-slate-900 shadow-sm'
      }`}
    >
      {/* Header */}
      <div
        className={`flex items-center justify-between px-3.5 py-2.5 border-b ${
          isDark ? 'bg-[#14161a] border-[#282b31]' : 'bg-slate-50 border-slate-200'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-lg bg-[#E95C5A]/15 text-[#E95C5A] flex items-center justify-center shrink-0">
            {projectType === 'game' ? (
              <Gamepad2 className="w-3.5 h-3.5" />
            ) : (
              <Hammer className="w-3.5 h-3.5" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold truncate">
              {isEditing
                ? `Updating ${projectType === 'game' ? 'Game' : 'App'} in Isolated Sandbox`
                : `Building ${projectType === 'game' ? 'Playable Game' : 'Web App'}`}
            </div>
            {activeStage && (
              <div className={`text-[11px] truncate ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                {activeStage.detail || activeStage.label}
              </div>
            )}
          </div>
        </div>
        <Loader2 className="w-4 h-4 text-[#E95C5A] animate-spin shrink-0" />
      </div>

      {/* Real 8-Stage Build Checklist */}
      <div className="px-3.5 py-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {stages.map((stage, idx) => (
          <div
            key={stage.id}
            className={`flex items-start gap-2 px-2 py-1.5 rounded-lg text-[11px] transition-colors ${
              stage.status === 'active'
                ? isDark
                  ? 'bg-white/[0.06] text-white'
                  : 'bg-slate-100 text-slate-900'
                : stage.status === 'error'
                ? isDark
                  ? 'bg-red-500/10 text-red-300'
                  : 'bg-red-50 text-red-700'
                : stage.status === 'completed'
                ? isDark
                  ? 'text-zinc-300'
                  : 'text-slate-700'
                : isDark
                ? 'text-zinc-500'
                : 'text-slate-400'
            }`}
          >
            <span className="mt-0.5 shrink-0">
              {stage.status === 'completed' && (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              )}
              {stage.status === 'active' && (
                <Loader2 className="w-3.5 h-3.5 text-[#E95C5A] animate-spin" />
              )}
              {stage.status === 'error' && (
                <AlertCircle className="w-3.5 h-3.5 text-red-500" />
              )}
              {stage.status === 'pending' && (
                <Circle className="w-3.5 h-3.5 opacity-40" />
              )}
            </span>
            <div className="min-w-0 leading-tight">
              <div className="font-medium truncate">
                {idx + 1}. {stage.label}
              </div>
              {stage.detail && stage.status !== 'pending' && (
                <div className="text-[10px] opacity-75 truncate mt-0.5">{stage.detail}</div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Collapsible Live Build Output */}
      {logs.length > 0 && (
        <div
          className={`border-t ${isDark ? 'border-[#282b31]' : 'border-slate-200'}`}
        >
          <button
            type="button"
            onClick={() => setLogsExpanded((prev) => !prev)}
            className={`w-full flex items-center justify-between px-3.5 py-2 text-[11px] font-medium transition-colors ${
              isDark
                ? 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.03]'
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
            }`}
          >
            <span className="flex items-center gap-1.5">
              <Terminal className="w-3 h-3" />
              <span>Live build logs ({logs.length})</span>
            </span>
            {logsExpanded ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {logsExpanded && (
            <div
              className={`max-h-36 overflow-y-auto px-3.5 pb-2.5 font-mono text-[10px] space-y-1 ${
                isDark ? 'bg-[#101216] text-zinc-300' : 'bg-slate-900 text-slate-200'
              }`}
            >
              {logs.slice(-24).map((entry) => (
                <div
                  key={entry.id}
                  className={
                    entry.level === 'error'
                      ? 'text-red-400'
                      : entry.level === 'warn'
                      ? 'text-amber-300'
                      : entry.level === 'success'
                      ? 'text-emerald-400'
                      : 'text-zinc-300'
                  }
                >
                  [{entry.stage}] {entry.message}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
