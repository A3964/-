// Sidecar server & passive CDP boot animation controller for agy-gemini-boot-intro (v3.3.0).
// Supports 8 AI girl hero characters (Gemini, Claude, DeepSeek, GPT, Grok, GLM, Qwen, Kimi),
// automatic composer linkage ('follow'), and random character rotation ('random').
// Zero external dependencies, zero app.asar writes, zero config.json writes.

import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateOnTarget, findAntigravityTargets, verifyAntigravityHostTarget } from './cdp-client.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const KERNEL_VERSION = '3.3.0';
const ASSET_VERSION = '3.0.0';

const HERO_SPECS = [
  { id: 'gemini',   name: 'Gemini',   label: 'Gemini 猫娘',   brand: 'ANTIGRAVITY · GEMINI',   accent: '#a78bfa', accent2: '#38bdf8' },
  { id: 'claude',   name: 'Claude',   label: 'Claude 娘',     brand: 'ANTIGRAVITY · CLAUDE',   accent: '#f97316', accent2: '#fbbf24' },
  { id: 'deepseek', name: 'DeepSeek', label: 'DeepSeek 鲸娘', brand: 'ANTIGRAVITY · DEEPSEEK', accent: '#60a5fa', accent2: '#818cf8' },
  { id: 'gpt',      name: 'GPT',      label: 'GPT 龙娘',      brand: 'ANTIGRAVITY · GPT',      accent: '#e2e8f0', accent2: '#94a3b8' },
  { id: 'grok',     name: 'Grok',     label: 'Grok 战斧娘',   brand: 'ANTIGRAVITY · GROK',     accent: '#fbbf24', accent2: '#ef4444' },
  { id: 'glm',      name: 'GLM',      label: 'GLM 狐耳娘',    brand: 'ANTIGRAVITY · GLM',      accent: '#3b82f6', accent2: '#6366f1' },
  { id: 'qwen',     name: 'Qwen',     label: 'Qwen 折扇娘',   brand: 'ANTIGRAVITY · QWEN',     accent: '#8b5cf6', accent2: '#c084fc' },
  { id: 'kimi',     name: 'Kimi',     label: 'Kimi 月笛娘',   brand: 'ANTIGRAVITY · KIMI',     accent: '#93c5fd', accent2: '#e0e7ff' },
];
const HERO_SPEC_MAP = new Map(HERO_SPECS.map((s) => [s.id, s]));

const DEFAULT_CONFIG = Object.freeze({
  enabled: true,
  mode: 'cosmic-neko', // 'cosmic-neko' | 'star-flash' | 'custom-video'
  heroCharacter: 'follow', // 'follow' | 'random' | 'gemini' | 'claude' | 'deepseek' | 'gpt' | 'grok' | 'glm' | 'qwen' | 'kimi'
  durationSec: 6.4,
  userName: '阿饼',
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
const COMPOSER_CONFIG_PATH = path.join(
  os.homedir(),
  '.gemini',
  'antigravity',
  'sidecar_data',
  'agy-pixel-neko-composer',
  'composer_neko',
  'data',
  'config.json'
);
const HEROES_DIR = path.join(__dirname, 'heroes');
const KERNEL_PATH = path.join(__dirname, 'intro-inject.js');
const UI_PATH = path.join(__dirname, 'ui.html');

function readFresh(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

// Preload all 8 transparent WebP hero assets (~317 KB total) into memory for zero-latency playback
const HERO_ASSETS = new Map();
const HERO_SUMMARIES = [];
for (const spec of HERO_SPECS) {
  const fp = path.join(HEROES_DIR, `${spec.id}.webp`);
  if (!fs.existsSync(fp)) continue;
  try {
    const b64 = fs.readFileSync(fp).toString('base64');
    const dataUri = `data:image/webp;base64,${b64}`;
    const asset = {
      version: ASSET_VERSION,
      charId: spec.id,
      name: spec.name,
      label: spec.label,
      brand: spec.brand,
      accent: spec.accent,
      accent2: spec.accent2,
      width: 368,
      height: 368,
      dataUri,
    };
    HERO_ASSETS.set(spec.id, asset);
    HERO_SUMMARIES.push({
      id: spec.id,
      name: spec.name,
      label: spec.label,
      brand: spec.brand,
      accent: spec.accent,
      accent2: spec.accent2,
      dataUri,
    });
  } catch {
    // Ignore read error
  }
}

function readComposerLeadChar() {
  try {
    if (fs.existsSync(COMPOSER_CONFIG_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(COMPOSER_CONFIG_PATH, 'utf8'));
      const active = Array.isArray(parsed?.activeCharacters) ? parsed.activeCharacters : [];
      const pick = active[0] || parsed?.characterId || 'gemini';
      if (HERO_ASSETS.has(pick)) return pick;
    }
  } catch {}
  return 'gemini';
}

function resolveHeroAsset(cfg) {
  const pref = String(cfg?.heroCharacter || 'follow').trim();
  let chosen = 'gemini';
  if (pref === 'follow') {
    chosen = readComposerLeadChar();
  } else if (pref === 'random') {
    const keys = Array.from(HERO_ASSETS.keys());
    chosen = keys.length > 0 ? keys[Math.floor(Math.random() * keys.length)] : 'gemini';
  } else if (HERO_ASSETS.has(pref)) {
    chosen = pref;
  }
  return HERO_ASSETS.get(chosen) || HERO_ASSETS.get('gemini') || null;
}

let config = loadConfig();
const runtime = {
  cdpConnected: false,
  cdpPort: null,
  targetCount: 0,
  lastPlayAt: 0,
  lastCharId: 'gemini',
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
  const hero = resolveHeroAsset(eff);
  if (hero?.charId) runtime.lastCharId = hero.charId;
  const kernelSource = readFresh(KERNEL_PATH);
  return [
    `window.__AGY_BOOT_NEKO_ASSET__ = ${JSON.stringify(hero)};`,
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
  let hasLoadingHost = false;
  for (const target of found.targets) {
    if (!preview && target.id && seenAutoTargetIds.has(target.id)) {
      continue;
    }
    try {
      // Zero-mutation host check before injecting any hero asset or overlay script
      const probe = await verifyAntigravityHostTarget(target.webSocketDebuggerUrl);
      if (!probe.ok) {
        if (probe.loading) hasLoadingHost = true;
        results.push({ played: false, reason: probe.reason || 'not-antigravity-host' });
        continue;
      }
      const res = await evaluateOnTarget(target.webSocketDebuggerUrl, buildEnsureAndPlayExpr(config, { preview }));
      results.push(res);
      const settledPlay = Boolean(
        res?.played || res?.reason === 'already-played' || res?.reason === 'disabled'
      );
      if (target.id && !preview && settledPlay) seenAutoTargetIds.add(target.id);
      if (res?.played) runtime.lastPlayAt = Date.now();
      runtime.lastError = '';
    } catch (err) {
      runtime.lastError = String(err?.message || err);
    }
  }
  if (!preview && hasLoadingHost && config.enabled) {
    setTimeout(() => {
      if (config.enabled) void triggerBootIntro({ preview: false });
    }, 800).unref();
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
    return sendJson(res, 200, { ok: true, plugin: 'agy-gemini-boot-intro', version: KERNEL_VERSION, characters: HERO_SPECS.map((s) => s.id) });
  }
  if (pathname === '/' || pathname === '/index.html' || pathname === '/ui.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(readFresh(UI_PATH));
    return;
  }
  if (pathname === '/neko-hero-asset.js') {
    const hero = resolveHeroAsset(config);
    res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(`window.__AGY_BOOT_NEKO_ASSET__ = ${JSON.stringify(hero)};\n`);
    return;
  }
  if (pathname === '/media/custom-intro') {
    return serveCustomVideo(req, res);
  }
  if (pathname.startsWith('/api/')) {
    if (!isAuthorized(req, urlObj)) return sendJson(res, 401, { ok: false, error: 'Unauthorized' });
    if (req.method === 'GET' && pathname === '/api/state') {
      return sendJson(res, 200, {
        ok: true,
        config,
        runtime,
        defaults: DEFAULT_CONFIG,
        composerLeadChar: readComposerLeadChar(),
        characters: HERO_SUMMARIES,
      });
    }
    if (req.method === 'POST' && pathname === '/api/config') {
      try {
        const body = await readJsonBody(req);
        saveConfig({ ...config, ...body });
        if (!config.enabled) await stopBootIntroOnTargets();
        return sendJson(res, 200, { ok: true, config, runtime, composerLeadChar: readComposerLeadChar() });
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
      return sendJson(res, 200, { ok: true, config, runtime, composerLeadChar: readComposerLeadChar() });
    }
  }
  sendJson(res, 404, { ok: false, error: 'Not Found' });
});

server.listen(LISTEN_PORT, '127.0.0.1', () => {
  if (config.enabled) {
    void triggerBootIntro({ preview: false });
  }
});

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
