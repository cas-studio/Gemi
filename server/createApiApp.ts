import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import apiRouter from './apiRouter.ts';
import { builderService } from './builderService.ts';
import { storage } from './storage.ts';

const PREVIEW_CSP = [
  "default-src 'self' https://esm.sh https://cdn.tailwindcss.com https://fonts.googleapis.com https://fonts.gstatic.com data: blob:",
  "script-src 'self' 'unsafe-inline' https://esm.sh https://cdn.tailwindcss.com blob:",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.tailwindcss.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com",
  "media-src 'self' data: blob:",
  "connect-src 'self' https://esm.sh",
  "object-src 'none'",
  "base-uri 'self'",
].join('; ');

const MIME_BY_EXT: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
};

function resolvePreviewViewer(req: express.Request): { token?: string; viewerUserId?: string } {
  const queryToken = typeof req.query.token === 'string' ? req.query.token.trim() : undefined;
  const authHeader = req.headers.authorization;
  let viewerUserId: string | undefined;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const sessionToken = authHeader.slice(7).trim();
    const user = storage.getUserBySession(sessionToken);
    if (user) viewerUserId = user.id;
  }
  return { token: queryToken, viewerUserId };
}

/**
 * Mounts all shared backend middleware, health checks, APK download handler,
 * /api router, and /project/:projectId hosted preview routes onto an Express app.
 * Shared between the standalone Node server (server.ts) and Netlify Functions.
 */
export function mountCoreApiAndPreviewRoutes(app: express.Express): void {
  app.use(express.json({ limit: '25mb' }));
  app.use(express.urlencoded({ extended: true, limit: '25mb' }));

  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  // APK Download middleware (runs before static assets)
  app.use((req, res, next) => {
    const reqUrl = req.url ? req.url.split('?')[0] : '';
    if (
      reqUrl === '/api/download/apk' ||
      reqUrl === '/api/download' ||
      reqUrl === '/download' ||
      reqUrl === '/download/apk' ||
      reqUrl === '/downloads/Gemi-AI.apk' ||
      reqUrl === '/downloads/apk'
    ) {
      const apkPath = path.resolve(process.cwd(), 'public', 'downloads', 'Gemi-AI.apk');
      if (fs.existsSync(apkPath)) {
        const stat = fs.statSync(apkPath);
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/vnd.android.package-archive');
        res.setHeader('Content-Disposition', 'attachment; filename="Gemi-AI.apk"');
        res.setHeader('Content-Length', String(stat.size));
        res.setHeader('Cache-Control', 'public, max-age=3600');
        fs.createReadStream(apkPath).pipe(res);
        return;
      }
    }
    next();
  });

  // API endpoints
  app.use('/api', apiRouter);
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  // Real hosted project preview routes (/project/:projectId and /project/:projectId/*)
  app.get('/project/:projectId', (req, res) => {
    const projectId = String(req.params.projectId || '').trim();
    if (!/^[a-zA-Z0-9_-]{4,64}$/.test(projectId)) {
      res.status(404).type('text/plain').send('Project preview not found.');
      return;
    }
    if (!req.path.endsWith('/')) {
      const qs = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
      res.redirect(302, `/project/${projectId}/${qs}`);
      return;
    }
    const access = builderService.getProjectForPreview(projectId, resolvePreviewViewer(req));
    if (!access.allowed && 'status' in access) {
      res.status(access.status).type('text/plain').send(access.reason);
      return;
    }
    const distDir = builderService.getProjectDistDir(projectId);
    const indexPath = path.resolve(distDir, 'index.html');
    if (!indexPath.startsWith(distDir + path.sep) || !fs.existsSync(indexPath)) {
      res.status(404).type('text/plain').send('Built preview bundle not found.');
      return;
    }
    res.setHeader('Content-Security-Policy', PREVIEW_CSP);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.type('text/html; charset=utf-8');
    res.sendFile(indexPath);
  });

  app.get('/project/:projectId/*', (req, res) => {
    const projectId = String(req.params.projectId || '').trim();
    if (!/^[a-zA-Z0-9_-]{4,64}$/.test(projectId)) {
      res.status(404).type('text/plain').send('Project preview not found.');
      return;
    }
    const access = builderService.getProjectForPreview(projectId, resolvePreviewViewer(req));
    if (!access.allowed && 'status' in access) {
      res.status(access.status).type('text/plain').send(access.reason);
      return;
    }

    const subPath = String((req.params as Record<string, string>)[0] || '').replace(/^\/+/, '');
    if (!subPath) {
      const distDir = builderService.getProjectDistDir(projectId);
      const indexPath = path.resolve(distDir, 'index.html');
      if (!indexPath.startsWith(distDir + path.sep) || !fs.existsSync(indexPath)) {
        res.status(404).type('text/plain').send('Built preview bundle not found.');
        return;
      }
      res.setHeader('Content-Security-Policy', PREVIEW_CSP);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.type('text/html; charset=utf-8');
      res.sendFile(indexPath);
      return;
    }

    // Serve project assets from /project/:projectId/assets/:file
    if (subPath.startsWith('assets/')) {
      const assetRel = subPath.slice('assets/'.length);
      const assetsDir = builderService.getProjectAssetsDir(projectId);
      const target = path.resolve(assetsDir, path.basename(assetRel));
      if (!target.startsWith(assetsDir + path.sep) || !fs.existsSync(target)) {
        res.status(404).type('text/plain').send('Asset not found.');
        return;
      }
      const ext = path.extname(target).toLowerCase();
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.type(MIME_BY_EXT[ext] || 'application/octet-stream');
      res.sendFile(target);
      return;
    }

    // Serve built dist artifacts (bundle.js, bundle.css, etc.)
    const distDir = builderService.getProjectDistDir(projectId);
    const target = path.resolve(distDir, path.basename(subPath));
    if (!target.startsWith(distDir + path.sep) || !fs.existsSync(target)) {
      res.status(404).type('text/plain').send('Preview file not found.');
      return;
    }
    const ext = path.extname(target).toLowerCase();
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.type(MIME_BY_EXT[ext] || 'application/octet-stream');
    res.sendFile(target);
  });
}

export function mountApiErrorHandler(app: express.Express): void {
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status =
      typeof err === 'object' &&
      err !== null &&
      'status' in err &&
      typeof (err as { status?: unknown }).status === 'number'
        ? (err as { status: number }).status
        : 500;
    const message =
      status < 500 && err instanceof Error && err.message
        ? err.message
        : 'An unexpected server error occurred. Please try again.';
    if (!res.headersSent) {
      res.status(status).json({ error: message });
    }
  });
}
