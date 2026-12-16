// Sidecar server & passive CDP sync controller for agy-pixel-neko-composer.
// Zero external dependencies, zero app.asar writes, zero ~/.gemini/config/config.json writes.

import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateOnTarget, findAntigravityTargets } from './cdp-client.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const KERNEL_VERSION = '4.4.0';

const DEFAULT_CONFIG = Object.freeze({
  enabled: true,
  tintPreset: 'lavender-smoke',
  glassOpacity: 0.34,
  glassBlur: 18,
  glassSaturate: 165,
  borderGlow: 0.55,
  catEnabled: true,
  catPalette: 'gemini-classic',
  catScale: 0.85,
  catPosX: 82,
  catOffsetY: 0,
  meteorEnabled: true,
  meteorIntensity: 0.8,
  wishBurstEnabled: true,
  showStatusTag: true,
  sleepAfterSec: 45,
  previewState: 'auto',
});

const LISTEN_PORT = Number(
  process.env.ANTIGRAVITY_SIDECAR_WEB_PORT
  || process.env.ANTIGRAVITY_SIDECAR_PORT
  || 18945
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
    'agy-pixel-neko-composer',
    'composer_neko',
    'data'
  );
}

const DATA_DIR = resolveDataDir();
const CONFIG_PATH = path.join(DATA_DIR, 'config.json');
const ART_SOURCE = fs.readFileSync(path.join(__dirname, 'pixel-neko-art.js'), 'utf8');
const HOST_SOURCE = fs.readFileSync(path.join(__dirname, 'host-inject.js'), 'utf8');
const UI_HTML = fs.readFileSync(path.join(__dirname, 'ui.html'), 'utf8');

let config = loadConfig();
const runtime = {
  cdpConnected: false,
  cdpPort: null,
  targetCount: 0,
  lastInjectAt: 0,
  lastError: '',
  hostState: 'idle',
  hostMounted: false,
  cockpitLinked: false,
  activeConvId: '',
};

let syncInFlight = false;

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
      return { ...DEFAULT_CONFIG, ...parsed };
    }
  } catch {
    // Fall back to defaults
  }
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

function extractConvIdFromUrl(urlStr) {
  const m = String(urlStr || '').match(/\/c\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
  return m ? m[1].toLowerCase() : '';
}

async function readCockpitSignal(convId) {
  const metaPath = path.join(os.homedir(), '.gemini', 'config', 'plugins', 'gemini-neko-cockpit', 'runtime_server.json');
  if (!fs.existsSync(metaPath)) {
    runtime.cockpitLinked = false;
    return null;
  }
  try {
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    const port = Number(meta?.port);
    const host = String(meta?.host || '127.0.0.1');
    const token = String(meta?.token || '');
    if (!Number.isInteger(port) || port <= 0) return null;

    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 1400);
    try {
      const qs = convId ? `?convId=${encodeURIComponent(convId)}` : '';
      const headers = token ? { Authorization: `Bearer ${token}`, 'X-Sidecar-Token': token } : {};
      const res = await fetch(`http://${host}:${port}/api/hud-summary${qs}`, {
        headers,
        signal: ac.signal,
      });
      if (!res.ok) {
        runtime.cockpitLinked = false;
        return null;
      }
      const data = await res.json();
      const card = data?.conv || data?.activeConversation || data?.activeCard || data?.conversation || null;
      runtime.cockpitLinked = true;
      if (!card) return null;
      return {
        isThinking: Boolean(card.isThinking),
        waitState: String(card.waitState || ''),
        waitToolName: String(card.waitToolName || ''),
        steps: Number(card.steps || 0),
        isRunning: Boolean(card.isThinking || card.waitState || card.status === 'running'),
      };
    } finally {
      clearTimeout(timer);
    }
  } catch {
    runtime.cockpitLinked = false;
    return null;
  }
}

function buildInjectPayload(cfg) {
  return [
    `window.__AGY_PIXEL_NEKO_BOOT_CONFIG__ = ${JSON.stringify(cfg)};`,
    `if (!window.__AGY_PIXEL_NEKO_ART__ || window.__AGY_PIXEL_NEKO_ART__.VERSION !== '${KERNEL_VERSION}') { ${ART_SOURCE}\n}`,
    `if (!window.__agyPixelNeko || window.__agyPixelNeko.version !== '${KERNEL_VERSION}') { ${HOST_SOURCE}\n} else { window.__agyPixelNeko.applyConfig(window.__AGY_PIXEL_NEKO_BOOT_CONFIG__); }`,
    `window.__agyPixelNeko ? window.__agyPixelNeko.status() : { installed: false }`,
  ].join('\n');
}

async function syncAllTargets({ forceConfig = false, signalOnly = false } = {}) {
  if (syncInFlight) return;
  syncInFlight = true;
  try {
    const found = await findAntigravityTargets(runtime.cdpPort ? [runtime.cdpPort] : []);
    if (!found.ok || found.targets.length === 0) {
      runtime.cdpConnected = false;
      runtime.cdpPort = null;
      runtime.targetCount = 0;
      return;
    }

    runtime.cdpConnected = true;
    runtime.cdpPort = found.port;
    runtime.targetCount = found.targets.length;

    const primaryConvId = extractConvIdFromUrl(found.targets[0]?.url);
    runtime.activeConvId = primaryConvId;
    const cockpitSig = config.enabled ? await readCockpitSignal(primaryConvId) : null;

    for (const target of found.targets) {
      try {
        if (!config.enabled) {
          const res = await evaluateOnTarget(
            target.webSocketDebuggerUrl,
            `window.__agyPixelNeko ? window.__agyPixelNeko.destroy() : { destroyed: true }`
          );
          if (res?.destroyed) {
            runtime.hostMounted = false;
            runtime.hostState = 'disabled';
          }
          continue;
        }

        if (signalOnly && !forceConfig) {
          const expr = cockpitSig
            ? `if (window.__agyPixelNeko) { window.__agyPixelNeko.setExternalSignal(${JSON.stringify(cockpitSig)}); window.__agyPixelNeko.status(); } else { null }`
            : `window.__agyPixelNeko ? window.__agyPixelNeko.status() : null`;
          const status = await evaluateOnTarget(target.webSocketDebuggerUrl, expr);
          if (status && status.installed) {
            if (status.pendingPosition && Number.isFinite(status.pendingPosition.catPosX)) {
              saveConfig({
                ...config,
                catPosX: status.pendingPosition.catPosX,
                catOffsetY: Number(status.pendingPosition.catOffsetY || 0),
              });
            }
            runtime.hostState = status.state || runtime.hostState;
            runtime.hostMounted = Boolean(status.mounted);
            continue;
          }
        }

        const status = await evaluateOnTarget(target.webSocketDebuggerUrl, buildInjectPayload(config));
        if (cockpitSig) {
          await evaluateOnTarget(
            target.webSocketDebuggerUrl,
            `window.__agyPixelNeko && window.__agyPixelNeko.setExternalSignal(${JSON.stringify(cockpitSig)})`
          );
        }
        if (status && status.installed) {
          runtime.lastInjectAt = Date.now();
          runtime.hostState = status.state || 'idle';
          runtime.hostMounted = Boolean(status.mounted);
          runtime.lastError = '';
        }
      } catch (err) {
        runtime.lastError = String(err?.message || err);
      }
    }
  } finally {
    syncInFlight = false;
  }
}

async function triggerPetOnTargets() {
  const found = await findAntigravityTargets(runtime.cdpPort ? [runtime.cdpPort] : []);
  if (!found.ok) return false;
  for (const target of found.targets) {
    try {
      await evaluateOnTarget(
        target.webSocketDebuggerUrl,
        `window.__agyPixelNeko && window.__agyPixelNeko.triggerPet()`
      );
    } catch {}
  }
  return true;
}

async function triggerWishBurstOnTargets() {
  const found = await findAntigravityTargets(runtime.cdpPort ? [runtime.cdpPort] : []);
  if (!found.ok) return false;
  let fired = 0;
  for (const target of found.targets) {
    try {
      const res = await evaluateOnTarget(
        target.webSocketDebuggerUrl,
        `window.__agyPixelNeko && typeof window.__agyPixelNeko.triggerWishBurst === 'function' ? window.__agyPixelNeko.triggerWishBurst('manual') : false`
      );
      if (res) fired++;
    } catch {}
  }
  return fired > 0;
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
      if (raw.length > 128 * 1024) reject(new Error('Body too large'));
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || '/', `http://127.0.0.1:${LISTEN_PORT}`);
  const pathname = urlObj.pathname;

  if (pathname === '/health') {
    return sendJson(res, 200, { ok: true, plugin: 'agy-pixel-neko-composer', version: KERNEL_VERSION });
  }

  if (pathname === '/' || pathname === '/index.html' || pathname === '/ui.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(UI_HTML);
    return;
  }

  if (pathname === '/pixel-neko-art.js') {
    res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(ART_SOURCE);
    return;
  }

  if (pathname.startsWith('/api/')) {
    if (!isAuthorized(req, urlObj)) {
      return sendJson(res, 401, { ok: false, error: 'Unauthorized' });
    }

    if (req.method === 'GET' && pathname === '/api/state') {
      return sendJson(res, 200, { ok: true, config, runtime, defaults: DEFAULT_CONFIG });
    }

    if (req.method === 'POST' && pathname === '/api/config') {
      try {
        const body = await readJsonBody(req);
        saveConfig({ ...config, ...body });
        await syncAllTargets({ forceConfig: true });
        return sendJson(res, 200, { ok: true, config, runtime });
      } catch (err) {
        return sendJson(res, 400, { ok: false, error: String(err?.message || err) });
      }
    }

    if (req.method === 'POST' && pathname === '/api/reset') {
      saveConfig({ ...DEFAULT_CONFIG });
      await syncAllTargets({ forceConfig: true });
      return sendJson(res, 200, { ok: true, config, runtime });
    }

    if (req.method === 'POST' && pathname === '/api/pet') {
      const ok = await triggerPetOnTargets();
      return sendJson(res, 200, { ok });
    }

    if (req.method === 'POST' && pathname === '/api/wish-burst') {
      const ok = await triggerWishBurstOnTargets();
      return sendJson(res, 200, { ok });
    }
  }

  sendJson(res, 404, { ok: false, error: 'Not Found' });
});

server.listen(LISTEN_PORT, '127.0.0.1', () => {
  void syncAllTargets({ forceConfig: true });
});

// Periodic lightweight heartbeat: push cockpit state + re-attach after window reload
const signalTimer = setInterval(() => {
  if (config.enabled) {
    void syncAllTargets({ signalOnly: true });
  }
}, 1400);

const healTimer = setInterval(() => {
  if (config.enabled && (!runtime.cdpConnected || !runtime.hostMounted)) {
    void syncAllTargets({ forceConfig: true });
  }
}, 4000);

function shutdown() {
  clearInterval(signalTimer);
  clearInterval(healTimer);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
}

process.on('unhandledRejection', (err) => {
  runtime.lastError = String(err?.message || err);
});
process.on('uncaughtException', (err) => {
  runtime.lastError = String(err?.message || err);
});
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
