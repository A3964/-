// Sidecar server & passive CDP boot animation controller for agy-gemini-boot-intro.
// Zero external dependencies, zero app.asar writes, zero config.json writes, unified data/config.json.

import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateOnTarget, findAntigravityTargets } from './cdp-client.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const KERNEL_VERSION = '3.1.1';
const ASSET_VERSION = '1.0.0';

const DEFAULT_CONFIG = Object.freeze({
  enabled: true,
  mode: 'cosmic-neko', // 'cosmic-neko' | 'star-flash' | 'custom-video'
  durationSec: 6.4,
  userName: '朋友',
  customGreeting: '',
  soundEnabled: true,
  soundVolume: 0.35,
  skippable: true,
  videoPath: '',
  videoMuted: false,
});

const LISTEN_PORT = Number(
  process.env.ANTIGRAVITY_SIDECAR_WEB_PORT
  || process.env.ANTIGRAVITY_SIDECAR_PORT
  || 18946
);
const UI_AUTH_TOKEN = String(
  process.env.ANTIGRAVITY_SIDECAR_UI_TOKEN
  || process.env.ANTIGRAVITY_SIDECAR_AUTH_TOKEN
  || process.env.ANTIGRAVITY_SIDECAR_WEB_TOKEN
  || ''
).trim();

function resolveDataDir() {
  if (process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR && process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR.trim()) {
    return path.resolve(process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR.trim());
  }
  return path.join(
    os.homedir(),
    '.gemini',
    'antigravity',
    'sidecar_data',
    'agy-gemini-boot-intro',
    'boot_intro',
    'data'
  );
}

const DATA_DIR = resolveDataDir();
const CONFIG_PATH = path.join(DATA_DIR, 'config.json');
const ASSET_PATH = path.join(__dirname, 'neko-hero-asset.js');
const KERNEL_PATH = path.join(__dirname, 'intro-inject.js');
const UI_PATH = path.join(__dirname, 'ui.html');

function readFresh(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

let config = loadConfig();
const runtime = {
  cdpConnected: false,
  cdpPort: null,
  targetCount: 0,
  lastPlayAt: 0,
  lastError: '',
};
const seenAutoTargetIds = new Set();

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      return { ...DEFAULT_CONFIG, ...JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')) };
    }
  } catch {}
  return { ...DEFAULT_CONFIG };
}

function saveConfig(next) {
  config = { ...DEFAULT_CONFIG, ...next };
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${CONFIG_PATH}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(config, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, CONFIG_PATH);
  return config;
}

function buildEffectivePlayConfig(cfg) {
  const out = { ...cfg };
  if (out.mode === 'custom-video' && out.videoPath && fs.existsSync(out.videoPath)) {
    const tokenQ = UI_AUTH_TOKEN ? `&token=${encodeURIComponent(UI_AUTH_TOKEN)}` : '';
    out.videoUrl = `http://127.0.0.1:${LISTEN_PORT}/media/custom-intro?t=${Date.now()}${tokenQ}`;
  } else {
    out.videoUrl = '';
  }
  return out;
}

function buildEnsureAndPlayExpr(cfg, { preview = false } = {}) {
  const eff = buildEffectivePlayConfig(cfg);
  const assetSource = readFresh(ASSET_PATH);
  const kernelSource = readFresh(KERNEL_PATH);
  return [
    `if (!window.__AGY_BOOT_NEKO_ASSET__ || window.__AGY_BOOT_NEKO_ASSET__.version !== '${ASSET_VERSION}') { ${assetSource}\n}`,
    `if (!window.__agyBootIntro || window.__agyBootIntro.version !== '${KERNEL_VERSION}') { ${kernelSource}\n}`,
    `window.__agyBootIntro ? window.__agyBootIntro.play(${JSON.stringify(eff)}, { preview: ${Boolean(preview)} }) : { played: false }`,
  ].join('\n');
}

async function triggerBootIntro({ preview = false } = {}) {
  const found = await findAntigravityTargets(runtime.cdpPort ? [runtime.cdpPort] : []);
  if (!found.ok || found.targets.length === 0) {
    runtime.cdpConnected = false;
    runtime.cdpPort = null;
    runtime.targetCount = 0;
    return { ok: false, error: 'CDP target not found' };
  }
  runtime.cdpConnected = true;
  runtime.cdpPort = found.port;
  runtime.targetCount = found.targets.length;

  const activeIds = new Set(found.targets.map((t) => t.id).filter(Boolean));
  for (const id of seenAutoTargetIds) {
    if (!activeIds.has(id)) seenAutoTargetIds.delete(id);
  }

  const results = [];
  for (const target of found.targets) {
    // Never interrupt already-handled windows during background watch polling
    if (!preview && target.id && seenAutoTargetIds.has(target.id)) {
      continue;
    }
    try {
      const res = await evaluateOnTarget(target.webSocketDebuggerUrl, buildEnsureAndPlayExpr(config, { preview }));
      results.push(res);
      if (target.id && !preview) seenAutoTargetIds.add(target.id);
      if (res?.played) runtime.lastPlayAt = Date.now();
      runtime.lastError = '';
    } catch (err) {
      runtime.lastError = String(err?.message || err);
    }
  }
  return { ok: true, results, runtime };
}

async function stopBootIntroOnTargets() {
  const found = await findAntigravityTargets(runtime.cdpPort ? [runtime.cdpPort] : []);
  if (!found.ok) return;
  for (const target of found.targets) {
    try {
      await evaluateOnTarget(target.webSocketDebuggerUrl, `window.__agyBootIntro && window.__agyBootIntro.stop()`);
    } catch {}
  }
}

function isAuthorized(req, urlObj) {
  if (!UI_AUTH_TOKEN) return true;
  const authHeader = String(req.headers.authorization || '');
  if (authHeader === `Bearer ${UI_AUTH_TOKEN}`) return true;
  if (String(req.headers['x-sidecar-token'] || '') === UI_AUTH_TOKEN) return true;
  if (String(urlObj.searchParams.get('token') || '') === UI_AUTH_TOKEN) return true;
  return false;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 64 * 1024) reject(new Error('Body too large'));
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try { resolve(JSON.parse(raw)); } catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

function serveCustomVideo(req, res) {
  const filePath = String(config.videoPath || '').trim();
  if (!filePath || !fs.existsSync(filePath)) {
    return sendJson(res, 404, { ok: false, error: 'Video file not found' });
  }
  const stat = fs.statSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const mime = ext === '.webm' ? 'video/webm' : (ext === '.mov' ? 'video/quicktime' : 'video/mp4');
  const range = req.headers.range;
  if (range) {
    const m = range.match(/bytes=(\d+)-(\d*)/);
    const start = m ? Number(m[1]) : 0;
    const end = m && m[2] ? Math.min(Number(m[2]), stat.size - 1) : stat.size - 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${stat.size}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': end - start + 1,
      'Content-Type': mime,
      'Access-Control-Allow-Origin': '*',
    });
    fs.createReadStream(filePath, { start, end }).pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': stat.size,
      'Content-Type': mime,
      'Accept-Ranges': 'bytes',
      'Access-Control-Allow-Origin': '*',
    });
    fs.createReadStream(filePath).pipe(res);
  }
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || '/', `http://127.0.0.1:${LISTEN_PORT}`);
  const pathname = urlObj.pathname;

  if (pathname === '/health') {
    return sendJson(res, 200, { ok: true, plugin: 'agy-gemini-boot-intro', version: KERNEL_VERSION });
  }
  if (pathname === '/' || pathname === '/index.html' || pathname === '/ui.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(readFresh(UI_PATH));
    return;
  }
  if (pathname === '/neko-hero-asset.js') {
    res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(readFresh(ASSET_PATH));
    return;
  }
  if (pathname === '/media/custom-intro') {
    return serveCustomVideo(req, res);
  }
  if (pathname.startsWith('/api/')) {
    if (!isAuthorized(req, urlObj)) return sendJson(res, 401, { ok: false, error: 'Unauthorized' });
    if (req.method === 'GET' && pathname === '/api/state') {
      return sendJson(res, 200, { ok: true, config, runtime, defaults: DEFAULT_CONFIG });
    }
    if (req.method === 'POST' && pathname === '/api/config') {
      try {
        const body = await readJsonBody(req);
        saveConfig({ ...config, ...body });
        if (!config.enabled) await stopBootIntroOnTargets();
        return sendJson(res, 200, { ok: true, config, runtime });
      } catch (err) {
        return sendJson(res, 400, { ok: false, error: String(err?.message || err) });
      }
    }
    if (req.method === 'POST' && pathname === '/api/play') {
      const out = await triggerBootIntro({ preview: true });
      return sendJson(res, 200, out);
    }
    if (req.method === 'POST' && pathname === '/api/stop') {
      await stopBootIntroOnTargets();
      return sendJson(res, 200, { ok: true });
    }
    if (req.method === 'POST' && pathname === '/api/reset') {
      saveConfig({ ...DEFAULT_CONFIG });
      return sendJson(res, 200, { ok: true, config, runtime });
    }
  }
  sendJson(res, 404, { ok: false, error: 'Not Found' });
});

server.listen(LISTEN_PORT, '127.0.0.1', () => {
  // On fresh Antigravity window launch, play once automatically (skipped if already played in that window)
  if (config.enabled) {
    void triggerBootIntro({ preview: false });
  }
});

// Watch for newly opened Antigravity windows (plays once per new window, never repeats on active window)
const watchTimer = setInterval(() => {
  if (config.enabled) {
    void triggerBootIntro({ preview: false });
  }
}, 4500);

function shutdown() {
  clearInterval(watchTimer);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1200).unref();
}
process.on('unhandledRejection', (err) => {
  runtime.lastError = String(err?.message || err);
});
process.on('uncaughtException', (err) => {
  runtime.lastError = String(err?.message || err);
});
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
