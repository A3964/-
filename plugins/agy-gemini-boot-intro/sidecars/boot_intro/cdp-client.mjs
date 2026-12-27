// Pure Node.js passive CDP client for agy-gemini-boot-intro.
// Zero app.asar writes, zero ~/.gemini/config/config.json writes, zero restarts.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function resolveDevToolsPortFiles() {
  const home = os.homedir();
  const appData = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
  const localAppData = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
  return [
    path.join(appData, 'Antigravity', 'DevToolsActivePort'),
    path.join(appData, 'Antigravity - Insiders', 'DevToolsActivePort'),
    path.join(localAppData, 'Antigravity', 'DevToolsActivePort'),
    path.join(home, '.gemini', 'antigravity', 'DevToolsActivePort'),
    path.join(home, 'Library', 'Application Support', 'Antigravity', 'DevToolsActivePort'),
    path.join(home, '.config', 'Antigravity', 'DevToolsActivePort'),
  ].filter((p) => {
    try { return fs.existsSync(p); } catch { return false; }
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
      const firstLine = fs.readFileSync(file, 'utf8').trim().split(/\r?\n/)[0]?.trim();
      add(firstLine);
    } catch {}
  }
  for (const p of extraPorts) add(p);
  for (const fallback of [9339, 9222, 9229]) add(fallback);
  return ports;
}

async function fetchJson(url, timeoutMs = 2000) {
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

export function filterAntigravityTargets(list) {
  if (!Array.isArray(list)) return [];
  const loopbackPages = list.filter((t) => {
    if (!t || t.type !== 'page' || !t.webSocketDebuggerUrl) return false;
    const u = String(t.url || '');
    if (!/^https?:\/\/127\.0\.0\.1(?::|\/)/.test(u)) return false;
    if (u.includes('/_sidecar/') || u.includes('sidecar://')) return false;
    if (u.startsWith('devtools://') || u.startsWith('chrome-extension://')) return false;
    return true;
  });
  if (loopbackPages.length === 0) return [];
  // Prefer Antigravity host windows so embedded browser tabs opened to local 127.0.0.1 dev servers are excluded.
  const hostTitled = loopbackPages.filter((t) => /antigravity/i.test(String(t.title || '')));
  if (hostTitled.length > 0) return hostTitled;
  return loopbackPages;
}

export async function findAntigravityTargets(extraPorts = []) {
  for (const port of discoverCdpPorts(extraPorts)) {
    try {
      const list = await fetchJson(`http://127.0.0.1:${port}/json/list`, 2000);
      const pages = filterAntigravityTargets(list);
      if (pages.length > 0) return { ok: true, port, targets: pages };
    } catch {}
  }
  return { ok: false, port: null, targets: [] };
}

export async function evaluateOnTarget(wsUrl, expression, timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const ws = new WebSocket(wsUrl);
    const finish = (err, val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { ws.close(); } catch {}
      if (err) reject(err);
      else resolve(val);
    };
    const timer = setTimeout(() => finish(new Error('CDP evaluation timeout')), timeoutMs);
    ws.addEventListener('error', () => finish(new Error('CDP websocket error')), { once: true });
    ws.addEventListener('close', () => { if (!settled) finish(new Error('CDP websocket closed')); }, { once: true });
    ws.addEventListener('open', () => {
      ws.send(JSON.stringify({
        id: 1,
        method: 'Runtime.evaluate',
        params: { expression, returnByValue: true, awaitPromise: true },
      }));
    }, { once: true });
    ws.addEventListener('message', (ev) => {
      try {
        const msg = JSON.parse(String(ev.data));
        if (msg.id !== 1) return;
        if (msg.error) return finish(new Error(msg.error.message || 'CDP error'));
        if (msg.result?.exceptionDetails) {
          return finish(new Error(msg.result.exceptionDetails.exception?.description || msg.result.exceptionDetails.text || 'Eval exception'));
        }
        finish(null, msg.result?.result?.value);
      } catch (e) {
        finish(e);
      }
    });
  });
}
