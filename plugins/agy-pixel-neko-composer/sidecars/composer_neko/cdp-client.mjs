// Pure Node.js passive CDP client for agy-pixel-neko-composer.
// Zero app.asar writes, zero ~/.gemini/config/config.json writes, zero process restarts.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function resolveDevToolsPortFiles() {
  const home = os.homedir();
  const appData = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
  const localAppData = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
  const candidates = [
    path.join(appData, 'Antigravity', 'DevToolsActivePort'),
    path.join(appData, 'Antigravity - Insiders', 'DevToolsActivePort'),
    path.join(localAppData, 'Antigravity', 'DevToolsActivePort'),
    path.join(home, '.gemini', 'antigravity', 'DevToolsActivePort'),
    path.join(home, 'Library', 'Application Support', 'Antigravity', 'DevToolsActivePort'),
    path.join(home, '.config', 'Antigravity', 'DevToolsActivePort'),
  ];
  return candidates.filter((p) => {
    try {
      return fs.existsSync(p);
    } catch {
      return false;
    }
  });
}

export function discoverCdpPorts(extraPorts = []) {
  const ports = [];
  const seen = new Set();
  const add = (n) => {
    const num = Number(n);
    if (Number.isInteger(num) && num > 0 && num < 65536 && !seen.has(num)) {
      seen.add(num);
      ports.push(num);
    }
  };

  for (const file of resolveDevToolsPortFiles()) {
    try {
      const raw = fs.readFileSync(file, 'utf8').trim();
      const firstLine = raw.split(/\r?\n/)[0]?.trim();
      add(firstLine);
    } catch {
      // Ignore transient read errors
    }
  }
  for (const p of extraPorts) add(p);
  for (const fallback of [9339, 9222, 9229]) add(fallback);
  return ports;
}

async function fetchLoopbackJson(url, timeoutMs = 2500) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ac.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

const HOST_TITLE_RE = /(?:^|\s[-–—·|]\s*)(?:antigravity|反重力)\s*$/i;
const HOST_URL_HINT_RE = /^https?:\/\/127\.0\.0\.1:\d+\/(?:c\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?:[/?#]|$)|workbench\.html)/i;
const SPLASH_TITLE_RE = /^(?:data:text\/html|loading\b|restarting|reconnecting|disconnected|正在加载|启动中|正在配置|正在重启)/i;

function isLoopbackHostCandidate(t) {
  if (!t || t.type !== 'page' || !t.webSocketDebuggerUrl) return false;
  const u = String(t.url || '').trim();
  if (!/^https?:\/\/127\.0\.0\.1(?::\d+)?(?:\/|$)/.test(u)) return false;
  // Skip sidecar webview panels and browser internal pages
  if (u.includes('/_sidecar/') || u.includes('sidecar://')) return false;
  if (/^(?:devtools|chrome-extension|chrome|edge|plugin|about|data|blob):/i.test(u)) return false;
  const title = String(t.title || '').trim();
  if (SPLASH_TITLE_RE.test(title)) return false;
  return true;
}

function isLikelyAntigravityHost(t) {
  const u = String(t?.url || '').trim();
  const title = String(t?.title || '').trim();
  if (HOST_TITLE_RE.test(title)) return true;
  if (HOST_URL_HINT_RE.test(u) || /monaco-workbench/i.test(u)) return true;
  return false;
}

export function filterAntigravityTargets(list) {
  if (!Array.isArray(list)) return [];
  const loopbackPages = list.filter(isLoopbackHostCandidate);
  if (loopbackPages.length === 0) return [];
  // Strictly select Antigravity host windows; never fall back to arbitrary 127.0.0.1 browser tabs.
  return loopbackPages.filter(isLikelyAntigravityHost);
}

// Compact zero-mutation read-only probe executed BEFORE injecting any composer kernel payload.
export const ANTIGRAVITY_HOST_PROBE_EXPR = `(function(){
  if (typeof window === 'undefined' || !window.document) return { ok: false, loading: false, reason: 'no-window' };
  if (window.top && window !== window.top) return { ok: false, loading: false, reason: 'subframe' };
  var doc = window.document;
  var hasHostDom = Boolean(doc.querySelector(
    '#antigravity\\\\.agentSidePanelInputBox, [data-testid="agent-input-box"], [data-testid="conversation-view"], [data-testid="composer-editor-container"], .monaco-workbench, [data-agy-pixel-neko]'
  ));
  if (hasHostDom) return { ok: true, loading: false, reason: 'host-dom' };
  var hasElectronHost = Boolean(window.electronNative || window.electronUpdater || window.agyComputerPreview);
  if (hasElectronHost) {
    if (doc.readyState !== 'complete') return { ok: false, loading: true, reason: 'host-loading' };
    var title = String(doc.title || '').trim();
    var isAgyTitle = /(?:^|\\s[-–—·|]\\s*)(?:antigravity|反重力)$/i.test(title);
    if (doc.getElementById('root') || isAgyTitle) {
      return { ok: true, loading: false, reason: 'electron-host' };
    }
  }
  return { ok: false, loading: false, reason: 'not-antigravity-host' };
})()`;

export async function verifyAntigravityHostTarget(wsUrl, timeoutMs = 2500) {
  try {
    const res = await evaluateOnTarget(wsUrl, ANTIGRAVITY_HOST_PROBE_EXPR, timeoutMs);
    if (res && typeof res === 'object') return res;
    return { ok: false, loading: false, reason: 'invalid-probe-result' };
  } catch (err) {
    return { ok: false, loading: false, reason: 'probe-error', error: String(err?.message || err) };
  }
}

export async function findAntigravityTargets(extraPorts = []) {
  const ports = discoverCdpPorts(extraPorts);
  for (const port of ports) {
    try {
      const list = await fetchLoopbackJson(`http://127.0.0.1:${port}/json/list`, 2000);
      const pages = filterAntigravityTargets(list);
      if (pages.length > 0) {
        return { ok: true, port, targets: pages };
      }
    } catch {
      // Probe next candidate port
    }
  }
  return { ok: false, port: null, targets: [] };
}

export async function evaluateOnTarget(wsUrl, expression, timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const ws = new WebSocket(wsUrl);
    const finish = (err, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        ws.close();
      } catch {}
      if (err) reject(err);
      else resolve(value);
    };

    const timer = setTimeout(() => finish(new Error('CDP evaluation timeout')), timeoutMs);
    const reqId = 1;

    ws.addEventListener('error', () => finish(new Error('CDP websocket error')), { once: true });
    ws.addEventListener('close', () => {
      if (!settled) finish(new Error('CDP websocket closed early'));
    }, { once: true });

    ws.addEventListener('open', () => {
      ws.send(JSON.stringify({
        id: reqId,
        method: 'Runtime.evaluate',
        params: {
          expression,
          returnByValue: true,
          awaitPromise: true,
        },
      }));
    }, { once: true });

    ws.addEventListener('message', (ev) => {
      try {
        const msg = JSON.parse(String(ev.data));
        if (msg.id !== reqId) return;
        if (msg.error) {
          finish(new Error(msg.error.message || 'CDP protocol error'));
          return;
        }
        if (msg.result?.exceptionDetails) {
          const text = msg.result.exceptionDetails.exception?.description
            || msg.result.exceptionDetails.text
            || 'Renderer evaluation exception';
          finish(new Error(text));
          return;
        }
        finish(null, msg.result?.result?.value);
      } catch (e) {
        finish(e);
      }
    });
  });
}
