import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import zlib from 'node:zlib';
import { mountApiErrorHandler, mountCoreApiAndPreviewRoutes } from './server/createApiApp.ts';

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  mountCoreApiAndPreviewRoutes(app);

  const publicPath = path.resolve(process.cwd(), 'public');
  const distPath = path.resolve(process.cwd(), 'dist');

  function getRequestOrigin(req: express.Request): { origin: string; hostname: string } {
    const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    const proto = forwardedProto === 'http' || forwardedProto === 'https' ? forwardedProto : req.protocol || 'https';
    const forwardedHost = String(req.headers['x-forwarded-host'] || '')
      .split(',')[0]
      .trim();
    const host =
      forwardedHost ||
      req.get('host') ||
      'ais-pre-pz6ep4h7uze56jw2ps4x66-264013010481.asia-southeast1.run.app';
    const hostname = host.split(':')[0] || 'localhost';
    return { origin: `${proto}://${host}`, hostname };
  }

  function buildLlmsMarkdown(origin: string): string {
    return [
      '# Gemi AI',
      '',
      '> Fast, intelligent mobile-first AI assistant for conversation, coding, debugging, interactive quizzes, writing, and live voice interaction.',
      '',
      '## Public Pages',
      `- [Home & Chat Workspace](${origin}/): Main Gemi AI interactive mobile and desktop web workspace.`,
      `- [Agentic Resource Discovery](${origin}/.well-known/ard.json): ARD v0.91 manifest describing Gemi AI capabilities.`,
      `- [XML Sitemap](${origin}/sitemap.xml): Search engine sitemap for Gemi AI.`,
      '',
      '## Capabilities',
      '- Real-time streaming AI chat and Q&A',
      '- Interactive in-chat subject quizzes with instant feedback and explanations',
      '- Code writing, debugging, refactoring, and live HTML/JS preview',
      '- Voice dictation, customizable wake word, and interactive voice dialogue',
      '- Web search grounding and deep reasoning modes',
      '- Light and dark themes with mobile PWA support',
      '',
    ].join('\n');
  }

  // Explicit crawler & agentic discovery files with strict MIME types and valid absolute URLs
  app.get('/robots.txt', (req, res) => {
    const { origin } = getRequestOrigin(req);
    res.type('text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /api/',
        'Disallow: /data/',
        '',
        `Sitemap: ${origin}/sitemap.xml`,
        '',
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const { origin } = getRequestOrigin(req);
    res.type('application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        '  <url>',
        `    <loc>${origin}/</loc>`,
        '    <lastmod>2026-11-27</lastmod>',
        '    <changefreq>daily</changefreq>',
        '    <priority>1.0</priority>',
        '  </url>',
        '</urlset>',
        '',
      ].join('\n')
    );
  });

  app.get('/llms.txt', (req, res) => {
    const { origin } = getRequestOrigin(req);
    res.type('text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(buildLlmsMarkdown(origin));
  });

  app.get('/.well-known/ard.json', (req, res) => {
    const { origin, hostname } = getRequestOrigin(req);
    res.type('application/json; charset=utf-8');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.json({
      $schema: 'https://raw.githubusercontent.com/ards-project/ard-spec/main/spec/schemas/ard-entry.schema.json',
      entries: [
        {
          '@context': 'https://agenticresourcediscovery.org/context/v1',
          identifier: `urn:air:${hostname}:app:gemi-ai`,
          displayName: 'Gemi AI',
          type: 'text/html',
          description:
            'Fast mobile-first AI assistant for real-time streaming chat, coding, debugging, interactive subject quizzes, and live voice conversations.',
          version: '1.0.0',
          url: `${origin}/`,
          representativeQueries: [
            'Ask Gemi AI a coding or debugging question',
            'Generate an interactive subject quiz in chat',
            'Start a real-time voice dialogue with Gemi AI',
          ],
          tags: ['ai-assistant', 'chat', 'coding', 'quiz', 'voice'],
          updatedAt: '2026-11-27T00:00:00Z',
          trustManifest: {
            identity: origin,
            identityType: 'https',
          },
        },
      ],
    });
  });

  // Advertise ARD discovery via Link header and honor explicit agentic text/markdown requests
  app.use((req, res, next) => {
    if ((req.method === 'GET' || req.method === 'HEAD') && (req.path === '/' || req.path === '/index.html')) {
      res.setHeader('Link', '</.well-known/ard.json>; rel="ard"');
      const accept = String(req.headers.accept || '').toLowerCase();
      if (accept.includes('text/markdown') && !accept.includes('text/html')) {
        const { origin } = getRequestOrigin(req);
        const md = buildLlmsMarkdown(origin);
        res.type('text/markdown; charset=utf-8');
        res.setHeader('Vary', 'Accept');
        res.setHeader('x-markdown-tokens', String(Math.ceil(md.length / 4)));
        if (req.method === 'HEAD') {
          res.status(200).end();
        } else {
          res.send(md);
        }
        return;
      }
    }
    next();
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const COMPRESSIBLE_MIME: Record<string, string> = {
      '.html': 'text/html; charset=utf-8',
      '.js': 'application/javascript; charset=utf-8',
      '.mjs': 'application/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.svg': 'image/svg+xml; charset=utf-8',
      '.json': 'application/json; charset=utf-8',
      '.xml': 'application/xml; charset=utf-8',
      '.txt': 'text/plain; charset=utf-8',
    };

    interface CompressedEntry {
      raw: Buffer;
      br: Buffer;
      gzip: Buffer;
      contentType: string;
      etag: string;
    }

    const compressedAssetCache = new Map<string, CompressedEntry>();

    const tryServeCompressedFile = (
      req: express.Request,
      res: express.Response,
      filePath: string,
      cacheControl: string
    ): boolean => {
      const ext = path.extname(filePath).toLowerCase();
      const contentType = COMPRESSIBLE_MIME[ext];
      if (!contentType) return false;
      if (!fs.existsSync(filePath)) return false;
      const stat = fs.statSync(filePath);
      if (!stat.isFile()) return false;

      let entry = compressedAssetCache.get(filePath);
      if (!entry) {
        const raw = fs.readFileSync(filePath);
        const br = zlib.brotliCompressSync(raw, {
          params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 6 },
        });
        const gzip = zlib.gzipSync(raw, { level: 6 });
        const etag = `W/"${raw.length.toString(16)}-${Math.round(stat.mtimeMs).toString(16)}"`;
        entry = { raw, br, gzip, contentType, etag };
        compressedAssetCache.set(filePath, entry);
      }

      if (req.headers['if-none-match'] === entry.etag) {
        res.status(304).end();
        return true;
      }

      res.setHeader('Content-Type', entry.contentType);
      res.setHeader('Cache-Control', cacheControl);
      res.setHeader('ETag', entry.etag);
      res.setHeader('Vary', req.path === '/' ? 'Accept, Accept-Encoding' : 'Accept-Encoding');

      const acceptEncoding = String(req.headers['accept-encoding'] || '').toLowerCase();
      if (acceptEncoding.includes('br')) {
        res.setHeader('Content-Encoding', 'br');
        res.setHeader('Content-Length', String(entry.br.length));
        if (req.method === 'HEAD') {
          res.status(200).end();
        } else {
          res.status(200).end(entry.br);
        }
      } else if (acceptEncoding.includes('gzip')) {
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Content-Length', String(entry.gzip.length));
        if (req.method === 'HEAD') {
          res.status(200).end();
        } else {
          res.status(200).end(entry.gzip);
        }
      } else {
        res.setHeader('Content-Length', String(entry.raw.length));
        if (req.method === 'HEAD') {
          res.status(200).end();
        } else {
          res.status(200).end(entry.raw);
        }
      }
      return true;
    };

    app.use('/assets', (req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      const rel = String(req.path || '').replace(/^\/+/, '');
      const assetsRoot = path.resolve(distPath, 'assets');
      const target = path.resolve(assetsRoot, rel);
      if (
        rel &&
        target.startsWith(assetsRoot + path.sep) &&
        tryServeCompressedFile(req, res, target, 'public, max-age=31536000, immutable')
      ) {
        return;
      }
      next();
    });

    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      const reqPath = req.path === '/' ? '/index.html' : req.path;
      const rel = reqPath.replace(/^\/+/, '');
      if (rel) {
        const distTarget = path.resolve(distPath, rel);
        if (
          distTarget.startsWith(distPath + path.sep) &&
          tryServeCompressedFile(
            req,
            res,
            distTarget,
            reqPath === '/index.html' ? 'public, max-age=300' : 'public, max-age=86400'
          )
        ) {
          return;
        }
        const publicTarget = path.resolve(publicPath, rel);
        if (
          publicTarget.startsWith(publicPath + path.sep) &&
          tryServeCompressedFile(req, res, publicTarget, 'public, max-age=86400')
        ) {
          return;
        }
      }
      next();
    });

    app.use('/assets', express.static(path.join(distPath, 'assets'), { maxAge: '1y', immutable: true }));
    app.use(express.static(distPath, { maxAge: '1d' }));
    app.use(express.static(publicPath, { maxAge: '1d' }));
    app.get('*', (req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (!tryServeCompressedFile(req, res, indexFile, 'public, max-age=300')) {
        res.status(503).type('text/plain').send('Application build not ready.');
      }
    });
  }

  // Centralized error middleware so malformed requests or runtime errors never leak stack traces
  mountApiErrorHandler(app);

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`CAS AI STUDIO operational on http://0.0.0.0:${PORT}`);
  });

  const gracefulShutdown = () => {
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 5000).unref();
  };

  process.on('SIGTERM', gracefulShutdown);
  process.on('SIGINT', gracefulShutdown);
}

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
});

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
