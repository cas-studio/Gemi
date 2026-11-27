/**
 * Isolated disposable build worker for Gemi AI App & Game Builder.
 * Executed in a separate child process with stripped environment variables
 * (NO API keys or server secrets) and strict filesystem confinement.
 */
import fs from 'node:fs';
import path from 'node:path';
import esbuild from 'esbuild';

const ALLOWED_PACKAGES = {
  react: 'https://esm.sh/react@19.0.0',
  'react/jsx-runtime': 'https://esm.sh/react@19.0.0/jsx-runtime',
  'react/jsx-dev-runtime': 'https://esm.sh/react@19.0.0/jsx-runtime',
  'react-dom': 'https://esm.sh/react-dom@19.0.0',
  'react-dom/client': 'https://esm.sh/react-dom@19.0.0/client',
  three: 'https://esm.sh/three@0.170.0',
  'three/addons/': 'https://esm.sh/three@0.170.0/examples/jsm/',
  phaser: 'https://esm.sh/phaser@3.87.0',
  'lucide-react': 'https://esm.sh/lucide-react@0.469.0?external=react',
  'canvas-confetti': 'https://esm.sh/canvas-confetti@1.9.3',
  'chart.js': 'https://esm.sh/chart.js@4.4.7/auto',
  'chart.js/auto': 'https://esm.sh/chart.js@4.4.7/auto',
  tone: 'https://esm.sh/tone@15.0.4',
  'pixi.js': 'https://esm.sh/pixi.js@8.6.6',
  clsx: 'https://esm.sh/clsx@2.1.1',
};

const FORBIDDEN_NODE_BUILTINS = new Set([
  'fs',
  'node:fs',
  'child_process',
  'node:child_process',
  'os',
  'node:os',
  'net',
  'node:net',
  'tls',
  'node:tls',
  'dgram',
  'node:dgram',
  'cluster',
  'node:cluster',
  'worker_threads',
  'node:worker_threads',
  'vm',
  'node:vm',
  'http',
  'node:http',
  'https',
  'node:https',
  'dns',
  'node:dns',
  'path',
  'node:path',
  'process',
  'node:process',
  'module',
  'node:module',
]);

const FORBIDDEN_CODE_PATTERNS = [
  { pattern: /\bprocess\.env\b/, reason: 'Access to server process.env is prohibited in generated apps.' },
  { pattern: /\brequire\s*\(\s*['"](?:child_process|fs|os|net|vm|node:)/, reason: 'Server-side Node module access is prohibited.' },
  { pattern: /window\.parent\.localStorage|top\.localStorage|parent\.document\.cookie/i, reason: 'Cross-frame parent storage access is prohibited.' },
];

const RUNTIME_BRIDGE_SCRIPT = `<script>
(function(){
  function sendErr(msg, src, line) {
    try {
      window.parent && window.parent !== window && window.parent.postMessage({
        type: 'gemi-preview-runtime-error',
        message: String(msg || 'Runtime error'),
        source: String(src || ''),
        line: Number(line || 0)
      }, '*');
    } catch (e) {}
  }
  window.addEventListener('error', function(e) {
    sendErr(e.message || (e.error && e.error.message), e.filename, e.lineno);
  });
  window.addEventListener('unhandledrejection', function(e) {
    var reason = e.reason && (e.reason.message || String(e.reason));
    sendErr('Unhandled promise rejection: ' + (reason || 'unknown'), '', 0);
  });
})();
</script>`;

function emitResult(payload) {
  process.stdout.write(JSON.stringify(payload) + '\n');
}

function listFilesRecursive(baseDir, relPrefix = '') {
  const results = [];
  if (!fs.existsSync(baseDir)) return results;
  for (const entry of fs.readdirSync(baseDir, { withFileTypes: true })) {
    const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    const full = path.resolve(baseDir, entry.name);
    if (!full.startsWith(baseDir + path.sep)) continue;
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) {
      results.push(...listFilesRecursive(full, rel));
    } else if (entry.isFile()) {
      results.push({ rel, full });
    }
  }
  return results;
}

function extractBareImports(code) {
  const imports = new Set();
  const re = /(?:import\s+(?:[\s\S]*?\s+from\s+)?|export\s+[\s\S]*?\s+from\s+|import\s*\(\s*)['"]([^'"]+)['"]/g;
  let m;
  while ((m = re.exec(code)) !== null) {
    const spec = m[1].trim();
    if (!spec || spec.startsWith('.') || spec.startsWith('/') || spec.startsWith('http://') || spec.startsWith('https://')) {
      continue;
    }
    imports.add(spec);
  }
  return Array.from(imports);
}

function resolveAllowedImport(spec) {
  if (ALLOWED_PACKAGES[spec]) return ALLOWED_PACKAGES[spec];
  if (spec.startsWith('three/addons/')) {
    return ALLOWED_PACKAGES['three/addons/'] + spec.slice('three/addons/'.length);
  }
  if (spec.startsWith('three/examples/jsm/')) {
    return ALLOWED_PACKAGES['three/addons/'] + spec.slice('three/examples/jsm/'.length);
  }
  return null;
}

async function runBuild() {
  const workDir = process.argv[2];
  if (!workDir || !path.isAbsolute(workDir)) {
    emitResult({ ok: false, logs: [], errors: ['Invalid isolated build directory.'] });
    process.exit(1);
  }

  const resolvedWorkDir = path.resolve(workDir);
  const srcDir = path.join(resolvedWorkDir, 'src');
  const distDir = path.join(resolvedWorkDir, 'dist');
  const logs = [];
  const errors = [];

  try {
    if (!fs.existsSync(srcDir)) {
      throw new Error('Project source directory is missing.');
    }
    fs.mkdirSync(distDir, { recursive: true });

    const allFiles = listFilesRecursive(srcDir);
    if (allFiles.length === 0) {
      throw new Error('Project contains no source files.');
    }

    logs.push(`Isolated sandbox verified ${allFiles.length} source file(s).`);

    // 1. Security & dependency scan on all source files
    const usedExternalSpecs = new Set();
    for (const file of allFiles) {
      if (/\.(ts|tsx|js|jsx|mjs|html|css)$/i.test(file.rel)) {
        const content = fs.readFileSync(file.full, 'utf8');
        for (const rule of FORBIDDEN_CODE_PATTERNS) {
          if (rule.pattern.test(content)) {
            errors.push(`${file.rel}: Security policy violation — ${rule.reason}`);
          }
        }
        if (/\.(ts|tsx|js|jsx|mjs)$/i.test(file.rel)) {
          for (const spec of extractBareImports(content)) {
            if (FORBIDDEN_NODE_BUILTINS.has(spec)) {
              errors.push(`${file.rel}: Disallowed Node builtin import "${spec}"`);
              continue;
            }
            const resolved = resolveAllowedImport(spec);
            if (!resolved) {
              errors.push(
                `${file.rel}: Unsupported dependency "${spec}". Allowed browser packages: react, react-dom, three, phaser, lucide-react, canvas-confetti, chart.js, tone, pixi.js.`
              );
            } else {
              usedExternalSpecs.add(spec);
            }
          }
        }
      }
    }

    if (errors.length > 0) {
      emitResult({ ok: false, logs, errors, resolvedDependencies: [] });
      process.exit(0);
    }

    // 1b. Syntax-check every JS/TS/JSX/TSX source file via esbuild so broken files never pass silently
    for (const file of allFiles) {
      const extMatch = file.rel.match(/\.(tsx|ts|jsx|js|mjs)$/i);
      if (!extMatch) continue;
      const ext = extMatch[1].toLowerCase();
      const loader = ext === 'mjs' ? 'js' : ext;
      const code = fs.readFileSync(file.full, 'utf8');
      try {
        await esbuild.transform(code, {
          loader,
          target: 'es2022',
          jsx: loader === 'tsx' || loader === 'jsx' ? 'automatic' : undefined,
          sourcefile: file.rel,
        });
      } catch (syntaxErr) {
        const msg = syntaxErr instanceof Error ? syntaxErr.message : String(syntaxErr);
        errors.push(`${file.rel}: ${msg}`);
      }
    }

    if (errors.length > 0) {
      emitResult({ ok: false, logs, errors, resolvedDependencies: Array.from(usedExternalSpecs) });
      process.exit(0);
    }

    // 2. Determine entry script and HTML shell
    const htmlFile = allFiles.find((f) => f.rel.toLowerCase() === 'index.html');
    const entryCandidates = [
      'src/main.tsx',
      'src/main.ts',
      'src/main.jsx',
      'src/main.js',
      'src/index.tsx',
      'src/index.ts',
      'src/index.jsx',
      'src/index.js',
      'src/App.tsx',
      'src/App.jsx',
      'src/app.tsx',
      'src/app.jsx',
      'src/app.js',
      'src/game.ts',
      'src/game.js',
      'main.tsx',
      'main.ts',
      'main.jsx',
      'main.js',
      'game.js',
      'app.js',
    ];
    let entryFile = null;
    for (const candidate of entryCandidates) {
      const found = allFiles.find((f) => f.rel === candidate);
      if (found) {
        entryFile = found;
        break;
      }
    }

    // Collect CSS files if not imported from JS/TS
    const cssFiles = allFiles.filter((f) => f.rel.toLowerCase().endsWith('.css'));

    let hasBundleJs = false;
    let hasBundleCss = false;

    if (entryFile) {
      logs.push(`Bundling entry point ${entryFile.rel} with esbuild...`);
      const externalList = Array.from(
        new Set([
          ...Object.keys(ALLOWED_PACKAGES),
          ...Array.from(usedExternalSpecs),
          'three/addons/*',
          'three/examples/jsm/*',
        ])
      );

      const isReact =
        entryFile.rel.endsWith('.tsx') ||
        entryFile.rel.endsWith('.jsx') ||
        usedExternalSpecs.has('react');

      const buildRes = await esbuild.build({
        entryPoints: [entryFile.full],
        bundle: true,
        format: 'esm',
        platform: 'browser',
        target: ['es2022'],
        jsx: isReact ? 'automatic' : 'transform',
        outfile: path.join(distDir, 'bundle.js'),
        external: externalList,
        sourcemap: false,
        minify: false,
        logLevel: 'silent',
        absWorkingDir: srcDir,
        define: {
          'process.env.NODE_ENV': '"production"',
        },
      });

      if (buildRes.errors && buildRes.errors.length > 0) {
        for (const err of buildRes.errors) {
          const loc = err.location
            ? `${err.location.file}:${err.location.line}:${err.location.column}`
            : entryFile.rel;
          errors.push(`Build error at ${loc}: ${err.text}`);
        }
        emitResult({ ok: false, logs, errors, resolvedDependencies: Array.from(usedExternalSpecs) });
        process.exit(0);
      }

      for (const warn of buildRes.warnings || []) {
        logs.push(`Warning: ${warn.text}`);
      }

      hasBundleJs = fs.existsSync(path.join(distDir, 'bundle.js'));
      hasBundleCss = fs.existsSync(path.join(distDir, 'bundle.css'));

      if (hasBundleJs) {
        const bundleStat = fs.statSync(path.join(distDir, 'bundle.js'));
        logs.push(`Compiled bundle.js (${(bundleStat.size / 1024).toFixed(1)} KB).`);
        // Check if automatic JSX runtime was emitted by esbuild
        const bundleCode = fs.readFileSync(path.join(distDir, 'bundle.js'), 'utf8');
        if (bundleCode.includes('react/jsx-runtime')) {
          usedExternalSpecs.add('react');
          usedExternalSpecs.add('react/jsx-runtime');
        }
        if (bundleCode.includes('react-dom/client')) {
          usedExternalSpecs.add('react-dom/client');
        }
      }
    }

    // Concatenate standalone CSS files if esbuild didn't emit bundle.css
    if (!hasBundleCss && cssFiles.length > 0) {
      const mergedCss = cssFiles
        .map((f) => `/* ${f.rel} */\n${fs.readFileSync(f.full, 'utf8')}`)
        .join('\n\n');
      fs.writeFileSync(path.join(distDir, 'bundle.css'), mergedCss, 'utf8');
      hasBundleCss = true;
      logs.push(`Merged ${cssFiles.length} stylesheet(s) into bundle.css.`);
    }

    // Build import map for browser ESM dependencies
    const importMapObj = { imports: {} };
    for (const spec of usedExternalSpecs) {
      const url = resolveAllowedImport(spec);
      if (url) importMapObj.imports[spec] = url;
    }
    if (usedExternalSpecs.has('react') || usedExternalSpecs.has('react-dom/client')) {
      importMapObj.imports.react = ALLOWED_PACKAGES.react;
      importMapObj.imports['react/jsx-runtime'] = ALLOWED_PACKAGES['react/jsx-runtime'];
      importMapObj.imports['react-dom'] = ALLOWED_PACKAGES['react-dom'];
      importMapObj.imports['react-dom/client'] = ALLOWED_PACKAGES['react-dom/client'];
    }
    if (usedExternalSpecs.has('three')) {
      importMapObj.imports['three/addons/'] = ALLOWED_PACKAGES['three/addons/'];
    }

    const importMapTag =
      Object.keys(importMapObj.imports).length > 0
        ? `<script type="importmap">\n${JSON.stringify(importMapObj, null, 2)}\n</script>`
        : '';

    // 3. Prepare dist/index.html
    let finalHtml = '';
    if (htmlFile) {
      finalHtml = fs.readFileSync(htmlFile.full, 'utf8');
      // If we compiled an entry point into bundle.js, rewrite module script src to ./bundle.js
      if (hasBundleJs) {
        finalHtml = finalHtml.replace(
          /<script\b[^>]*type=["']module["'][^>]*src=["'][^"']+["'][^>]*>\s*<\/script>/gi,
          ''
        );
        finalHtml = finalHtml.replace(
          /<script\b[^>]*src=["'](?:\.\/)?(?:src\/)?(?:main|index|app|game)\.(?:tsx?|jsx?|mjs)["'][^>]*>\s*<\/script>/gi,
          ''
        );
      }
      if (hasBundleCss) {
        finalHtml = finalHtml.replace(
          /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["'](?:\.\/)?(?:src\/)?[^"']+\.css["'][^>]*\/?>/gi,
          ''
        );
      }
    } else {
      finalHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>Gemi AI Project Preview</title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-950 text-white min-h-screen">
  <div id="root"></div>
</body>
</html>`;
    }

    // Ensure Tailwind CDN is available if Tailwind classes appear and no tailwind CDN is present
    if (!/cdn\.tailwindcss\.com/i.test(finalHtml) && /class(Name)?=["'][^"']*(bg-|text-|flex|grid|rounded|px-|py-)/i.test(finalHtml + (hasBundleJs ? fs.readFileSync(path.join(distDir, 'bundle.js'), 'utf8').slice(0, 4000) : ''))) {
      finalHtml = finalHtml.replace(/<\/head>/i, '  <script src="https://cdn.tailwindcss.com"></script>\n</head>');
    }

    // Inject importmap, bundle.css, and runtime error reporter into <head>
    const headInjections = [
      importMapTag,
      hasBundleCss ? '<link rel="stylesheet" href="./bundle.css" />' : '',
      RUNTIME_BRIDGE_SCRIPT,
    ]
      .filter(Boolean)
      .join('\n  ');

    if (/<\/head>/i.test(finalHtml)) {
      finalHtml = finalHtml.replace(/<\/head>/i, `  ${headInjections}\n</head>`);
    } else {
      finalHtml = `<!DOCTYPE html><html><head><meta charset="UTF-8">${headInjections}</head><body>${finalHtml}</body></html>`;
    }

    // Inject compiled bundle.js before </body>
    if (hasBundleJs) {
      const scriptTag = '<script type="module" src="./bundle.js"></script>';
      if (/<\/body>/i.test(finalHtml)) {
        finalHtml = finalHtml.replace(/<\/body>/i, `  ${scriptTag}\n</body>`);
      } else {
        finalHtml += `\n${scriptTag}`;
      }
    } else if (!/<script\b/i.test(finalHtml)) {
      errors.push('HTML preview contains no executable script or compiled entry point.');
      emitResult({ ok: false, logs, errors, resolvedDependencies: Array.from(usedExternalSpecs) });
      process.exit(0);
    }

    // 4. Validate inline JS syntax if HTML has inline <script> without entryFile
    if (!hasBundleJs) {
      const inlineScripts = [];
      const scriptRe = /<script(?![^>]*\bsrc=)(?![^>]*type=["'](?:importmap|application\/ld\+json)["'])[^>]*>([\s\S]*?)<\/script>/gi;
      let sm;
      while ((sm = scriptRe.exec(finalHtml)) !== null) {
        if (sm[1] && sm[1].trim() && !sm[1].includes('gemi-preview-runtime-error')) {
          inlineScripts.push(sm[1]);
        }
      }
      for (let i = 0; i < inlineScripts.length; i++) {
        try {
          await esbuild.transform(inlineScripts[i], { loader: 'js', target: 'es2022' });
        } catch (syntaxErr) {
          const msg = syntaxErr instanceof Error ? syntaxErr.message : String(syntaxErr);
          errors.push(`Inline script #${i + 1} syntax error: ${msg}`);
        }
      }
      if (errors.length > 0) {
        emitResult({ ok: false, logs, errors, resolvedDependencies: Array.from(usedExternalSpecs) });
        process.exit(0);
      }
      logs.push(`Verified ${inlineScripts.length} inline script block(s) with esbuild syntax check.`);
    }

    fs.writeFileSync(path.join(distDir, 'index.html'), finalHtml, 'utf8');
    const htmlStat = fs.statSync(path.join(distDir, 'index.html'));
    if (htmlStat.size < 60) {
      errors.push('Generated dist/index.html is empty or truncated.');
      emitResult({ ok: false, logs, errors, resolvedDependencies: Array.from(usedExternalSpecs) });
      process.exit(0);
    }

    logs.push(`Prepared production dist/index.html (${(htmlStat.size / 1024).toFixed(1)} KB).`);
    emitResult({
      ok: true,
      logs,
      errors: [],
      resolvedDependencies: Array.from(usedExternalSpecs),
      hasBundleJs,
      hasBundleCss,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    errors.push(message);
    emitResult({ ok: false, logs, errors, resolvedDependencies: [] });
    process.exit(0);
  }
}

runBuild();
