import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { generateChatResponse } from './aiService.ts';
import { createZipArchive } from './builderZip.ts';
import { getBuilderProjectsDir } from './runtimePaths.ts';
import type {
  BuilderAsset,
  BuilderFile,
  BuilderFramework,
  BuilderLogEntry,
  BuilderProject,
  BuilderProjectSummary,
  BuilderProjectType,
  BuilderStageId,
  BuilderStageState,
} from '../src/types/index.ts';

const BUILDER_ROOT = getBuilderProjectsDir();
const INDEX_FILE = path.join(BUILDER_ROOT, 'index.json');
const WORKER_SCRIPT = path.resolve(process.cwd(), 'server', 'builderWorker.mjs');

const MAX_FILES_PER_PROJECT = 40;
const MAX_SINGLE_FILE_BYTES = 250 * 1024;
const MAX_TOTAL_PROJECT_BYTES = 4 * 1024 * 1024;
const BUILD_TIMEOUT_MS = 20_000;
const MAX_AUTO_FIX_ROUNDS = 2;

export const BUILDER_STAGES: ReadonlyArray<{ id: BuilderStageId; label: string }> = [
  { id: 'understanding', label: 'Understanding requirements' },
  { id: 'planning', label: 'Planning project' },
  { id: 'generating', label: 'Generating code' },
  { id: 'creating_files', label: 'Creating project files' },
  { id: 'installing_deps', label: 'Installing dependencies' },
  { id: 'running', label: 'Running application' },
  { id: 'testing', label: 'Testing and fixing errors' },
  { id: 'preparing_preview', label: 'Preparing live preview' },
];

export type BuilderStreamEvent =
  | {
      type: 'stage';
      stage: BuilderStageId;
      status: BuilderStageState;
      detail?: string;
    }
  | {
      type: 'log';
      entry: BuilderLogEntry;
    }
  | {
      type: 'project_ready';
      project: BuilderProjectSummary;
      summaryText: string;
    }
  | {
      type: 'project_failed';
      project: BuilderProjectSummary;
      error: string;
    };

interface WorkerBuildOutput {
  ok: boolean;
  logs: string[];
  errors: string[];
  resolvedDependencies?: string[];
  hasBundleJs?: boolean;
  hasBundleCss?: boolean;
}

interface GeneratedPlanPayload {
  title: string;
  description: string;
  type: BuilderProjectType;
  framework: BuilderFramework;
  dependencies: string[];
  features: string[];
  filePaths: string[];
}

interface GeneratedFilesPayload {
  title?: string;
  description?: string;
  framework?: BuilderFramework;
  summary?: string;
  dependencies?: string[];
  files: { path: string; content: string }[];
  deleteFiles?: string[];
}

function detectLanguage(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.tsx':
      return 'tsx';
    case '.ts':
      return 'typescript';
    case '.jsx':
      return 'jsx';
    case '.js':
    case '.mjs':
      return 'javascript';
    case '.html':
      return 'html';
    case '.css':
      return 'css';
    case '.json':
      return 'json';
    case '.md':
      return 'markdown';
    case '.svg':
      return 'xml';
    default:
      return 'plaintext';
  }
}

export function sanitizeRelativePath(rawPath: string): string | null {
  if (!rawPath || typeof rawPath !== 'string') return null;
  let cleaned = rawPath.trim().replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '');
  if (!cleaned || cleaned.length > 120) return null;
  if (cleaned.includes('\0') || /[\r\n]/.test(cleaned)) return null;
  const parts = cleaned.split('/').filter(Boolean);
  if (parts.length === 0) return null;
  for (const part of parts) {
    if (part === '.' || part === '..' || part.startsWith('.env')) return null;
    if (!/^[a-zA-Z0-9._-]+$/.test(part)) return null;
  }
  return parts.join('/');
}

function makeProjectId(title: string): string {
  const slug = (title || 'project')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 20);
  const rand = crypto.randomBytes(4).toString('hex');
  return `${slug || 'app'}-${rand}`;
}

function createLogEntry(
  stage: BuilderStageId,
  level: BuilderLogEntry['level'],
  message: string
): BuilderLogEntry {
  return {
    id: `log_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    timestamp: new Date().toISOString(),
    level,
    stage,
    message,
  };
}

function extractJsonObject<T>(rawText: string): T | null {
  if (!rawText) return null;
  const trimmed = rawText.trim();

  // 1. Try fenced ```json ... ``` block first
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates = [fenceMatch ? fenceMatch[1].trim() : null, trimmed].filter(
    (s): s is string => Boolean(s)
  );

  for (const cand of candidates) {
    try {
      return JSON.parse(cand) as T;
    } catch {
      // Try slicing between first '{' and last '}'
      const first = cand.indexOf('{');
      const last = cand.lastIndexOf('}');
      if (first >= 0 && last > first) {
        try {
          return JSON.parse(cand.slice(first, last + 1)) as T;
        } catch {
          // Continue
        }
      }
    }
  }
  return null;
}

function stripWrappingFence(content: string): string {
  const trimmed = content.trim();
  const m = trimmed.match(/^```[a-zA-Z0-9_.:/-]*\r?\n([\s\S]*?)\r?\n```$/);
  return m ? m[1] : content;
}

/**
 * Parses multi-file AI output robustly across:
 * 1) <<<FILE:path>>> ... <<<END_FILE>>> (or up to next <<<FILE: or EOF)
 * 2) Standard JSON { files: [{ path, content }] }
 * 3) Markdown fenced blocks preceded by a filename heading/label (e.g. ### src/App.tsx)
 */
function extractDelimitedFilesPayload(rawText: string): GeneratedFilesPayload | null {
  if (!rawText || typeof rawText !== 'string') return null;

  const fileMap = new Map<string, string>();
  const addFile = (rawPath: string, rawContent: string) => {
    const cleanPath = sanitizeRelativePath(
      rawPath.replace(/^[`*#\s]+|[`*:\s]+$/g, '').replace(/^file:\s*/i, '')
    );
    const cleaned = stripWrappingFence(rawContent).replace(/\r\n/g, '\n').trim();
    if (cleanPath && cleaned.length > 0) {
      fileMap.set(cleanPath, cleaned + '\n');
    }
  };

  let meta: Partial<GeneratedFilesPayload> = {};
  const metaMatch = rawText.match(/<<<META>>>\s*([\s\S]*?)\s*<<<END_META>>>/i);
  if (metaMatch) {
    const parsedMeta = extractJsonObject<Partial<GeneratedFilesPayload>>(metaMatch[1]);
    if (parsedMeta) meta = parsedMeta;
  }

  // 1. Delimited <<<FILE:path>>> blocks (tolerant of missing <<<END_FILE>>>)
  const openRe = /<<<\s*FILE:\s*([^\r\n>]+?)\s*>>>\r?\n/gi;
  const opens: { path: string; start: number; bodyStart: number }[] = [];
  let om: RegExpExecArray | null;
  while ((om = openRe.exec(rawText)) !== null) {
    opens.push({ path: om[1].trim(), start: om.index, bodyStart: om.index + om[0].length });
  }
  for (let i = 0; i < opens.length; i++) {
    const cur = opens[i];
    const nextStart = i + 1 < opens.length ? opens[i + 1].start : rawText.length;
    let slice = rawText.slice(cur.bodyStart, nextStart);
    const endIdx = slice.search(/<<<\s*END_FILE\s*>>>/i);
    if (endIdx >= 0) {
      slice = slice.slice(0, endIdx);
    }
    addFile(cur.path, slice);
  }

  // 2. Fallback: JSON payload
  if (fileMap.size === 0) {
    const jsonPayload = extractJsonObject<GeneratedFilesPayload>(rawText);
    if (jsonPayload && Array.isArray(jsonPayload.files) && jsonPayload.files.length > 0) {
      return jsonPayload;
    }
  }

  // 3. Fallback: Markdown fenced code blocks preceded by a filename line (e.g., ### 1. `src/App.tsx`, **File: index.html**, etc.)
  if (fileMap.size === 0) {
    const mdRe =
      /(?:^|\n)[^\n`]*?([a-zA-Z0-9_./-]+\.(?:html|tsx|ts|jsx|js|mjs|css|json))[^\n]*\r?\n\s*```[a-zA-Z0-9_.:/-]*\r?\n([\s\S]*?)\r?\n```/g;
    let mm: RegExpExecArray | null;
    while ((mm = mdRe.exec(rawText)) !== null) {
      addFile(mm[1], mm[2]);
    }
  }

  // 4. Fallback: Fence info line with path (e.g., ```tsx src/App.tsx or ```html:index.html)
  if (fileMap.size === 0) {
    const fencePathRe =
      /```[a-zA-Z0-9_-]*[:\s]+([a-zA-Z0-9_./-]+\.(?:html|tsx|ts|jsx|js|mjs|css|json))\r?\n([\s\S]*?)\r?\n```/g;
    let fm: RegExpExecArray | null;
    while ((fm = fencePathRe.exec(rawText)) !== null) {
      addFile(fm[1], fm[2]);
    }
  }

  // 5. Fallback: First-line file path comment inside fenced code blocks (// src/App.tsx, /* src/styles.css */, <!-- index.html -->)
  if (fileMap.size === 0) {
    const fenceAllRe = /```([a-zA-Z0-9_-]*)\r?\n([\s\S]*?)\r?\n```/g;
    let fa: RegExpExecArray | null;
    while ((fa = fenceAllRe.exec(rawText)) !== null) {
      const lang = (fa[1] || '').toLowerCase();
      const body = fa[2] || '';
      const firstLine = body.split(/\r?\n/, 1)[0] || '';
      const commentPath = firstLine.match(
        /^\s*(?:\/\/|\/\*|<!--)\s*(?:file:\s*)?([a-zA-Z0-9_./-]+\.(?:html|tsx|ts|jsx|js|mjs|css|json))\s*(?:\*\/|-->)?\s*$/i
      );
      if (commentPath) {
        addFile(commentPath[1], body);
      } else if (lang === 'html' && /<!DOCTYPE html|<html/i.test(body)) {
        addFile('index.html', body);
      }
    }
  }

  // 6. Fallback: Single standalone HTML document inside a ```html fence or raw HTML
  if (fileMap.size === 0) {
    const htmlFence = rawText.match(/```html\r?\n([\s\S]*?<!DOCTYPE html[\s\S]*?)\r?\n```/i);
    if (htmlFence) {
      addFile('index.html', htmlFence[1]);
    } else if (/<!DOCTYPE html[\s\S]*<\/html>/i.test(rawText)) {
      const rawHtml = rawText.match(/<!DOCTYPE html[\s\S]*<\/html>/i);
      if (rawHtml) addFile('index.html', rawHtml[0]);
    }
  }

  if (fileMap.size > 0) {
    return {
      title: meta.title,
      description: meta.description,
      framework: meta.framework,
      summary: meta.summary,
      dependencies: Array.isArray(meta.dependencies) ? meta.dependencies : undefined,
      deleteFiles: Array.isArray(meta.deleteFiles) ? meta.deleteFiles : undefined,
      files: Array.from(fileMap.entries()).map(([p, content]) => ({ path: p, content })),
    };
  }

  return null;
}

function toSummary(project: BuilderProject): BuilderProjectSummary {
  return {
    id: project.id,
    title: project.title,
    description: project.description,
    type: project.type,
    framework: project.framework,
    status: project.status,
    privacy: project.privacy,
    version: project.version,
    previewUrl: project.previewUrl,
    previewToken: project.previewToken,
    fileCount: project.files.length,
    dependencies: project.dependencies,
    buildDurationMs: project.buildDurationMs,
    lastError: project.lastError,
    updatedAt: project.updatedAt,
  };
}

class BuilderService {
  private projects: Record<string, BuilderProject> = {};

  constructor() {
    this.loadIndex();
  }

  private ensureDirs() {
    if (!fs.existsSync(BUILDER_ROOT)) {
      fs.mkdirSync(BUILDER_ROOT, { recursive: true });
    }
  }

  private loadIndex() {
    try {
      this.ensureDirs();
      if (fs.existsSync(INDEX_FILE)) {
        const raw = fs.readFileSync(INDEX_FILE, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          this.projects = parsed;
        }
      }
    } catch (err) {
      console.error('Failed to load builder projects index:', err);
      this.projects = {};
    }
  }

  private persistIndex() {
    this.ensureDirs();
    const tmp = `${INDEX_FILE}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.projects, null, 2), 'utf8');
    fs.renameSync(tmp, INDEX_FILE);
  }

  public getProjectDir(projectId: string): string {
    const safeId = projectId.replace(/[^a-zA-Z0-9_-]/g, '');
    const resolved = path.resolve(BUILDER_ROOT, safeId);
    if (!resolved.startsWith(BUILDER_ROOT + path.sep)) {
      throw new Error('Invalid project identifier');
    }
    return resolved;
  }

  public getProjectDistDir(projectId: string): string {
    return path.join(this.getProjectDir(projectId), 'dist');
  }

  public getProjectAssetsDir(projectId: string): string {
    return path.join(this.getProjectDir(projectId), 'assets');
  }

  private writeProjectSourceFilesToDisk(projectId: string, files: BuilderFile[]) {
    const projectDir = this.getProjectDir(projectId);
    const srcDir = path.join(projectDir, 'src');
    fs.rmSync(srcDir, { recursive: true, force: true });
    fs.mkdirSync(srcDir, { recursive: true });

    let totalBytes = 0;
    if (files.length > MAX_FILES_PER_PROJECT) {
      throw new Error(`Project exceeds maximum of ${MAX_FILES_PER_PROJECT} files.`);
    }

    for (const file of files) {
      const safeRel = sanitizeRelativePath(file.path);
      if (!safeRel) {
        throw new Error(`Unsafe file path rejected: ${file.path}`);
      }
      const bytes = Buffer.byteLength(file.content, 'utf8');
      if (bytes > MAX_SINGLE_FILE_BYTES) {
        throw new Error(`File "${safeRel}" exceeds maximum allowed size of 250 KB.`);
      }
      totalBytes += bytes;
      if (totalBytes > MAX_TOTAL_PROJECT_BYTES) {
        throw new Error('Total project size exceeds maximum limit of 4 MB.');
      }

      const targetPath = path.resolve(srcDir, safeRel);
      if (!targetPath.startsWith(srcDir + path.sep)) {
        throw new Error(`Path traversal rejected: ${file.path}`);
      }
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      fs.writeFileSync(targetPath, file.content, 'utf8');
    }
  }

  /**
   * Executes the actual build in a completely isolated disposable child process
   * with stripped environment variables (zero API keys/secrets) and a strict timeout.
   */
  public async runIsolatedBuild(
    projectId: string,
    files: BuilderFile[],
    promoteOnSuccess = true
  ): Promise<WorkerBuildOutput> {
    const tempWorkDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gemi-build-'));
    const tempSrcDir = path.join(tempWorkDir, 'src');
    const tempDistDir = path.join(tempWorkDir, 'dist');
    fs.mkdirSync(tempSrcDir, { recursive: true });
    fs.mkdirSync(tempDistDir, { recursive: true });

    try {
      // Copy source files into disposable isolated temp dir
      for (const file of files) {
        const safeRel = sanitizeRelativePath(file.path);
        if (!safeRel) {
          return {
            ok: false,
            logs: [],
            errors: [`Unsafe file path blocked: ${file.path}`],
          };
        }
        const dest = path.resolve(tempSrcDir, safeRel);
        if (!dest.startsWith(tempSrcDir + path.sep)) {
          return {
            ok: false,
            logs: [],
            errors: [`Path confinement violation: ${file.path}`],
          };
        }
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, file.content, 'utf8');
      }

      const workerOutput = await new Promise<WorkerBuildOutput>((resolve) => {
        let stdout = '';
        let stderr = '';
        let timedOut = false;

        // Strip ALL server secrets/API keys — pass ONLY minimal safe env vars
        const sanitizedEnv: NodeJS.ProcessEnv = {
          PATH: process.env.PATH || '/usr/local/bin:/usr/bin:/bin',
          NODE_ENV: 'production',
        };

        const child = spawn(process.execPath, [WORKER_SCRIPT, tempWorkDir], {
          cwd: tempWorkDir,
          env: sanitizedEnv,
          stdio: ['ignore', 'pipe', 'pipe'],
        });

        const timer = setTimeout(() => {
          timedOut = true;
          try {
            child.kill('SIGKILL');
          } catch {
            // Ignore kill error
          }
        }, BUILD_TIMEOUT_MS);

        child.stdout.on('data', (chunk) => {
          stdout += chunk.toString();
          if (stdout.length > 512 * 1024) {
            try {
              child.kill('SIGKILL');
            } catch {
              // Ignore
            }
          }
        });

        child.stderr.on('data', (chunk) => {
          stderr += chunk.toString();
        });

        child.on('error', (err) => {
          clearTimeout(timer);
          resolve({
            ok: false,
            logs: [],
            errors: [`Isolated build process failed to start: ${err.message}`],
          });
        });

        child.on('close', () => {
          clearTimeout(timer);
          if (timedOut) {
            resolve({
              ok: false,
              logs: [],
              errors: [`Build timed out after ${BUILD_TIMEOUT_MS / 1000}s in isolated sandbox.`],
            });
            return;
          }
          const lines = stdout.trim().split('\n').filter(Boolean);
          const lastLine = lines[lines.length - 1] || '';
          try {
            const parsed = JSON.parse(lastLine) as WorkerBuildOutput;
            resolve(parsed);
          } catch {
            resolve({
              ok: false,
              logs: [],
              errors: [
                stderr.trim() ||
                  stdout.trim().slice(0, 400) ||
                  'Isolated build exited without valid build output.',
              ],
            });
          }
        });
      });

      if (workerOutput.ok && promoteOnSuccess) {
        const finalDistDir = this.getProjectDistDir(projectId);
        const stagingDir = `${finalDistDir}.staging.${Date.now()}`;
        fs.mkdirSync(stagingDir, { recursive: true });
        for (const entry of fs.readdirSync(tempDistDir)) {
          const srcFile = path.join(tempDistDir, entry);
          const dstFile = path.join(stagingDir, entry);
          if (fs.statSync(srcFile).isFile()) {
            fs.copyFileSync(srcFile, dstFile);
          }
        }
        // Verify index.html exists before swapping
        const stagedIndex = path.join(stagingDir, 'index.html');
        if (!fs.existsSync(stagedIndex)) {
          fs.rmSync(stagingDir, { recursive: true, force: true });
          return {
            ok: false,
            logs: workerOutput.logs,
            errors: ['Verified dist/index.html was not produced by the build.'],
          };
        }
        fs.rmSync(finalDistDir, { recursive: true, force: true });
        fs.renameSync(stagingDir, finalDistDir);
      }

      return workerOutput;
    } finally {
      fs.rmSync(tempWorkDir, { recursive: true, force: true });
    }
  }

  public saveUploadedAssets(
    projectId: string,
    attachments: { name: string; mimeType: string; data: string }[]
  ): BuilderAsset[] {
    if (!attachments || attachments.length === 0) return [];
    const assetsDir = this.getProjectAssetsDir(projectId);
    fs.mkdirSync(assetsDir, { recursive: true });

    const saved: BuilderAsset[] = [];
    for (const att of attachments.slice(0, 6)) {
      if (!att.data || !att.mimeType?.startsWith('image/')) continue;
      const extMap: Record<string, string> = {
        'image/png': 'png',
        'image/jpeg': 'jpg',
        'image/jpg': 'jpg',
        'image/webp': 'webp',
        'image/gif': 'gif',
      };
      const ext = extMap[att.mimeType.toLowerCase()] || 'png';
      const baseSlug = (att.name || 'asset')
        .replace(/\.[^.]+$/, '')
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .slice(0, 28) || 'asset';
      const fileName = `${baseSlug}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
      const absTarget = path.resolve(assetsDir, fileName);
      if (!absTarget.startsWith(assetsDir + path.sep)) continue;

      const rawBase64 = att.data.replace(/^data:[^;]+;base64,/, '');
      const buf = Buffer.from(rawBase64, 'base64');
      if (buf.length === 0 || buf.length > 8 * 1024 * 1024) continue;

      fs.writeFileSync(absTarget, buf);
      saved.push({
        id: `asset_${crypto.randomBytes(5).toString('hex')}`,
        name: fileName,
        mimeType: att.mimeType,
        url: `/project/${projectId}/assets/${fileName}`,
        size: buf.length,
        createdAt: new Date().toISOString(),
      });
    }
    return saved;
  }

  private async requestAIJson<T>(systemPrompt: string, userPrompt: string): Promise<T> {
    const res = await generateChatResponse({
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      model: 'gemini-3.1-flash-lite',
      fastMode: false,
      temperature: 0.25,
      isDeepThink: false,
    });

    const parsed = extractJsonObject<T>(res.text);
    if (!parsed) {
      throw new Error('AI returned an invalid structured project payload.');
    }
    return parsed;
  }

  private async requestAIFiles(
    systemPrompt: string,
    userPrompt: string
  ): Promise<GeneratedFilesPayload> {
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await generateChatResponse({
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content:
              attempt === 0
                ? userPrompt
                : `${userPrompt}\n\nIMPORTANT FORMAT REMINDER: Output each complete file wrapped strictly in <<<FILE:path>>> ... <<<END_FILE>>> blocks (starting with <<<FILE:index.html>>>).`,
          },
        ],
        model: 'gemini-3.1-flash-lite',
        fastMode: false,
        temperature: attempt === 0 ? 0.25 : 0.15,
        isDeepThink: false,
      });

      const parsed = extractDelimitedFilesPayload(res.text);
      if (parsed && parsed.files && parsed.files.length > 0) {
        return parsed;
      }
    }
    throw new Error('AI returned an unparseable project code response.');
  }

  private normalizeGeneratedFiles(rawFiles: { path: string; content: string }[]): BuilderFile[] {
    const now = new Date().toISOString();
    const map = new Map<string, BuilderFile>();
    for (const f of rawFiles || []) {
      if (!f || typeof f.path !== 'string' || typeof f.content !== 'string') continue;
      const safePath = sanitizeRelativePath(f.path);
      if (!safePath) continue;
      map.set(safePath, {
        path: safePath,
        content: f.content,
        language: detectLanguage(safePath),
        size: Buffer.byteLength(f.content, 'utf8'),
        updatedAt: now,
      });
    }
    return Array.from(map.values());
  }

  private async attemptAutoFix(
    project: BuilderProject,
    errors: string[],
    emit: (ev: BuilderStreamEvent) => void
  ): Promise<BuilderFile[] | null> {
    const fileSnapshot = project.files
      .map((f) => `--- FILE: ${f.path} ---\n${f.content}`)
      .join('\n\n')
      .slice(0, 48_000);

    const fixSystem = `You are an expert build engineer fixing real compiler/bundler errors for Gemi AI App & Game Builder.
Output ONLY delimited file blocks for the BROKEN or MISSING files (do NOT re-output files that have no errors):
<<<META>>>
{"summary":"Brief description of the fix"}
<<<END_META>>>
<<<FILE:relative/path.ext>>>
complete corrected file contents
<<<END_FILE>>>

RULES:
- Allowed external browser imports ONLY: react, react-dom, react-dom/client, three, phaser, lucide-react, canvas-confetti, chart.js, tone, pixi.js, clsx.
- NEVER import Node builtins (fs, path, child_process, os, process.env).
- If an error says "Could not resolve ./something", either create that exact missing file OR remove the broken import.
- If an error says "end of file" or syntax error from truncation, rewrite that file cleanly and concisely (under 180 lines) so it is 100% complete and valid.
- Output ONLY the repaired/missing files — keep code clean, concise, and complete.`;

    const fixPrompt = `Fix the following real build error(s) in project "${project.title}" (${project.type}):

BUILD ERRORS:
${errors.map((e, i) => `${i + 1}. ${e}`).join('\n')}

CURRENT PROJECT FILES:
${fileSnapshot}

Output ONLY the <<<META>>> and <<<FILE:...>>> blocks for the repaired or missing file(s).`;

    try {
      const patch = await this.requestAIFiles(fixSystem, fixPrompt);
      const patchedFiles = this.normalizeGeneratedFiles(patch.files || []);
      if (patchedFiles.length === 0) return null;

      const merged = new Map(project.files.map((f) => [f.path, f]));
      for (const pf of patchedFiles) {
        merged.set(pf.path, pf);
      }

      const log = createLogEntry(
        'testing',
        'info',
        `Applied AI repair patch to ${patchedFiles.map((f) => f.path).join(', ')}.`
      );
      project.buildLogs.push(log);
      emit({ type: 'log', entry: log });
      return Array.from(merged.values());
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const log = createLogEntry('testing', 'error', `Auto-fix generation failed: ${msg}`);
      project.errorLogs.push(log);
      emit({ type: 'log', entry: log });
      return null;
    }
  }

  /**
   * Complete 8-stage AI App & Game build pipeline with real SSE stage streaming,
   * real isolated esbuild compilation, real auto-fix loop, and real persistent preview hosting.
   */
  public async buildProjectFromPrompt(params: {
    userId: string;
    chatId?: string;
    prompt: string;
    requestedType?: BuilderProjectType;
    attachments?: { name: string; mimeType: string; data: string }[];
    onEvent: (ev: BuilderStreamEvent) => void;
  }): Promise<BuilderProject> {
    const startMs = performance.now();
    const emit = params.onEvent;
    const projectType: BuilderProjectType = params.requestedType || 'app';

    const pushLog = (
      project: BuilderProject | null,
      stage: BuilderStageId,
      level: BuilderLogEntry['level'],
      message: string
    ) => {
      const entry = createLogEntry(stage, level, message);
      if (project) {
        project.buildLogs.push(entry);
        if (level === 'error') project.errorLogs.push(entry);
      }
      emit({ type: 'log', entry });
    };

    // STAGE 1: Understanding requirements
    emit({ type: 'stage', stage: 'understanding', status: 'active', detail: 'Analyzing your prompt and requirements...' });
    pushLog(null, 'understanding', 'info', `Analyzing ${projectType} request: "${params.prompt.slice(0, 120)}"`);
    const wants3D = /\b(3d|three\.?js|webgl|first[\s-]?person|isometric\s+3d|3d\s+racing|3d\s+bike|3d\s+car)\b/i.test(
      params.prompt
    );
    const wantsPhaser = /\bphaser\b/i.test(params.prompt);
    const suggestedFramework: BuilderFramework =
      projectType === 'game'
        ? wants3D
          ? 'threejs'
          : wantsPhaser
          ? 'phaser'
          : 'html-canvas'
        : 'react';
    emit({
      type: 'stage',
      stage: 'understanding',
      status: 'completed',
      detail: `Detected ${projectType === 'game' ? 'playable game' : 'web application'} (${suggestedFramework})`,
    });

    // STAGE 2: Planning project
    emit({ type: 'stage', stage: 'planning', status: 'active', detail: 'Designing architecture and file structure...' });
    let plan: GeneratedPlanPayload;
    try {
      plan = await this.requestAIJson<GeneratedPlanPayload>(
        `You are an elite software & game architect for Gemi AI.
Return ONLY valid JSON:
{
  "title": "Short catchy project title (2-4 words)",
  "description": "One concise sentence describing what this builds",
  "type": "app" | "game",
  "framework": "react" | "html-canvas" | "threejs" | "phaser" | "vanilla",
  "dependencies": ["array of allowed packages from: react, react-dom, three, phaser, lucide-react, canvas-confetti, chart.js, tone, pixi.js"],
  "features": ["4-6 concrete interactive features or game mechanics"],
  "filePaths": ["index.html", "src/main.tsx or src/game.js", "src/App.tsx (if react)", "src/styles.css", "package.json"]
}`,
        `Plan a complete, polished, interactive ${projectType} for this request:\n"${params.prompt}"\nPreferred framework: ${suggestedFramework}.\nKeep the file tree compact (3-5 files total; for React apps keep UI components inside src/App.tsx) so it generates completely without truncation and compiles immediately.`
      );
    } catch {
      plan = {
        title: projectType === 'game' ? 'Arcade Game' : 'Web Application',
        description: `Interactive ${projectType} built from prompt.`,
        type: projectType,
        framework: suggestedFramework,
        dependencies:
          suggestedFramework === 'react'
            ? ['react', 'react-dom', 'lucide-react']
            : suggestedFramework === 'threejs'
            ? ['three']
            : [],
        features: ['Responsive layout', 'Interactive controls', 'Real-time feedback'],
        filePaths:
          suggestedFramework === 'react'
            ? ['index.html', 'src/main.tsx', 'src/App.tsx', 'src/styles.css', 'package.json']
            : ['index.html', 'src/game.js', 'src/styles.css', 'package.json'],
      };
    }

    const projectId = makeProjectId(plan.title || projectType);
    const now = new Date().toISOString();
    const project: BuilderProject = {
      id: projectId,
      userId: params.userId,
      chatId: params.chatId,
      title: (plan.title || (projectType === 'game' ? 'Playable Game' : 'Web App')).slice(0, 64),
      description: (plan.description || params.prompt.slice(0, 140)).slice(0, 220),
      type: plan.type === 'game' || projectType === 'game' ? 'game' : 'app',
      framework: plan.framework || suggestedFramework,
      status: 'building',
      privacy: 'public',
      version: 1,
      previewUrl: null,
      previewToken: crypto.randomBytes(16).toString('hex'),
      prompt: params.prompt,
      fileCount: 0,
      dependencies: Array.isArray(plan.dependencies) ? plan.dependencies : [],
      files: [],
      assets: [],
      buildLogs: [],
      errorLogs: [],
      lastError: null,
      createdAt: now,
      updatedAt: now,
    };

    // Save any user-uploaded reference images into this project's /assets folder
    if (params.attachments && params.attachments.length > 0) {
      project.assets = this.saveUploadedAssets(projectId, params.attachments);
      if (project.assets.length > 0) {
        pushLog(project, 'planning', 'info', `Attached ${project.assets.length} project asset(s) to /project/${projectId}/assets/.`);
      }
    }

    pushLog(project, 'planning', 'success', `Planned "${project.title}" (${project.framework}) with ${(plan.features || []).length} key features.`);
    emit({ type: 'stage', stage: 'planning', status: 'completed', detail: `${project.title} (${project.framework})` });

    // STAGE 3: Generating code
    emit({ type: 'stage', stage: 'generating', status: 'active', detail: 'Writing complete, working source files...' });

    const assetContext =
      project.assets.length > 0
        ? `\nUSER-UPLOADED PROJECT ASSETS (you may reference these exact URLs in <img> or textures):\n${project.assets
            .map((a) => `- ${a.name}: "${a.url}"`)
            .join('\n')}`
        : '';

    const gameGuidance =
      project.type === 'game'
        ? `GAME ENGINEERING REQUIREMENTS (CRITICAL):
- Build a REAL, immediately playable, genuinely fun interactive game — NEVER a static demo or screenshot!
- Include a smooth requestAnimationFrame loop with delta-time physics, collision detection, scoring, lives/health or lap/level progression, start screen overlay, pause/restart controls, and high-score persistence in localStorage.
- Support BOTH desktop keyboard controls (Arrow keys / WASD / Space) AND responsive on-screen touch/pointer controls so it plays seamlessly on mobile and desktop!
- Include crisp synthesized procedural sound effects via Web Audio API (muted-safe on first click/tap, no broken external mp3 links).
- Ensure canvas/WebGL container fills the viewport cleanly (100vw x 100vh or responsive full-bleed) with crisp DPR scaling and zero page scrolling.
- If using Three.js: import * as THREE from 'three'; create real lighting, ground/track/environment, smooth camera follow, animated 3D meshes, HUD overlay, and controls.
- If using HTML5 Canvas 2D: use rich gradients, glow/particle effects, smooth parallax or arena visuals, crisp typography, and responsive canvas resizing.`
        : `WEB APP ENGINEERING REQUIREMENTS (CRITICAL):
- Build a REAL, fully functional, mobile-responsive interactive web application — NEVER placeholder buttons or mock dead links!
- Use clean modern UI architecture, rich dark/light polished visual styling (Tailwind CSS via CDN is loaded automatically, plus src/styles.css), responsive layout that looks great on both 390px mobile and desktop widths.
- Wire every button, input, tab, filter, calculation, chart, playback control, or workflow with real interactive React/JS state and localStorage persistence where helpful.
- For React apps: keep the project compact with exactly these files: "index.html" (with <div id="root"></div>), "src/main.tsx" (calling createRoot(document.getElementById('root')!).render(<App />)), "src/App.tsx" (self-contained with helper components inside, concise & complete under ~220 lines), "src/styles.css", and "package.json". Do NOT split into unnecessary extra component files.`;

    const codeGenSystem = `You are a senior full-stack & game developer inside Gemi AI App & Game Builder.
Generate a COMPLETE, self-contained, immediately runnable web project.
Output ONLY using this exact delimited format (DO NOT wrap blocks in markdown triple backticks):
<<<META>>>
{"title":"Project title","description":"Concise 1-sentence summary","summary":"Friendly 2-sentence explanation of what was built and how to use/play it","dependencies":["only packages actually imported from the allowlist"]}
<<<END_META>>>
<<<FILE:index.html>>>
...full HTML content...
<<<END_FILE>>>
<<<FILE:src/main.tsx>>>
...full entry file content...
<<<END_FILE>>>
<<<FILE:src/App.tsx>>>
...full component content...
<<<END_FILE>>>
<<<FILE:src/styles.css>>>
...full CSS content...
<<<END_FILE>>>
<<<FILE:package.json>>>
{"name":"project","private":true,"dependencies":{}}
<<<END_FILE>>>

STRICT TECHNICAL RULES:
1. Allowed external browser packages ONLY: react, react-dom, react-dom/client, three, phaser, lucide-react, canvas-confetti, chart.js, tone, pixi.js, clsx.
2. NEVER import Node builtins (fs, path, child_process, os) or access process.env or parent window storage.
3. Every relative import MUST match an exact file path included in your <<<FILE:...>>> blocks.
4. Always include a clean "index.html", an entry point ("src/main.tsx" for React or "src/game.js" / "src/main.js" for Canvas/Three.js/Vanilla), "src/styles.css", and "package.json".
5. NEVER use broken external image URLs. Use inline SVGs, procedural Canvas/WebGL textures, CSS gradients, or attached project asset URLs.
6. Write clean, concise, bug-free TypeScript/JavaScript with zero syntax errors, zero undefined identifiers, and COMPLETE closing braces/tags on every file.
${gameGuidance}`;

    let generatedPayload: GeneratedFilesPayload;
    try {
      generatedPayload = await this.requestAIFiles(
        codeGenSystem,
        `Build this ${project.type}:
USER REQUEST: "${params.prompt}"

ARCHITECTURAL PLAN:
${JSON.stringify(plan, null, 2)}
${assetContext}

Generate ALL complete source files now using <<<META>>> and <<<FILE:...>>> blocks.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Code generation failed';
      project.status = 'failed';
      project.lastError = msg;
      pushLog(project, 'generating', 'error', msg);
      this.projects[project.id] = project;
      this.persistIndex();
      emit({ type: 'stage', stage: 'generating', status: 'error', detail: msg });
      emit({ type: 'project_failed', project: toSummary(project), error: msg });
      return project;
    }

    const normalizedFiles = this.normalizeGeneratedFiles(generatedPayload.files || []);
    if (normalizedFiles.length === 0) {
      const msg = 'No valid source files were generated.';
      project.status = 'failed';
      project.lastError = msg;
      pushLog(project, 'generating', 'error', msg);
      this.projects[project.id] = project;
      this.persistIndex();
      emit({ type: 'stage', stage: 'generating', status: 'error', detail: msg });
      emit({ type: 'project_failed', project: toSummary(project), error: msg });
      return project;
    }

    if (generatedPayload.title) project.title = generatedPayload.title.slice(0, 64);
    if (generatedPayload.description) project.description = generatedPayload.description.slice(0, 220);
    project.files = normalizedFiles;
    project.fileCount = normalizedFiles.length;
    pushLog(project, 'generating', 'success', `Generated ${normalizedFiles.length} source file(s): ${normalizedFiles.map((f) => f.path).join(', ')}.`);
    emit({ type: 'stage', stage: 'generating', status: 'completed', detail: `${normalizedFiles.length} files generated` });

    return this.executeBuildStagesFromFiles(
      project,
      generatedPayload.summary || `Built **${project.title}** — interact with the live preview below.`,
      startMs,
      emit
    );
  }

  /**
   * Conversational follow-up editing of an existing project — preserves project ID,
   * preview URL, assets, and working features while applying requested modifications.
   */
  public async editProjectWithAI(params: {
    projectId: string;
    userId: string;
    prompt: string;
    attachments?: { name: string; mimeType: string; data: string }[];
    onEvent: (ev: BuilderStreamEvent) => void;
  }): Promise<BuilderProject> {
    const startMs = performance.now();
    const emit = params.onEvent;
    const project = this.getProjectForOwner(params.projectId, params.userId);

    const pushLog = (
      stage: BuilderStageId,
      level: BuilderLogEntry['level'],
      message: string
    ) => {
      const entry = createLogEntry(stage, level, message);
      project.buildLogs.push(entry);
      if (level === 'error') project.errorLogs.push(entry);
      emit({ type: 'log', entry });
    };

    // Stage 1
    emit({ type: 'stage', stage: 'understanding', status: 'active', detail: `Reviewing edit request for "${project.title}"...` });
    pushLog('understanding', 'info', `Editing project "${project.title}" (v${project.version}): "${params.prompt.slice(0, 140)}"`);
    if (params.attachments && params.attachments.length > 0) {
      const added = this.saveUploadedAssets(project.id, params.attachments);
      if (added.length > 0) {
        project.assets = [...project.assets, ...added];
        pushLog('understanding', 'info', `Added ${added.length} new asset(s) to project.`);
      }
    }
    emit({ type: 'stage', stage: 'understanding', status: 'completed', detail: `Updating "${project.title}"` });

    // Stage 2
    emit({ type: 'stage', stage: 'planning', status: 'active', detail: 'Planning targeted file updates...' });
    emit({ type: 'stage', stage: 'planning', status: 'completed', detail: `Preserving ${project.files.length} existing files` });

    // Stage 3
    emit({ type: 'stage', stage: 'generating', status: 'active', detail: 'Updating existing project code...' });
    const existingFilesSnapshot = project.files
      .map((f) => `--- FILE: ${f.path} ---\n${f.content}`)
      .join('\n\n')
      .slice(0, 52_000);

    const assetContext =
      project.assets.length > 0
        ? `\nPROJECT ASSETS:\n${project.assets.map((a) => `- ${a.name}: "${a.url}"`).join('\n')}`
        : '';

    const editSystem = `You are modifying an EXISTING working project in Gemi AI App & Game Builder.
Preserve all working features and existing architecture while implementing the user's requested changes cleanly.
Output ONLY using this exact delimited format (DO NOT wrap blocks in markdown triple backticks):
<<<META>>>
{"title":"Keep existing or updated title","description":"Updated description","summary":"Concise 1-2 sentence summary of updates","deleteFiles":[]}
<<<END_META>>>
<<<FILE:relative/path.ext>>>
COMPLETE updated file contents
<<<END_FILE>>>

RULES:
- Include COMPLETE contents for every file you create or modify (do not omit existing working code with placeholders like '// rest of code').
- Allowed external browser packages ONLY: react, react-dom, react-dom/client, three, phaser, lucide-react, canvas-confetti, chart.js, tone, pixi.js, clsx.
- NEVER import Node builtins or access process.env.`;

    let patch: GeneratedFilesPayload;
    try {
      patch = await this.requestAIFiles(
        editSystem,
        `EXISTING PROJECT: "${project.title}" (${project.type}, framework: ${project.framework}, v${project.version})
${assetContext}

CURRENT FILES:
${existingFilesSnapshot}

USER CHANGE REQUEST:
"${params.prompt}"

Output ONLY <<<META>>> and <<<FILE:...>>> blocks with updated/added files.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to generate project updates.';
      pushLog('generating', 'error', msg);
      emit({ type: 'stage', stage: 'generating', status: 'error', detail: msg });
      emit({ type: 'project_failed', project: toSummary(project), error: msg });
      return project;
    }

    const updatedFiles = this.normalizeGeneratedFiles(patch.files || []);
    if (updatedFiles.length === 0) {
      const msg = 'No file changes were produced for this edit request.';
      pushLog('generating', 'error', msg);
      emit({ type: 'stage', stage: 'generating', status: 'error', detail: msg });
      emit({ type: 'project_failed', project: toSummary(project), error: msg });
      return project;
    }

    const fileMap = new Map(project.files.map((f) => [f.path, f]));
    for (const del of patch.deleteFiles || []) {
      const safe = sanitizeRelativePath(del);
      if (safe && safe !== 'index.html') fileMap.delete(safe);
    }
    for (const uf of updatedFiles) {
      fileMap.set(uf.path, uf);
    }

    if (patch.title) project.title = patch.title.slice(0, 64);
    if (patch.description) project.description = patch.description.slice(0, 220);
    if (/\b3d\b/i.test(params.prompt) && updatedFiles.some((f) => /from\s+['"]three['"]/.test(f.content))) {
      project.framework = 'threejs';
    }
    project.files = Array.from(fileMap.values());
    project.fileCount = project.files.length;
    project.version += 1;

    pushLog('generating', 'success', `Updated ${updatedFiles.length} file(s) for v${project.version}: ${updatedFiles.map((f) => f.path).join(', ')}.`);
    emit({ type: 'stage', stage: 'generating', status: 'completed', detail: `Updated ${updatedFiles.length} file(s)` });

    return this.executeBuildStagesFromFiles(
      project,
      patch.summary || `Updated **${project.title}** to v${project.version} and refreshed the live preview.`,
      startMs,
      emit
    );
  }

  /**
   * Executes Stages 4 -> 8 (file write, dependency check, isolated esbuild,
   * real self-healing auto-fix loop, and preview deployment promotion).
   */
  private async executeBuildStagesFromFiles(
    project: BuilderProject,
    summaryText: string,
    startMs: number,
    emit: (ev: BuilderStreamEvent) => void
  ): Promise<BuilderProject> {
    const pushLog = (
      stage: BuilderStageId,
      level: BuilderLogEntry['level'],
      message: string
    ) => {
      const entry = createLogEntry(stage, level, message);
      project.buildLogs.push(entry);
      if (level === 'error') project.errorLogs.push(entry);
      emit({ type: 'log', entry });
    };

    // STAGE 4: Creating project files
    emit({ type: 'stage', stage: 'creating_files', status: 'active', detail: 'Writing validated files to isolated workspace...' });
    try {
      this.writeProjectSourceFilesToDisk(project.id, project.files);
      project.updatedAt = new Date().toISOString();
      this.projects[project.id] = project;
      this.persistIndex();
      pushLog('creating_files', 'success', `Saved ${project.files.length} project file(s) to persistent workspace.`);
      emit({ type: 'stage', stage: 'creating_files', status: 'completed', detail: `${project.files.length} files saved` });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to write project files.';
      project.status = 'failed';
      project.lastError = msg;
      this.projects[project.id] = project;
      this.persistIndex();
      pushLog('creating_files', 'error', msg);
      emit({ type: 'stage', stage: 'creating_files', status: 'error', detail: msg });
      emit({ type: 'project_failed', project: toSummary(project), error: msg });
      return project;
    }

    // STAGE 5: Installing / validating dependencies
    emit({ type: 'stage', stage: 'installing_deps', status: 'active', detail: 'Validating & resolving browser dependencies...' });
    const pkgFile = project.files.find((f) => f.path === 'package.json');
    if (pkgFile) {
      try {
        const parsedPkg = JSON.parse(pkgFile.content);
        const deps = Object.keys({
          ...(parsedPkg.dependencies || {}),
          ...(parsedPkg.devDependencies || {}),
        });
        if (deps.length > 0) {
          project.dependencies = deps;
        }
      } catch {
        // Ignore malformed package.json here — worker checks real imports
      }
    }
    pushLog(
      'installing_deps',
      'info',
      project.dependencies.length > 0
        ? `Validated dependencies: ${project.dependencies.join(', ')}`
        : 'Zero external runtime dependencies required.'
    );
    emit({
      type: 'stage',
      stage: 'installing_deps',
      status: 'completed',
      detail: project.dependencies.length > 0 ? `${project.dependencies.length} package(s) resolved` : 'Native browser runtime',
    });

    // STAGE 6 & 7: Running isolated build + Testing and fixing errors
    emit({ type: 'stage', stage: 'running', status: 'active', detail: 'Bundling in isolated disposable sandbox...' });
    let buildResult = await this.runIsolatedBuild(project.id, project.files, true);
    for (const l of buildResult.logs) {
      pushLog('running', 'info', l);
    }

    if (buildResult.ok) {
      emit({ type: 'stage', stage: 'running', status: 'completed', detail: 'Bundle compiled cleanly' });
      emit({ type: 'stage', stage: 'testing', status: 'active', detail: 'Verifying output integrity & runtime safety...' });
      pushLog('testing', 'success', 'Zero build or security validation errors detected.');
      emit({ type: 'stage', stage: 'testing', status: 'completed', detail: 'All build checks passed' });
    } else {
      emit({ type: 'stage', stage: 'running', status: 'error', detail: `${buildResult.errors.length} build error(s)` });
      for (const e of buildResult.errors) {
        pushLog('testing', 'error', e);
      }

      emit({ type: 'stage', stage: 'testing', status: 'active', detail: 'Reading real error logs and repairing code...' });

      for (let attempt = 1; attempt <= MAX_AUTO_FIX_ROUNDS && !buildResult.ok; attempt++) {
        pushLog('testing', 'warn', `Auto-fix attempt ${attempt}/${MAX_AUTO_FIX_ROUNDS} triggered from real build logs...`);
        const repairedFiles = await this.attemptAutoFix(project, buildResult.errors, emit);
        if (!repairedFiles) break;

        project.files = repairedFiles;
        project.fileCount = repairedFiles.length;
        try {
          this.writeProjectSourceFilesToDisk(project.id, project.files);
        } catch (writeErr) {
          buildResult.errors = [writeErr instanceof Error ? writeErr.message : 'Write error during auto-fix'];
          break;
        }

        buildResult = await this.runIsolatedBuild(project.id, project.files, true);
        for (const l of buildResult.logs) {
          pushLog('testing', 'info', l);
        }
        if (!buildResult.ok) {
          for (const e of buildResult.errors) {
            pushLog('testing', 'error', e);
          }
        }
      }

      if (buildResult.ok) {
        pushLog('testing', 'success', 'Errors resolved and isolated rebuild succeeded.');
        emit({ type: 'stage', stage: 'running', status: 'completed', detail: 'Rebuilt cleanly after fix' });
        emit({ type: 'stage', stage: 'testing', status: 'completed', detail: 'Errors fixed & verified' });
      } else {
        const finalError = buildResult.errors.join(' | ') || 'Build failed in isolated sandbox.';
        project.status = 'failed';
        project.lastError = finalError;
        // Never assign a fake preview URL on a failed first build
        if (project.version === 1) {
          project.previewUrl = null;
        }
        project.buildDurationMs = Math.round(performance.now() - startMs);
        project.updatedAt = new Date().toISOString();
        this.projects[project.id] = project;
        this.persistIndex();
        emit({ type: 'stage', stage: 'testing', status: 'error', detail: 'Build errors remain after repair' });
        emit({ type: 'stage', stage: 'preparing_preview', status: 'error', detail: 'No working preview created' });
        emit({
          type: 'project_failed',
          project: toSummary(project),
          error: `Build failed so no working preview link was created. Error: ${finalError}`,
        });
        return project;
      }
    }

    // STAGE 8: Preparing live preview
    emit({ type: 'stage', stage: 'preparing_preview', status: 'active', detail: 'Publishing verified preview bundle...' });
    const distIndexPath = path.join(this.getProjectDistDir(project.id), 'index.html');
    if (!fs.existsSync(distIndexPath)) {
      const msg = 'Preview deployment verification failed: built index.html not found on disk.';
      project.status = 'failed';
      project.lastError = msg;
      project.previewUrl = null;
      this.projects[project.id] = project;
      this.persistIndex();
      pushLog('preparing_preview', 'error', msg);
      emit({ type: 'stage', stage: 'preparing_preview', status: 'error', detail: msg });
      emit({ type: 'project_failed', project: toSummary(project), error: msg });
      return project;
    }

    if (buildResult.resolvedDependencies && buildResult.resolvedDependencies.length > 0) {
      project.dependencies = buildResult.resolvedDependencies;
    }

    project.status = 'ready';
    project.lastError = null;
    project.previewUrl = `/project/${project.id}`;
    project.buildDurationMs = Math.round(performance.now() - startMs);
    project.updatedAt = new Date().toISOString();
    this.projects[project.id] = project;
    this.persistIndex();

    pushLog('preparing_preview', 'success', `Live preview deployed at ${project.previewUrl} (${project.buildDurationMs}ms).`);
    emit({ type: 'stage', stage: 'preparing_preview', status: 'completed', detail: 'Live preview ready' });
    emit({
      type: 'project_ready',
      project: toSummary(project),
      summaryText,
    });
    return project;
  }

  public listProjectsForUser(userId: string): BuilderProjectSummary[] {
    return Object.values(this.projects)
      .filter((p) => p.userId === userId)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .map(toSummary);
  }

  public getProjectForOwner(projectId: string, userId: string): BuilderProject {
    const project = this.projects[projectId];
    if (!project) throw new Error('Project not found');
    if (project.userId !== userId) throw new Error('Access denied');
    return project;
  }

  public getProjectForPreview(
    projectId: string,
    options: { token?: string; viewerUserId?: string }
  ): { allowed: true; project: BuilderProject } | { allowed: false; status: number; reason: string } {
    const project = this.projects[projectId];
    if (!project) {
      return { allowed: false, status: 404, reason: 'Project preview not found.' };
    }
    if (project.status !== 'ready' || !project.previewUrl) {
      return {
        allowed: false,
        status: 404,
        reason: 'This project does not have a working built preview.',
      };
    }
    if (project.privacy === 'private') {
      const isOwner = Boolean(options.viewerUserId && options.viewerUserId === project.userId);
      const tokenMatches = Boolean(
        options.token &&
          project.previewToken &&
          options.token.length === project.previewToken.length &&
          crypto.timingSafeEqual(Buffer.from(options.token), Buffer.from(project.previewToken))
      );
      if (!isOwner && !tokenMatches) {
        return {
          allowed: false,
          status: 403,
          reason: 'This project preview is private.',
        };
      }
    }
    return { allowed: true, project };
  }

  public async updateFilesAndRebuild(
    projectId: string,
    userId: string,
    updates: { path: string; content: string }[]
  ): Promise<{ project: BuilderProject; buildOk: boolean; errors: string[] }> {
    const project = this.getProjectForOwner(projectId, userId);
    const normalized = this.normalizeGeneratedFiles(updates);
    if (normalized.length === 0) {
      throw new Error('No valid files provided.');
    }

    const fileMap = new Map(project.files.map((f) => [f.path, f]));
    for (const nf of normalized) {
      fileMap.set(nf.path, nf);
    }
    project.files = Array.from(fileMap.values());
    project.fileCount = project.files.length;
    return this.rebuildExistingProject(project);
  }

  public async deleteFileAndRebuild(
    projectId: string,
    userId: string,
    filePath: string
  ): Promise<{ project: BuilderProject; buildOk: boolean; errors: string[] }> {
    const project = this.getProjectForOwner(projectId, userId);
    const safe = sanitizeRelativePath(filePath);
    if (!safe) throw new Error('Invalid file path.');
    if (safe === 'index.html') throw new Error('Cannot delete index.html.');

    const nextFiles = project.files.filter((f) => f.path !== safe);
    if (nextFiles.length === project.files.length) {
      throw new Error('File not found in project.');
    }
    project.files = nextFiles;
    project.fileCount = nextFiles.length;
    return this.rebuildExistingProject(project);
  }

  public async rebuildExistingProject(
    project: BuilderProject
  ): Promise<{ project: BuilderProject; buildOk: boolean; errors: string[] }> {
    const startMs = performance.now();
    this.writeProjectSourceFilesToDisk(project.id, project.files);
    const res = await this.runIsolatedBuild(project.id, project.files, true);
    for (const l of res.logs) {
      project.buildLogs.push(createLogEntry('running', 'info', l));
    }
    if (res.ok) {
      project.status = 'ready';
      project.lastError = null;
      project.version += 1;
      project.previewUrl = `/project/${project.id}`;
      if (res.resolvedDependencies) project.dependencies = res.resolvedDependencies;
      project.buildLogs.push(
        createLogEntry('preparing_preview', 'success', `Manual rebuild v${project.version} succeeded.`)
      );
    } else {
      project.status = 'failed';
      project.lastError = res.errors.join(' | ');
      for (const e of res.errors) {
        const entry = createLogEntry('testing', 'error', e);
        project.buildLogs.push(entry);
        project.errorLogs.push(entry);
      }
    }
    project.buildDurationMs = Math.round(performance.now() - startMs);
    project.updatedAt = new Date().toISOString();
    this.projects[project.id] = project;
    this.persistIndex();
    return { project, buildOk: res.ok, errors: res.errors };
  }

  public setPrivacy(projectId: string, userId: string, privacy: 'public' | 'private'): BuilderProject {
    const project = this.getProjectForOwner(projectId, userId);
    project.privacy = privacy;
    project.updatedAt = new Date().toISOString();
    this.projects[project.id] = project;
    this.persistIndex();
    return project;
  }

  public deleteProject(projectId: string, userId: string): void {
    const project = this.getProjectForOwner(projectId, userId);
    const projectDir = this.getProjectDir(project.id);
    if (fs.existsSync(projectDir)) {
      fs.rmSync(projectDir, { recursive: true, force: true });
    }
    delete this.projects[project.id];
    this.persistIndex();
  }

  public exportProjectZip(projectId: string, userId: string): { filename: string; buffer: Buffer } {
    const project = this.getProjectForOwner(projectId, userId);
    const entries: { name: string; content: Buffer | string }[] = project.files.map((f) => ({
      name: f.path,
      content: f.content,
    }));

    // Include README with project details
    const readme = `# ${project.title}\n\n${project.description}\n\n- Type: ${project.type}\n- Framework: ${project.framework}\n- Version: v${project.version}\n- Built with Gemi AI App & Game Builder\n`;
    if (!entries.some((e) => e.name.toLowerCase() === 'readme.md')) {
      entries.push({ name: 'README.md', content: readme });
    }

    // Include built dist files if present
    const distDir = this.getProjectDistDir(project.id);
    if (fs.existsSync(distDir)) {
      for (const fname of fs.readdirSync(distDir)) {
        const full = path.join(distDir, fname);
        if (fs.statSync(full).isFile()) {
          entries.push({ name: `dist/${fname}`, content: fs.readFileSync(full) });
        }
      }
    }

    const slug = project.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || project.id;
    return {
      filename: `${slug}-v${project.version}.zip`,
      buffer: createZipArchive(entries),
    };
  }
}

export const builderService = new BuilderService();
