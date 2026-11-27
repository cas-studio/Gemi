import React, { useState, useEffect } from 'react';
import {
  Monitor,
  Smartphone,
  Maximize2,
  Minimize2,
  RefreshCw,
  Copy,
  Check,
  Code2,
  Download,
  ExternalLink,
  Globe,
  Lock,
  AlertTriangle,
  Gamepad2,
  AppWindow,
  X,
} from 'lucide-react';
import type { BuilderProjectSummary } from '../types/index.js';
import { api } from '../services/api.js';
import { hapticTap, hapticSuccess, hapticError } from '../utils/haptics.js';

interface BuilderPreviewCardProps {
  project: BuilderProjectSummary;
  theme: 'dark' | 'light';
  onOpenWorkspace: (projectId: string) => void;
  onProjectUpdated?: (updated: BuilderProjectSummary) => void;
  onToast?: (msg: string) => void;
}

export const BuilderPreviewCard: React.FC<BuilderPreviewCardProps> = ({
  project,
  theme,
  onOpenWorkspace,
  onProjectUpdated,
  onToast,
}) => {
  const isDark = theme === 'dark';
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);
  const [togglingPrivacy, setTogglingPrivacy] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);

  const isReady = project.status === 'ready' && Boolean(project.previewUrl);

  // Build real shareable URL based on current hosted origin + project privacy settings
  const previewPathWithSlash = project.previewUrl
    ? project.previewUrl.endsWith('/')
      ? project.previewUrl
      : `${project.previewUrl}/`
    : null;

  const queryParams = new URLSearchParams();
  queryParams.set('v', String(project.version));
  if (reloadNonce > 0) queryParams.set('r', String(reloadNonce));
  if (project.privacy === 'private' && project.previewToken) {
    queryParams.set('token', project.previewToken);
  }

  const iframeSrc = previewPathWithSlash
    ? `${previewPathWithSlash}?${queryParams.toString()}`
    : null;

  const shareableFullUrl =
    previewPathWithSlash && typeof window !== 'undefined'
      ? `${window.location.origin}${previewPathWithSlash}${
          project.privacy === 'private' && project.previewToken
            ? `?token=${project.previewToken}`
            : ''
        }`
      : null;

  // Listen for runtime error reports emitted from the sandboxed preview iframe
  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      if (ev.data && ev.data.type === 'gemi-preview-runtime-error') {
        const msg = String(ev.data.message || 'Runtime error detected');
        setRuntimeError(msg);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // Reset runtime error when version or reload changes
  useEffect(() => {
    setRuntimeError(null);
  }, [project.version, reloadNonce]);

  const handleCopyLink = async () => {
    if (!shareableFullUrl) return;
    try {
      await navigator.clipboard.writeText(shareableFullUrl);
      hapticSuccess();
      setCopiedLink(true);
      onToast?.('Preview link copied');
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      hapticError();
      onToast?.('Could not copy link');
    }
  };

  const handleTogglePrivacy = async () => {
    if (togglingPrivacy) return;
    hapticTap();
    setTogglingPrivacy(true);
    try {
      const nextPrivacy = project.privacy === 'public' ? 'private' : 'public';
      const res = await api.setBuilderProjectPrivacy(project.id, nextPrivacy);
      onProjectUpdated?.({
        ...project,
        privacy: res.project.privacy,
        previewToken: res.project.previewToken,
      });
      hapticSuccess();
      onToast?.(
        nextPrivacy === 'public'
          ? 'Preview link is now public'
          : 'Preview link is now private (token required)'
      );
    } catch {
      hapticError();
      onToast?.('Failed to update preview privacy');
    } finally {
      setTogglingPrivacy(false);
    }
  };

  const handleDownloadZip = async () => {
    if (downloadingZip) return;
    hapticTap();
    setDownloadingZip(true);
    try {
      const slug = project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || project.id;
      await api.downloadBuilderZip(project.id, `${slug}-v${project.version}.zip`);
      hapticSuccess();
      onToast?.('Downloading project ZIP...');
    } catch {
      hapticError();
      onToast?.('ZIP export failed');
    } finally {
      setDownloadingZip(false);
    }
  };

  // Build failed card — never fabricate a fake preview URL
  if (!isReady || !iframeSrc) {
    return (
      <div
        className={`w-full rounded-2xl border p-4 space-y-3 ${
          isDark
            ? 'bg-red-950/20 border-red-500/30 text-red-100'
            : 'bg-red-50 border-red-200 text-red-900'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertTriangle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-xs font-semibold">{project.title} — Build Failed</div>
              <p className="text-[11px] opacity-85 mt-0.5 break-words">
                No working preview link was created because the isolated build reported errors:{' '}
                {project.lastError || 'Check build logs in the project workspace.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              hapticTap();
              onOpenWorkspace(project.id);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold shrink-0 transition-colors ${
              isDark
                ? 'bg-white/10 hover:bg-white/15 text-white'
                : 'bg-white hover:bg-red-100 text-red-800 border border-red-200'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>Open Workspace &amp; Logs</span>
          </button>
        </div>
      </div>
    );
  }

  const previewFrame = (tall: boolean) => (
    <div
      className={`w-full flex items-center justify-center ${
        isDark ? 'bg-[#0b0d11]' : 'bg-slate-100'
      } ${tall ? 'h-full p-2 sm:p-4' : 'p-2 sm:p-3'}`}
    >
      <div
        className={`relative overflow-hidden transition-all duration-200 bg-black ${
          viewport === 'mobile'
            ? tall
              ? 'w-[390px] max-w-full h-full max-h-[820px] rounded-[28px] border-[6px] border-zinc-800 shadow-2xl'
              : 'w-[360px] max-w-full h-[540px] rounded-[24px] border-[5px] border-zinc-800 shadow-xl'
            : tall
            ? 'w-full h-full rounded-xl border border-white/10 shadow-2xl'
            : 'w-full h-[420px] sm:h-[480px] rounded-xl border border-white/10 shadow-lg'
        }`}
      >
        <iframe
          key={`${project.id}-${project.version}-${reloadNonce}`}
          src={iframeSrc}
          title={`${project.title} Live Preview`}
          sandbox="allow-scripts allow-forms allow-pointer-lock allow-modals allow-downloads"
          allow="fullscreen; pointer-lock"
          className="w-full h-full border-0 bg-white block"
        />
      </div>
    </div>
  );

  return (
    <>
      <div
        className={`w-full rounded-2xl border overflow-hidden shadow-md ${
          isDark
            ? 'bg-[#16181d] border-[#2c2f36] text-zinc-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        {/* Top Toolbar */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 border-b ${
            isDark ? 'bg-[#121418] border-[#262930]' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-xl bg-[#E95C5A]/15 text-[#E95C5A] flex items-center justify-center shrink-0">
              {project.type === 'game' ? (
                <Gamepad2 className="w-4 h-4" />
              ) : (
                <AppWindow className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold truncate">{project.title}</span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md shrink-0 ${
                    isDark ? 'bg-white/10 text-zinc-300' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  v{project.version}
                </span>
              </div>
              <div className={`text-[10px] truncate ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                {project.type === 'game' ? 'Playable Game' : 'Live Web App'} · {project.fileCount} files
                {project.buildDurationMs ? ` · ${(project.buildDurationMs / 1000).toFixed(1)}s` : ''}
              </div>
            </div>
          </div>

          {/* Interactive Controls */}
          <div className="flex items-center gap-1">
            {/* Desktop / Mobile Size Switch */}
            <div
              className={`flex items-center p-0.5 rounded-lg border ${
                isDark ? 'bg-[#1b1e24] border-white/10' : 'bg-white border-slate-200'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setViewport('desktop');
                }}
                className={`p-1.5 rounded-md transition-colors ${
                  viewport === 'desktop'
                    ? 'bg-[#E95C5A] text-white'
                    : isDark
                    ? 'text-zinc-400 hover:text-white'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
                title="Desktop preview size"
                aria-label="Desktop preview size"
              >
                <Monitor className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setViewport('mobile');
                }}
                className={`p-1.5 rounded-md transition-colors ${
                  viewport === 'mobile'
                    ? 'bg-[#E95C5A] text-white'
                    : isDark
                    ? 'text-zinc-400 hover:text-white'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
                title="Mobile preview size"
                aria-label="Mobile preview size"
              >
                <Smartphone className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                hapticTap();
                setReloadNonce((n) => n + 1);
              }}
              className={`p-1.5 rounded-lg transition-colors ${
                isDark ? 'text-zinc-400 hover:text-white hover:bg-white/10' : 'text-slate-600 hover:bg-slate-200/70'
              }`}
              title="Refresh preview"
              aria-label="Refresh preview"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                hapticTap();
                setIsFullscreen(true);
              }}
              className={`p-1.5 rounded-lg transition-colors ${
                isDark ? 'text-zinc-400 hover:text-white hover:bg-white/10' : 'text-slate-600 hover:bg-slate-200/70'
              }`}
              title="Fullscreen preview"
              aria-label="Fullscreen preview"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                hapticTap();
                onOpenWorkspace(project.id);
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                isDark
                  ? 'bg-white/10 hover:bg-white/15 text-white'
                  : 'bg-slate-900 hover:bg-slate-800 text-white'
              }`}
              title="Open Project Workspace & Code Editor"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Workspace</span>
            </button>
          </div>
        </div>

        {/* Runtime Error Notice (if emitted by iframe) */}
        {runtimeError && (
          <div
            className={`px-3 py-1.5 text-[11px] flex items-center justify-between gap-2 border-b ${
              isDark
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                : 'bg-amber-50 border-amber-200 text-amber-800'
            }`}
          >
            <span className="truncate">Runtime notice: {runtimeError}</span>
            <button
              type="button"
              onClick={() => setRuntimeError(null)}
              className="opacity-70 hover:opacity-100 shrink-0"
              aria-label="Dismiss runtime notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Live Interactive Running Preview Inside Chat */}
        {previewFrame(false)}

        {/* Shareable Preview Link & Actions Bar */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-t text-[11px] ${
            isDark ? 'bg-[#121418] border-[#262930]' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {shareableFullUrl && (
              <a
                href={shareableFullUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => hapticTap()}
                className={`inline-flex items-center gap-1.5 font-mono text-[11px] truncate hover:underline ${
                  isDark ? 'text-sky-400' : 'text-sky-700'
                }`}
                title="Open shareable preview link"
              >
                <ExternalLink className="w-3 h-3 shrink-0" />
                <span className="truncate">{shareableFullUrl}</span>
              </a>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleCopyLink}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg font-medium transition-colors ${
                isDark
                  ? 'bg-white/[0.07] hover:bg-white/[0.12] text-zinc-200'
                  : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
              }`}
              title="Copy shareable preview URL"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3 h-3 text-emerald-500" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Copy Link</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleTogglePrivacy}
              disabled={togglingPrivacy}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg font-medium transition-colors ${
                isDark
                  ? 'bg-white/[0.07] hover:bg-white/[0.12] text-zinc-200'
                  : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
              }`}
              title={`Privacy: ${project.privacy} (click to toggle)`}
            >
              {project.privacy === 'public' ? (
                <>
                  <Globe className="w-3 h-3 text-emerald-400" />
                  <span>Public</span>
                </>
              ) : (
                <>
                  <Lock className="w-3 h-3 text-amber-400" />
                  <span>Private</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={downloadingZip}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg font-medium transition-colors ${
                isDark
                  ? 'bg-white/[0.07] hover:bg-white/[0.12] text-zinc-200'
                  : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
              }`}
              title="Download project ZIP"
            >
              <Download className="w-3 h-3" />
              <span>ZIP</span>
            </button>
          </div>
        </div>
      </div>

      {/* Fullscreen Live Preview Overlay (returns seamlessly to conversation without losing project) */}
      {isFullscreen && (
        <div
          className="fixed inset-0 z-[130] bg-black/90 backdrop-blur-md flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label={`${project.title} Fullscreen Preview`}
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-[#111318] text-white">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="font-bold text-sm truncate">{project.title}</span>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-white/10 text-zinc-300">
                v{project.version}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setViewport((v) => (v === 'desktop' ? 'mobile' : 'desktop'));
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium"
              >
                {viewport === 'desktop' ? (
                  <>
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Mobile</span>
                  </>
                ) : (
                  <>
                    <Monitor className="w-3.5 h-3.5" />
                    <span>Desktop</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setReloadNonce((n) => n + 1);
                }}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/15"
                title="Reload"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setIsFullscreen(false);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E95C5A] hover:bg-[#d84c4a] text-xs font-semibold"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Back to Chat</span>
              </button>
            </div>
          </div>
          <div className="flex-1 min-h-0">{previewFrame(true)}</div>
        </div>
      )}
    </>
  );
};
