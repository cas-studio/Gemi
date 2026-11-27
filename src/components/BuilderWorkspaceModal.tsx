import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  FileCode2,
  Plus,
  Trash2,
  Save,
  Play,
  Terminal,
  AlertCircle,
  Download,
  Copy,
  Check,
  RefreshCw,
  Monitor,
  Smartphone,
  Globe,
  Lock,
  Loader2,
  FileJson,
} from 'lucide-react';
import type { BuilderProject, BuilderProjectSummary } from '../types/index.js';
import { api } from '../services/api.js';
import { hapticTap, hapticSuccess, hapticError } from '../utils/haptics.js';

interface BuilderWorkspaceModalProps {
  projectId: string | null;
  isOpen: boolean;
  onClose: () => void;
  theme: 'dark' | 'light';
  onProjectChanged?: (summary: BuilderProjectSummary) => void;
  onToast?: (msg: string) => void;
}

type WorkspaceTab = 'code' | 'preview' | 'logs' | 'errors';

export const BuilderWorkspaceModal: React.FC<BuilderWorkspaceModalProps> = ({
  projectId,
  isOpen,
  onClose,
  theme,
  onProjectChanged,
  onToast,
}) => {
  const isDark = theme === 'dark';
  const [project, setProject] = useState<BuilderProject | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('code');
  const [selectedPath, setSelectedPath] = useState<string>('');
  const [editorContent, setEditorContent] = useState<string>('');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newFileOpen, setNewFileOpen] = useState(false);
  const [newFilePath, setNewFilePath] = useState('');
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [previewReload, setPreviewReload] = useState(0);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const loadProject = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setLoadError(null);
    try {
      const res = await api.getBuilderProject(projectId);
      setProject(res.project);
      if (res.project.files.length > 0) {
        const preferred =
          res.project.files.find((f) => f.path === 'src/App.tsx' || f.path === 'src/game.js') ||
          res.project.files[0];
        setSelectedPath(preferred.path);
        setEditorContent(preferred.content);
        setDirty(false);
      }
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load project workspace.');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    if (isOpen && projectId) {
      loadProject();
    }
  }, [isOpen, projectId, loadProject]);

  if (!isOpen || !projectId) return null;

  const notifySummary = (p: BuilderProject) => {
    onProjectChanged?.({
      id: p.id,
      title: p.title,
      description: p.description,
      type: p.type,
      framework: p.framework,
      status: p.status,
      privacy: p.privacy,
      version: p.version,
      previewUrl: p.previewUrl,
      previewToken: p.previewToken,
      fileCount: p.files.length,
      dependencies: p.dependencies,
      buildDurationMs: p.buildDurationMs,
      lastError: p.lastError,
      updatedAt: p.updatedAt,
    });
  };

  const handleSelectFile = (path: string) => {
    if (!project) return;
    const found = project.files.find((f) => f.path === path);
    if (!found) return;
    hapticTap();
    setSelectedPath(found.path);
    setEditorContent(found.content);
    setDirty(false);
  };

  const handleSaveAndRebuild = async () => {
    if (!project || !selectedPath || saving) return;
    hapticTap();
    setSaving(true);
    try {
      const res = await api.updateBuilderFiles(project.id, [
        { path: selectedPath, content: editorContent },
      ]);
      setProject(res.project);
      setDirty(false);
      setPreviewReload((n) => n + 1);
      notifySummary(res.project);
      if (res.buildOk) {
        hapticSuccess();
        onToast?.(`Saved & rebuilt v${res.project.version}`);
      } else {
        hapticError();
        setActiveTab('errors');
        onToast?.('Saved file, but build reported errors');
      }
    } catch (err: unknown) {
      hapticError();
      onToast?.(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !newFilePath.trim() || saving) return;
    const clean = newFilePath.trim();
    hapticTap();
    setSaving(true);
    try {
      const starter = clean.endsWith('.css')
        ? '/* Custom styles */\n'
        : clean.endsWith('.json')
        ? '{}\n'
        : '// New file\n';
      const res = await api.updateBuilderFiles(project.id, [{ path: clean, content: starter }]);
      setProject(res.project);
      setSelectedPath(clean);
      setEditorContent(starter);
      setDirty(false);
      setNewFilePath('');
      setNewFileOpen(false);
      notifySummary(res.project);
      hapticSuccess();
      onToast?.(`Created ${clean}`);
    } catch (err: unknown) {
      hapticError();
      onToast?.(err instanceof Error ? err.message : 'Could not create file');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteFile = async (filePath: string) => {
    if (!project || filePath === 'index.html' || saving) return;
    hapticTap();
    setSaving(true);
    try {
      const res = await api.deleteBuilderFile(project.id, filePath);
      setProject(res.project);
      if (selectedPath === filePath && res.project.files.length > 0) {
        setSelectedPath(res.project.files[0].path);
        setEditorContent(res.project.files[0].content);
        setDirty(false);
      }
      setPreviewReload((n) => n + 1);
      notifySummary(res.project);
      onToast?.(`Deleted ${filePath}`);
    } catch (err: unknown) {
      hapticError();
      onToast?.(err instanceof Error ? err.message : 'Could not delete file');
    } finally {
      setSaving(false);
    }
  };

  const handleExportJson = () => {
    if (!project) return;
    hapticTap();
    const payload = {
      id: project.id,
      title: project.title,
      description: project.description,
      type: project.type,
      framework: project.framework,
      version: project.version,
      dependencies: project.dependencies,
      files: project.files,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.id}-v${project.version}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onToast?.('Exported project JSON');
  };

  const handleDownloadZip = async () => {
    if (!project) return;
    hapticTap();
    try {
      await api.downloadBuilderZip(project.id, `${project.id}-v${project.version}.zip`);
      hapticSuccess();
      onToast?.('Downloading project ZIP...');
    } catch {
      hapticError();
      onToast?.('ZIP export failed');
    }
  };

  const handleTogglePrivacy = async () => {
    if (!project) return;
    hapticTap();
    try {
      const next = project.privacy === 'public' ? 'private' : 'public';
      const res = await api.setBuilderProjectPrivacy(project.id, next);
      setProject(res.project);
      notifySummary(res.project);
      onToast?.(`Privacy set to ${next}`);
    } catch {
      hapticError();
      onToast?.('Failed to update privacy');
    }
  };

  const previewUrlFull =
    project?.previewUrl && typeof window !== 'undefined'
      ? `${window.location.origin}${project.previewUrl}/${
          project.privacy === 'private' && project.previewToken
            ? `?token=${project.previewToken}`
            : ''
        }`
      : null;

  const iframeSrc = project?.previewUrl
    ? `${project.previewUrl}/?v=${project.version}&r=${previewReload}${
        project.privacy === 'private' && project.previewToken
          ? `&token=${project.previewToken}`
          : ''
      }`
    : null;

  return (
    <div
      className="fixed inset-0 z-[125] bg-black/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Project Workspace"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-6xl h-[92vh] rounded-2xl border shadow-2xl overflow-hidden flex flex-col ${
          isDark
            ? 'bg-[#121419] border-white/10 text-zinc-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b ${
            isDark ? 'bg-[#0d0f13] border-white/10' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <FileCode2 className="w-5 h-5 text-[#E95C5A] shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold truncate">
                  {project?.title || 'Project Workspace'}
                </h3>
                {project && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10">
                    v{project.version} · {project.framework}
                  </span>
                )}
              </div>
              {previewUrlFull && (
                <div className="text-[10px] font-mono opacity-70 truncate max-w-md">
                  {previewUrlFull}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {project && (
              <>
                {previewUrlFull && (
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(previewUrlFull).catch(() => {});
                      setCopiedUrl(true);
                      hapticSuccess();
                      setTimeout(() => setCopiedUrl(false), 1800);
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium ${
                      isDark ? 'bg-white/10 hover:bg-white/15' : 'bg-slate-200 hover:bg-slate-300'
                    }`}
                  >
                    {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedUrl ? 'Copied' : 'Copy Link'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleTogglePrivacy}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium ${
                    isDark ? 'bg-white/10 hover:bg-white/15' : 'bg-slate-200 hover:bg-slate-300'
                  }`}
                >
                  {project.privacy === 'public' ? (
                    <Globe className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-amber-400" />
                  )}
                  <span className="capitalize">{project.privacy}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium ${
                    isDark ? 'bg-white/10 hover:bg-white/15' : 'bg-slate-200 hover:bg-slate-300'
                  }`}
                  title="Export Project JSON"
                >
                  <FileJson className="w-3.5 h-3.5" />
                  <span>Export</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadZip}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#E95C5A] hover:bg-[#d84c4a] text-white"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>ZIP</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                hapticTap();
                onClose();
              }}
              className={`p-1.5 rounded-lg ${
                isDark ? 'hover:bg-white/10 text-zinc-400' : 'hover:bg-slate-200 text-slate-600'
              }`}
              aria-label="Close workspace"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div
          className={`flex items-center justify-between px-4 py-2 border-b text-xs ${
            isDark ? 'bg-[#101217] border-white/10' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'code', label: 'Files & Code', icon: FileCode2 },
                { id: 'preview', label: 'Live Preview', icon: Play },
                { id: 'logs', label: `Build Logs (${project?.buildLogs.length || 0})`, icon: Terminal },
                { id: 'errors', label: `Errors (${project?.errorLogs.length || 0})`, icon: AlertCircle },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setActiveTab(tab.id);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-colors ${
                    active
                      ? 'bg-[#E95C5A] text-white'
                      : isDark
                      ? 'text-zinc-400 hover:text-white hover:bg-white/5'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {activeTab === 'code' && project && (
            <button
              type="button"
              onClick={handleSaveAndRebuild}
              disabled={saving || !dirty}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                dirty && !saving
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : isDark
                  ? 'bg-white/5 text-zinc-500 cursor-not-allowed'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>{saving ? 'Building...' : 'Save & Rebuild'}</span>
            </button>
          )}
        </div>

        {/* Workspace Body */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {loading ? (
            <div className="flex-1 flex items-center justify-center gap-2 text-sm opacity-75">
              <Loader2 className="w-5 h-5 animate-spin text-[#E95C5A]" />
              <span>Loading project workspace...</span>
            </div>
          ) : loadError || !project ? (
            <div className="flex-1 flex items-center justify-center p-6 text-sm text-red-400">
              {loadError || 'Project could not be loaded.'}
            </div>
          ) : activeTab === 'code' ? (
            <div className="flex-1 min-h-0 flex flex-col sm:flex-row">
              {/* File Explorer Sidebar */}
              <aside
                className={`w-full sm:w-60 border-b sm:border-b-0 sm:border-r flex flex-col shrink-0 max-h-44 sm:max-h-none overflow-y-auto ${
                  isDark ? 'bg-[#0e1015] border-white/10' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between px-3 py-2 border-b border-white/5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider opacity-70">
                    Files ({project.files.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setNewFileOpen((o) => !o)}
                    className="p-1 rounded hover:bg-white/10 text-[#E95C5A]"
                    title="Create new file"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {newFileOpen && (
                  <form onSubmit={handleCreateFile} className="p-2 border-b border-white/10 flex gap-1">
                    <input
                      type="text"
                      value={newFilePath}
                      onChange={(e) => setNewFilePath(e.target.value)}
                      placeholder="src/utils.ts"
                      className={`flex-1 min-w-0 px-2 py-1 rounded text-xs font-mono outline-none border ${
                        isDark
                          ? 'bg-[#181b22] border-white/15 text-white'
                          : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                    <button
                      type="submit"
                      className="px-2 py-1 rounded bg-[#E95C5A] text-white text-xs font-semibold"
                    >
                      Add
                    </button>
                  </form>
                )}

                <div className="p-1.5 space-y-0.5">
                  {project.files.map((file) => {
                    const isSelected = file.path === selectedPath;
                    return (
                      <div
                        key={file.path}
                        className={`group flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-lg text-xs font-mono cursor-pointer ${
                          isSelected
                            ? 'bg-[#E95C5A]/20 text-[#E95C5A] font-semibold'
                            : isDark
                            ? 'text-zinc-300 hover:bg-white/5'
                            : 'text-slate-700 hover:bg-slate-200/70'
                        }`}
                        onClick={() => handleSelectFile(file.path)}
                      >
                        <span className="truncate">{file.path}</span>
                        {file.path !== 'index.html' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteFile(file.path);
                            }}
                            className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:text-red-400"
                            title={`Delete ${file.path}`}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </aside>

              {/* Code Editor */}
              <div className="flex-1 min-w-0 flex flex-col">
                <div
                  className={`px-3 py-1.5 border-b text-[11px] font-mono flex items-center justify-between ${
                    isDark ? 'bg-[#14171d] border-white/10 text-zinc-400' : 'bg-slate-100 border-slate-200 text-slate-600'
                  }`}
                >
                  <span>
                    {selectedPath} {dirty ? '• unsaved' : ''}
                  </span>
                  <span>{editorContent.split('\n').length} lines</span>
                </div>
                <textarea
                  value={editorContent}
                  onChange={(e) => {
                    setEditorContent(e.target.value);
                    setDirty(true);
                  }}
                  spellCheck={false}
                  className={`flex-1 w-full p-4 font-mono text-xs leading-relaxed resize-none outline-none ${
                    isDark ? 'bg-[#0b0d11] text-zinc-100' : 'bg-white text-slate-900'
                  }`}
                />
              </div>
            </div>
          ) : activeTab === 'preview' ? (
            <div className="flex-1 flex flex-col min-h-0">
              <div
                className={`flex items-center justify-between px-4 py-2 border-b ${
                  isDark ? 'bg-[#14171d] border-white/10' : 'bg-slate-100 border-slate-200'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPreviewViewport('desktop')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs ${
                      previewViewport === 'desktop' ? 'bg-[#E95C5A] text-white' : 'opacity-70'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" /> Desktop
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewViewport('mobile')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs ${
                      previewViewport === 'mobile' ? 'bg-[#E95C5A] text-white' : 'opacity-70'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" /> Mobile
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewReload((n) => n + 1)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs bg-white/10 hover:bg-white/15"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Reload
                </button>
              </div>
              <div className="flex-1 min-h-0 bg-[#090b0f] p-3 flex items-center justify-center">
                {iframeSrc && project.status === 'ready' ? (
                  <iframe
                    key={`${project.id}-${project.version}-${previewReload}`}
                    src={iframeSrc}
                    sandbox="allow-scripts allow-forms allow-pointer-lock allow-modals allow-downloads"
                    title="Workspace Preview"
                    className={`border-0 bg-white rounded-xl shadow-2xl ${
                      previewViewport === 'mobile' ? 'w-[390px] max-w-full h-full' : 'w-full h-full'
                    }`}
                  />
                ) : (
                  <div className="text-sm text-amber-300">
                    No working preview is available until build errors are resolved.
                  </div>
                )}
              </div>
            </div>
          ) : activeTab === 'logs' ? (
            <div className="flex-1 overflow-y-auto p-4 font-mono text-xs space-y-1.5 bg-[#0a0c10] text-zinc-200">
              {project.buildLogs.length === 0 ? (
                <div className="opacity-60">No build logs recorded yet.</div>
              ) : (
                project.buildLogs.map((log) => (
                  <div
                    key={log.id}
                    className={
                      log.level === 'error'
                        ? 'text-red-400'
                        : log.level === 'warn'
                        ? 'text-amber-300'
                        : log.level === 'success'
                        ? 'text-emerald-400'
                        : 'text-zinc-300'
                    }
                  >
                    <span className="opacity-50 mr-2">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </span>
                    <span className="uppercase text-[10px] mr-2 opacity-75">[{log.stage}]</span>
                    <span>{log.message}</span>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-4 font-mono text-xs space-y-2 bg-[#0a0c10] text-red-300">
              {project.errorLogs.length === 0 ? (
                <div className="text-emerald-400">Zero build errors recorded.</div>
              ) : (
                project.errorLogs.map((err) => (
                  <div key={err.id} className="p-2.5 rounded-lg bg-red-950/40 border border-red-500/30">
                    <div className="text-[10px] opacity-70 mb-1">
                      {new Date(err.timestamp).toLocaleString()} · [{err.stage}]
                    </div>
                    <div className="whitespace-pre-wrap break-words">{err.message}</div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
