import 'dotenv/config';
import express from 'express';
import serverless from 'serverless-http';
import { mountApiErrorHandler, mountCoreApiAndPreviewRoutes } from '../../server/createApiApp.ts';

const FUNCTION_PREFIX = '/.netlify/functions/api';

function createServerlessApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);

  // Normalize Netlify function path prefixes so both direct /.netlify/functions/api/*
  // calls and netlify.toml [[redirects]] (/api/*, /project/*, /health) route identically.
  app.use((req, _res, next) => {
    if (req.url && req.url.startsWith(FUNCTION_PREFIX)) {
      const rest = req.url.slice(FUNCTION_PREFIX.length) || '/';
      if (
        rest === '/health' ||
        rest.startsWith('/health?') ||
        rest === '/project' ||
        rest.startsWith('/project/') ||
        rest === '/api' ||
        rest.startsWith('/api/') ||
        rest.startsWith('/api?')
      ) {
        req.url = rest;
      } else {
        req.url = `/api${rest.startsWith('/') ? rest : `/${rest}`}`;
      }
    }
    next();
  });

  mountCoreApiAndPreviewRoutes(app);
  mountApiErrorHandler(app);

  return app;
}

const serverlessHandler = serverless(createServerlessApp(), {
  binary: [
    'image/*',
    'audio/*',
    'application/vnd.android.package-archive',
    'application/zip',
    'application/octet-stream',
  ],
});

export async function handler(
  event: Record<string, unknown>,
  context: { callbackWaitsForEmptyEventLoop?: boolean }
) {
  if (context) {
    context.callbackWaitsForEmptyEventLoop = false;
  }
  return serverlessHandler(event, context);
}
