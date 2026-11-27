/**
 * Cloudflare Workers Entry Point (with Static Assets binding)
 * Powers `npx wrangler deploy` on Cloudflare Workers Free Tier:
 * - Routes `/api/*` and `/health` to the native edge API handler (`./api/[[path]].ts`)
 * - Serves dynamic origin-aware `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/.well-known/ard.json`
 * - Adds Agentic Resource Discovery `Link` header & `Accept: text/markdown` support on `/`
 * - Delegates all static frontend assets & SPA navigation to `env.ASSETS`
 */

import { onRequest } from './api/[[path]].ts';

interface AssetsFetcher {
  fetch(input: Request | string, init?: RequestInit): Promise<Response>;
}

interface WorkerEnv {
  ASSETS?: AssetsFetcher;
  GEMINI_API_KEY?: string;
  GROQ_API_KEY?: string;
  OPENROUTER_API_KEY?: string;
  ADMIN_EMAILS?: string;
  BACKEND_ORIGIN?: string;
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

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    const { pathname, origin, hostname } = url;

    // 1. Health endpoint
    if (pathname === '/health') {
      return new Response(JSON.stringify({ status: 'ok', runtime: 'cloudflare-workers' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      });
    }

    // 2. Backend API routes (/api/*)
    if (pathname === '/api' || pathname.startsWith('/api/')) {
      const subPath = pathname.replace(/^\/api\/?/, '');
      const segments = subPath ? subPath.split('/').filter(Boolean) : [];
      return onRequest({
        request,
        env,
        params: { path: segments },
      });
    }

    // 3. Dynamic SEO & Agentic Discovery endpoints
    if (pathname === '/robots.txt') {
      const body = [
        'User-agent: *',
        'Allow: /',
        'Disallow: /api/',
        'Disallow: /data/',
        '',
        `Sitemap: ${origin}/sitemap.xml`,
        '',
      ].join('\n');
      return new Response(body, {
        status: 200,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
        },
      });
    }

    if (pathname === '/sitemap.xml') {
      const body = [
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
      ].join('\n');
      return new Response(body, {
        status: 200,
        headers: {
          'Content-Type': 'application/xml; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
        },
      });
    }

    if (pathname === '/llms.txt') {
      return new Response(buildLlmsMarkdown(origin), {
        status: 200,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
        },
      });
    }

    if (pathname === '/.well-known/ard.json') {
      const manifest = {
        $schema:
          'https://raw.githubusercontent.com/ards-project/ard-spec/main/spec/schemas/ard-entry.schema.json',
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
      };
      return new Response(JSON.stringify(manifest, null, 2), {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'public, max-age=3600',
        },
      });
    }

    // 4. Honor explicit agentic text/markdown requests on `/` or `/index.html`
    if (
      (request.method === 'GET' || request.method === 'HEAD') &&
      (pathname === '/' || pathname === '/index.html')
    ) {
      const accept = (request.headers.get('accept') || '').toLowerCase();
      if (accept.includes('text/markdown') && !accept.includes('text/html')) {
        const md = buildLlmsMarkdown(origin);
        return new Response(request.method === 'HEAD' ? null : md, {
          status: 200,
          headers: {
            'Content-Type': 'text/markdown; charset=utf-8',
            Link: '</.well-known/ard.json>; rel="ard"',
            Vary: 'Accept',
            'x-markdown-tokens': String(Math.ceil(md.length / 4)),
          },
        });
      }
    }

    // 5. Serve static frontend assets via Cloudflare Workers ASSETS binding
    if (env.ASSETS) {
      const assetRes = await env.ASSETS.fetch(request);
      if (pathname === '/' || pathname === '/index.html') {
        const headers = new Headers(assetRes.headers);
        headers.set('Link', '</.well-known/ard.json>; rel="ard"');
        headers.set('Vary', 'Accept, Accept-Encoding');
        return new Response(assetRes.body, {
          status: assetRes.status,
          statusText: assetRes.statusText,
          headers,
        });
      }
      return assetRes;
    }

    return new Response('Not found', { status: 404 });
  },
};
