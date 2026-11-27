import os from 'node:os';
import path from 'node:path';

/**
 * Detects read-only serverless runtimes (such as Netlify Functions / AWS Lambda)
 * where process.cwd() is immutable and writable runtime storage must live under os.tmpdir().
 */
export function isServerlessRuntime(): boolean {
  return (
    process.env.NETLIFY === 'true' ||
    Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME) ||
    Boolean(process.env.VERCEL)
  );
}

/**
 * Returns the writable data directory for runtime storage, generated images,
 * and builder preview artifacts.
 */
export function getDataDir(): string {
  const configured = process.env.DATA_DIR?.trim();
  if (configured) {
    return path.resolve(configured);
  }
  if (isServerlessRuntime()) {
    return path.join(os.tmpdir(), 'gemi-ai-data');
  }
  return path.resolve(process.cwd(), 'data');
}

export function getGeneratedImagesDir(): string {
  return path.join(getDataDir(), 'generated-images');
}

export function getBuilderProjectsDir(): string {
  return path.join(getDataDir(), 'builder-projects');
}
