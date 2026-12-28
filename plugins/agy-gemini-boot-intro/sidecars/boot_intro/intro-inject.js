// Zero-Canvas, Zero-RenderSurface, 165Hz-Locked GPU Compositor Boot Intro for Antigravity (v3.1.0).
// Carefully engineered to avoid Chromium RenderSurface stalls, box-shadow raster blits, and
// compositor layer explosion: locked 140-165 FPS with seamless match-cut landing onto pixel neko.

(function agyGeminiBootIntroMain() {
  'use strict';

  var VERSION = '3.3.0';
  var W = typeof window !== 'undefined' ? window : null;
  if (!W || !W.document) return { installed: false, reason: 'no-window' };
  if (W.top && W !== W.top) return { installed: false, reason: 'subframe' };
  var doc = W.document;

  var API_KEY = '__agyBootIntro';
  var ROOT_ID = 'agy-gemini-boot-intro-root';

  var DEFAULT_CONFIG = {
    enabled: true,
    mode: 'cosmic-neko', // 'cosmic-neko' | 'star-flash' | 'custom-video'
    durationSec: 6.4,    // 3.0 ~ 10.0
    userName: '阿饼',
    customGreeting: '',
    soundEnabled: true,
    soundVolume: 0.35,   // 0 ~ 1
    skippable: true,
    videoUrl: '',
    videoMuted: false,
  };

  if (W[API_KEY] && typeof W[API_KEY].destroy === 'function') {
    try { W[API_KEY].destroy(); } catch (_) {}
  }

  var activeOverlay = null;
  var activeCleanup = null;
  var isPlaying = false;

  function clamp(n, min, max, fallback) {
    var v = Number(n);
    if (!Number.isFinite(v)) return fallback;
    return Math.min(max, Math.max(min, v));
  }

  function easeInOutQuart(t) {
    var x = Math.max(0, Math.min(1, t));
    return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
  }

  function easeInOutCubic(t) {
    var x = Math.max(0, Math.min(1, t));
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }

  function quadBezier(p0, p1, p2, t) {
    var u = 1 - t;
    return u * u * p0 + 2 * u * t * p1 + t * t * p2;
  }

  function resolveGreeting(cfg) {
    var custom = String(cfg.customGreeting || '').trim();
    if (custom) return custom;
    var name = String(cfg.userName || '阿饼').trim();
    var hr = new Date().getHours();
    if (hr >= 5 && hr < 11) return '早安，' + name + ' · 星海已就绪，今天也要元气满满';
    if (hr >= 11 && hr < 14) return '午安，' + name + ' · 吃饱大米继续开干吧';
    if (hr >= 14 && hr < 18) return '下午好，' + name + ' · 算力星河全速待命中';
    if (hr >= 18 && hr < 23) return '晚上好，' + name + ' · 欢迎回到星辉工作站';
    return '夜深了，' + name + ' · 流星海与小猫娘一直陪着你';
  }

  function playStarlightChime(volume, mode, totalSec) {
    try {
      var AudioCtx = W.AudioContext || W.webkitAudioContext;
      if (!AudioCtx) return null;
      var ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
      var master = ctx.createGain();
      var vol = clamp(volume, 0.02, 1, 0.35) * 0.22;
      master.gain.setValueAtTime(0.0001, ctx.currentTime);
      master.gain.exponentialRampToValueAtTime(vol, ctx.currentTime + 0.25);
      master.connect(ctx.destination);

      var now = ctx.currentTime;
      var dur = clamp(totalSec, 2.2, 10.0, 6.4);

      var pad = ctx.createOscillator();
      var pad2 = ctx.createOscillator();
      var padGain = ctx.createGain();
      var padFilter = ctx.createBiquadFilter();
      pad.type = 'sine';
      pad2.type = 'triangle';
      pad.frequency.setValueAtTime(220, now);
      pad.frequency.exponentialRampToValueAtTime(329.63, now + dur * 0.30);
      pad2.frequency.setValueAtTime(330, now);
      pad2.frequency.exponentialRampToValueAtTime(493.88, now + dur * 0.30);
      padFilter.type = 'lowpass';
      padFilter.frequency.setValueAtTime(340, now);
      padFilter.frequency.exponentialRampToValueAtTime(1600, now + dur * 0.30);
      padGain.gain.setValueAtTime(0.0001, now);
      padGain.gain.linearRampToValueAtTime(0.24, now + 0.7);
      padGain.gain.exponentialRampToValueAtTime(0.0001, now + dur * 0.42);
      pad.connect(padFilter);
      pad2.connect(padFilter);
      padFilter.connect(padGain);
      padGain.connect(master);
      pad.start(now);
      pad2.start(now);
      pad.stop(now + dur * 0.44);
      pad2.stop(now + dur * 0.44);

      var burstAt = mode === 'star-flash' ? now + 0.65 : now + dur * 0.30;
      var notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
      for (var i = 0; i < notes.length; i++) {
        var osc = ctx.createOscillator();
        var g = ctx.createGain();
        var t0 = burstAt + i * 0.08;
        osc.type = i % 2 === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(notes[i], t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.26 / (1 + i * 0.16), t0 + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.1);
        osc.connect(g);
        g.connect(master);
        osc.start(t0);
        osc.stop(t0 + 2.2);
      }

      if (mode !== 'star-flash') {
        var landAt = now + dur * 0.90;
        var bellNotes = [1046.5, 1567.98];
        for (var b = 0; b < bellNotes.length; b++) {
          var bo = ctx.createOscillator();
          var bg = ctx.createGain();
          var bt = landAt + b * 0.095;
          bo.type = 'sine';
          bo.frequency.setValueAtTime(bellNotes[b], bt);
          bg.gain.setValueAtTime(0.0001, bt);
          bg.gain.linearRampToValueAtTime(0.18, bt + 0.02);
          bg.gain.exponentialRampToValueAtTime(0.0001, bt + 0.95);
          bo.connect(bg);
          bg.connect(master);
          bo.start(bt);
          bo.stop(bt + 1.0);
        }
      }

      return function stopAudio() {
        try {
          master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
          setTimeout(function () { try { ctx.close(); } catch (_) {} }, 340);
        } catch (_) {}
      };
    } catch (_) {
      return null;
    }
  }

  function resolveLandingTarget(vw, vh, targetCharId) {
    var stage = doc.getElementById('agy-pixel-neko-stage');
    var actorEl = null;
    var body = null;
    if (stage) {
      if (targetCharId) {
        actorEl = stage.querySelector('.agy-neko-actor[data-char="' + targetCharId + '"]');
        body = actorEl ? actorEl.querySelector('.agy-neko-body') : null;
      }
      if (!body) {
        actorEl = stage.querySelector('.agy-neko-actor');
        body = (actorEl ? actorEl.querySelector('.agy-neko-body') : null) || stage.querySelector('.agy-neko-body');
      }
    }
    if (stage && body) {
      var r = body.getBoundingClientRect();
      if (r.width >= 20 && r.height >= 20 && r.bottom > 0 && r.top < vh + 40) {
        return {
          hasPixelNeko: true,
          stageEl: actorEl || stage,
          cx: r.left + r.width * 0.5,
          cy: r.top + r.height * 0.5,
          width: r.width,
          height: r.height,
        };
      }
    }
    var box = doc.getElementById('antigravity.agentSidePanelInputBox') || doc.querySelector('[data-testid="agent-input-box"]');
    if (box) {
      var br = box.getBoundingClientRect();
      if (br.width > 120 && br.height > 20) {
        return {
          hasPixelNeko: false,
          stageEl: null,
          cx: br.left + br.width * 0.452,
          cy: br.top - 37,
          width: 82,
          height: 75,
        };
      }
    }
    return {
      hasPixelNeko: false,
      stageEl: null,
      cx: vw * 0.5,
      cy: vh - 115,
      width: 82,
      height: 75,
    };
  }

  // Generate one static SVG starfield data URI (baked into .backdrop background-image -> ZERO extra layers!)
  function buildStarfieldBgUri(vw, vh) {
    var cols = ['#ffffff', '#bae6fd', '#7dd3fc', '#c4b5fd', '#f9a8d4', '#fde68a'];
    var parts = [];
    for (var i = 0; i < 95; i++) {
      var x = Math.round(((i * 197 + 43) % 1000) / 1000 * vw);
      var y = Math.round(((i * 313 + 71) % 1000) / 1000 * vh);
      var col = cols[i % cols.length];
      var op = (0.35 + (i % 5) * 0.14).toFixed(2);
      if (i % 11 === 0) {
        var r = 5 + (i % 3) * 2;
        parts.push('<path d="M' + x + ' ' + (y - r) + ' Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y +
          ' Q' + x + ' ' + y + ' ' + x + ' ' + (y + r) + ' Q' + x + ' ' + y + ' ' + (x - r) + ' ' + y +
          ' Q' + x + ' ' + y + ' ' + x + ' ' + (y - r) + 'Z" fill="' + col + '" opacity="' + op + '"/>');
      } else {
        var cr = (0.8 + (i % 4) * 0.45).toFixed(1);
        parts.push('<circle cx="' + x + '" cy="' + y + '" r="' + cr + '" fill="' + col + '" opacity="' + op + '"/>');
      }
    }
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + vw + '" height="' + vh + '" viewBox="0 0 ' + vw + ' ' + vh + '">' + parts.join('') + '</svg>';
    return 'url("data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) + '")';
  }

  function stopCurrent() {
    isPlaying = false;
    if (typeof activeCleanup === 'function') {
      try { activeCleanup(); } catch (_) {}
      activeCleanup = null;
    }
    if (activeOverlay && activeOverlay.parentNode) {
      activeOverlay.parentNode.removeChild(activeOverlay);
    }
    var stale = doc.getElementById(ROOT_ID);
    if (stale) stale.remove();
    activeOverlay = null;
  }

  function isAntigravityHostDocument() {
    if (
      doc.querySelector(
        '#antigravity\\.agentSidePanelInputBox, [data-testid="agent-input-box"], [data-testid="conversation-view"], [data-testid="composer-editor-container"], .monaco-workbench, [data-agy-pixel-neko]'
      )
    ) {
      return true;
    }
    var hasElectronHost = Boolean(W.electronNative || W.electronUpdater || W.agyComputerPreview);
    if (hasElectronHost) {
      var title = String(doc.title || '').trim();
      if (doc.getElementById('root') || /(?:^|\s[-–—·|]\s*)(?:antigravity|反重力)$/i.test(title)) {
        return true;
      }
    }
    return false;
  }

  function play(rawConfig, opts) {
    if (!isAntigravityHostDocument()) {
      return { played: false, reason: 'not-antigravity-host' };
    }
    var cfg = Object.assign({}, DEFAULT_CONFIG, rawConfig || {});
    var isPreview = Boolean(opts && opts.preview);
    if (!isPreview) {
      if (!cfg.enabled) return { played: false, reason: 'disabled' };
      if (W.__agyBootIntroPlayed) return { played: false, reason: 'already-played' };
      W.__agyBootIntroPlayed = true;
    }

    stopCurrent();
    if (!doc.body) return { played: false, reason: 'no-body' };

    var mode = cfg.mode || 'cosmic-neko';
    var durSec = clamp(
      mode === 'star-flash' ? Math.min(cfg.durationSec || 2.6, 3.0) : (cfg.durationSec || 6.4),
      2.2,
      10.0,
      6.4
    );
    var totalMs = Math.round(durSec * 1000);
    var skippable = cfg.skippable !== false;
    var greeting = resolveGreeting(cfg);
    var heroAsset = W.__AGY_BOOT_NEKO_ASSET__ || null;

    var vw = W.innerWidth || 1280;
    var vh = W.innerHeight || 720;

    var host = doc.createElement('div');
    host.id = ROOT_ID;
    host.setAttribute('data-agy-boot-intro', 'active');
    host.setAttribute('translate', 'no');
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483642;pointer-events:' + (skippable ? 'auto' : 'none') + ';user-select:none;';

    var shadow = host.attachShadow({ mode: 'open' });
    var starBgUri = buildStarfieldBgUri(vw, vh);

    var style = doc.createElement('style');
    style.textContent = [
      ':host { position: fixed; inset: 0; display: block; contain: strict; }',
      '.stage {',
      '  position: fixed; inset: 0; overflow: hidden; background: transparent;',
      '  font-family: "Segoe UI", "PingFang SC", system-ui, -apple-system, sans-serif;',
      '}',
      // Standalone static opaque backdrop during Acts 1-3 (unlocks Chromium opaque occlusion culling
      // so hidden Prism glass blurs & composer meteors behind the sky cost 0 GPU during intro!)
      '.backdrop {',
      '  position: absolute; inset: 0; pointer-events: none; background-color: #080616;',
      '  background-image:',
      '    ' + starBgUri + ',',
      '    radial-gradient(ellipse 46% 42% at 28% 34%, rgba(56, 189, 248, 0.20) 0%, rgba(56, 189, 248, 0.04) 48%, transparent 74%),',
      '    radial-gradient(ellipse 44% 40% at 74% 38%, rgba(244, 114, 182, 0.18) 0%, rgba(244, 114, 182, 0.03) 48%, transparent 74%),',
      '    radial-gradient(ellipse 52% 48% at 50% 52%, rgba(167, 139, 250, 0.24) 0%, rgba(124, 58, 237, 0.06) 46%, transparent 72%),',
      '    radial-gradient(ellipse at 52% 44%, #1d1442 0%, #0d0924 46%, #050410 100%);',
      '  background-size: 100% 100%; background-repeat: no-repeat;',
      '}',
      // Flat sibling meteors (ZERO box-shadow blur; glow via cheap radial-gradient pseudo-element!)
      '.meteor {',
      '  position: absolute; left: var(--ml); top: var(--mt);',
      '  width: var(--mlen); height: var(--mth); border-radius: 999px;',
      '  background: var(--mgrad); pointer-events: none;',
      '  opacity: 0; transform-origin: left center; will-change: transform, opacity;',
      '  animation: skyMeteor var(--mdur) linear var(--mdel) var(--mcnt);',
      '}',
      '.meteor::before {',
      '  content: ""; position: absolute; left: -6px; top: 50%; width: 12px; height: 12px;',
      '  border-radius: 50%; transform: translateY(-50%);',
      '  background: radial-gradient(circle, #ffffff 0%, #ffffff 24%, var(--mglow) 52%, transparent 70%);',
      '}',
      // Twin Hero Comets (zero box-shadow, crisp radial glow + cross flare)
      '.hero-comet {',
      '  position: absolute; left: 0; top: 0; width: var(--clen); height: 4.2px; border-radius: 999px;',
      '  background: var(--cgrad); pointer-events: none;',
      '  transform-origin: left center; opacity: 0; will-change: transform, opacity;',
      '}',
      '.hero-comet::before {',
      '  content: ""; position: absolute; left: -14px; top: 50%; width: 28px; height: 28px;',
      '  border-radius: 50%; transform: translateY(-50%);',
      '  background: radial-gradient(circle, #ffffff 0%, #ffffff 22%, var(--cglow) 46%, transparent 68%);',
      '}',
      '.hero-comet::after {',
      '  content: ""; position: absolute; left: -16px; top: 50%; width: 32px; height: 2px;',
      '  border-radius: 999px; transform: translateY(-50%);',
      '  background: linear-gradient(90deg, transparent, #ffffff 42%, #ffffff 58%, transparent);',
      '}',
      '.hero-comet .flare-v {',
      '  position: absolute; left: 0; top: 50%; width: 2px; height: 30px; border-radius: 999px;',
      '  transform: translate(-50%, -50%);',
      '  background: linear-gradient(180deg, transparent, #ffffff 42%, #ffffff 58%, transparent);',
      '}',
      // Lightweight on-demand sparkles (mounted only during active burst, removed immediately after!)
      '.spark {',
      '  position: absolute; left: 0; top: 0; width: var(--ssz); height: var(--ssz);',
      '  margin-left: calc(var(--ssz) * -0.5); margin-top: calc(var(--ssz) * -0.5);',
      '  pointer-events: none; opacity: 0; will-change: transform, opacity;',
      '}',
      '.spark.star::before, .spark.star::after {',
      '  content: ""; position: absolute; left: 50%; top: 50%; border-radius: 999px; background: var(--scol);',
      '}',
      '.spark.star::before { width: 100%; height: 2px; transform: translate(-50%, -50%); }',
      '.spark.star::after { width: 2px; height: 100%; transform: translate(-50%, -50%); }',
      '.spark.dot { border-radius: 50%; background: var(--scol); }',
      // Center stage for Gemini 4-point Star & Neko Girl hero
      '.center-layer {',
      '  position: absolute; inset: 0; display: flex; flex-direction: column;',
      '  align-items: center; justify-content: center; pointer-events: none;',
      '}',
      '.gemini-star-wrap {',
      '  position: absolute; width: 220px; height: 220px;',
      '  display: flex; align-items: center; justify-content: center;',
      '  opacity: 0; will-change: transform, opacity;',
      '}',
      '.star-halo {',
      '  position: absolute; inset: -30px; border-radius: 50%; pointer-events: none;',
      '  background: radial-gradient(circle, rgba(255,255,255,0.72) 0%, rgba(125,211,252,0.44) 26%, rgba(167,139,250,0.22) 52%, transparent 74%);',
      '}',
      '.gemini-star-wrap svg { position: relative; z-index: 1; width: 148px; height: 148px; display: block; }',
      '.shockwave {',
      '  position: absolute; width: 120px; height: 120px; border-radius: 50%;',
      '  border: 2px solid rgba(186, 230, 253, 0.85);',
      '  background: radial-gradient(circle, transparent 58%, rgba(125, 211, 252, 0.22) 88%, transparent 100%);',
      '  opacity: 0; will-change: transform, opacity;',
      '}',
      '.shockwave.ring2 {',
      '  border-color: rgba(244, 168, 212, 0.76);',
      '  background: radial-gradient(circle, transparent 58%, rgba(244, 114, 182, 0.20) 88%, transparent 100%);',
      '}',
      // Flat hero elements (NO nested RenderSurface opacity animations!)
      '.hero-decor {',
      '  position: absolute; width: 286px; height: 286px;',
      '  display: flex; align-items: center; justify-content: center;',
      '  margin-top: -86px; opacity: 0; will-change: transform, opacity;',
      '}',
      '.orbit-ring {',
      '  position: absolute; width: 282px; height: 94px; border-radius: 50%;',
      '  border: 1.5px solid rgba(196, 181, 253, 0.56); transform: rotate(-14deg);',
      '}',
      '.orbit-ring.r2 {',
      '  width: 248px; height: 78px; border-color: rgba(253, 224, 71, 0.44); transform: rotate(12deg);',
      '}',
      '.hero-glow {',
      '  position: absolute; width: 380px; height: 380px; border-radius: 50%;',
      '  background: radial-gradient(circle, rgba(167,139,250,0.34) 0%, rgba(125,211,252,0.14) 30%, rgba(192,132,252,0.04) 50%, transparent 66%);',
      '}',
      '.hero-meta {',
      '  position: absolute; margin-top: 196px; display: flex; flex-direction: column; align-items: center;',
      '  opacity: 0; will-change: transform, opacity;',
      '}',
      '.brand-row {',
      '  display: flex; align-items: center; gap: 10px;',
      '  font-size: 13px; font-weight: 700; letter-spacing: 3.6px; text-transform: uppercase;',
      '  background: linear-gradient(90deg, #bae6fd 0%, #ddd6fe 45%, #fde68a 75%, #fbcfe8 100%);',
      '  -webkit-background-clip: text; background-clip: text; color: transparent;',
      '}',
      '.brand-star { width: 15px; height: 15px; display: inline-block; }',
      '.greeting {',
      '  margin-top: 10px; font-size: 16px; font-weight: 500; letter-spacing: 0.5px;',
      '  color: rgba(244, 240, 255, 0.95);',
      '}',
      '.progress-track {',
      '  margin-top: 16px; width: 240px; height: 3px; border-radius: 999px;',
      '  background: rgba(255, 255, 255, 0.14); overflow: hidden;',
      '}',
      '.progress-fill {',
      '  height: 100%; width: 100%; border-radius: 999px; transform-origin: left center; transform: scaleX(0); will-change: transform;',
      '  background: linear-gradient(90deg, #38bdf8 0%, #a78bfa 50%, #f472b6 82%, #fde68a 100%);',
      '}',
      // Single unified GPU-composited Gemini Neko actor (welcomes in center, then glides straight to pixel neko!)
      '.hero-actor {',
      '  position: fixed; left: 0; top: 0; z-index: 6; pointer-events: none; opacity: 0;',
      '  width: 248px; height: 250px; transform-origin: center center; will-change: transform, opacity;',
      '}',
      '.hero-actor .actor-halo {',
      '  position: absolute; inset: -42%; border-radius: 50%; pointer-events: none;',
      '  background: radial-gradient(circle, var(--hero-halo1, rgba(125,211,252,0.34)) 0%, var(--hero-halo2, rgba(244,114,182,0.14)) 36%, transparent 64%);',
      '}',
      '.hero-actor img {',
      '  position: relative; z-index: 1; width: 100%; height: 100%; object-fit: contain; display: block;',
      '}',
      '.touch-ring {',
      '  position: fixed; left: 0; top: 0; width: 72px; height: 72px;',
      '  margin-left: -36px; margin-top: -36px; border-radius: 50%; pointer-events: none; z-index: 5;',
      '  border: 2px solid var(--rcol);',
      '  background: radial-gradient(circle, transparent 56%, var(--rbg) 88%, transparent 100%);',
      '  opacity: 0; will-change: transform, opacity;',
      '}',
      '.skip-hint {',
      '  position: fixed; right: 24px; bottom: 20px; z-index: 8;',
      '  padding: 5px 12px; border-radius: 999px; font-size: 11px; letter-spacing: 0.4px;',
      '  color: rgba(226, 218, 255, 0.78); background: rgba(18, 12, 38, 0.72);',
      '  border: 1px solid rgba(196, 181, 253, 0.28); pointer-events: auto; cursor: pointer;',
      '}',
      '.skip-hint:hover { color: #ffffff; border-color: rgba(196, 181, 253, 0.58); }',
      'video.custom-vid { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; background: #05040d; }',
      '@keyframes skyMeteor {',
      '  0% { opacity: 0; transform: translate3d(140px, -84px, 0) rotate(-31deg) scaleX(0.35); }',
      '  12% { opacity: 0.96; transform: translate3d(40px, -24px, 0) rotate(-31deg) scaleX(1.0); }',
      '  70% { opacity: 0.92; transform: translate3d(-460px, 276px, 0) rotate(-31deg) scaleX(1.06); }',
      '  92% { opacity: 0; transform: translate3d(-620px, 372px, 0) rotate(-31deg) scaleX(0.7); }',
      '  100% { opacity: 0; transform: translate3d(-620px, 372px, 0) rotate(-31deg) scaleX(0.7); }',
      '}',
    ].join('\n');
    shadow.appendChild(style);

    var stage = doc.createElement('div');
    stage.className = 'stage';
    shadow.appendChild(stage);

    var timers = [];
    var anims = [];
    var stopAudioFn = null;
    var dismissed = false;
    var hiddenNekoStageEl = null;

    function trackAnim(a) {
      if (a) anims.push(a);
      return a;
    }

    function restorePixelNekoVisibility() {
      if (hiddenNekoStageEl) {
        try {
          hiddenNekoStageEl.style.opacity = '';
          hiddenNekoStageEl.style.transition = '';
        } catch (_) {}
        hiddenNekoStageEl = null;
      }
    }

    function dismiss(instant) {
      if (dismissed) return;
      dismissed = true;
      isPlaying = false;
      for (var i = 0; i < timers.length; i++) clearTimeout(timers[i]);
      timers = [];
      if (stopAudioFn) { stopAudioFn(); stopAudioFn = null; }
      W.removeEventListener('keydown', onKeyDown, true);
      restorePixelNekoVisibility();
      if (instant) {
        for (var a = 0; a < anims.length; a++) { try { anims[a].cancel(); } catch (_) {} }
        anims = [];
        stopCurrent();
        return;
      }
      stage.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, fill: 'forwards' });
      timers.push(setTimeout(function () {
        for (var k = 0; k < anims.length; k++) { try { anims[k].cancel(); } catch (_) {} }
        anims = [];
        stopCurrent();
      }, 340));
    }

    function onKeyDown(ev) {
      if (!skippable) return;
      if (ev.key === 'Escape' || ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        dismiss(false);
      }
    }

    var hintEl = null;
    if (skippable) {
      W.addEventListener('keydown', onKeyDown, true);
      stage.addEventListener('click', function () { dismiss(false); });
      hintEl = doc.createElement('div');
      hintEl.className = 'skip-hint';
      hintEl.textContent = '按 Esc 或点击跳过';
      hintEl.addEventListener('click', function (ev) { ev.stopPropagation(); dismiss(false); });
      stage.appendChild(hintEl);
    }

    activeCleanup = function () {
      for (var i = 0; i < timers.length; i++) clearTimeout(timers[i]);
      timers = [];
      for (var a = 0; a < anims.length; a++) { try { anims[a].cancel(); } catch (_) {} }
      anims = [];
      if (stopAudioFn) { stopAudioFn(); stopAudioFn = null; }
      W.removeEventListener('keydown', onKeyDown, true);
      restorePixelNekoVisibility();
    };

    // Custom MP4/WebM video mode
    if (mode === 'custom-video' && cfg.videoUrl) {
      var vid = doc.createElement('video');
      vid.className = 'custom-vid';
      vid.src = cfg.videoUrl;
      vid.autoplay = true;
      vid.playsInline = true;
      vid.muted = Boolean(cfg.videoMuted);
      vid.volume = clamp(cfg.soundVolume, 0, 1, 0.5);
      vid.addEventListener('ended', function () { dismiss(false); });
      vid.addEventListener('error', function () { dismiss(false); });
      stage.insertBefore(vid, stage.firstChild);
      vid.play().catch(function () {
        vid.muted = true;
        vid.play().catch(function () {});
      });
      timers.push(setTimeout(function () { dismiss(false); }, Math.max(totalMs, 4000)));
      doc.body.appendChild(host);
      activeOverlay = host;
      isPlaying = true;
      return { played: true, mode: mode, durationMs: totalMs };
    }

    // 1) Flat Backdrop (no children -> zero RenderSurface!)
    var backdrop = doc.createElement('div');
    backdrop.className = 'backdrop';
    stage.appendChild(backdrop);

    // 2) 10 lean romantic diagonal shooting stars (siblings directly under stage)
    var mGrads = [
      { g: 'linear-gradient(90deg, #ffffff 0%, rgba(125,211,252,0.96) 22%, rgba(167,139,250,0.48) 60%, transparent 100%)', glow: 'rgba(125,211,252,0.92)' },
      { g: 'linear-gradient(90deg, #ffffff 0%, rgba(221,214,254,0.96) 24%, rgba(139,92,246,0.46) 60%, transparent 100%)', glow: 'rgba(192,132,252,0.92)' },
      { g: 'linear-gradient(90deg, #ffffff 0%, rgba(254,240,138,0.96) 20%, rgba(244,114,182,0.46) 58%, transparent 100%)', glow: 'rgba(253,224,71,0.90)' },
      { g: 'linear-gradient(90deg, #ffffff 0%, rgba(251,207,232,0.96) 22%, rgba(167,139,250,0.46) 60%, transparent 100%)', glow: 'rgba(244,114,182,0.90)' },
    ];
    var mSpecs = [
      { l: 20, t: 8,  len: 180, th: 2.1, dur: 2.5, del: 0.2, gi: 0 },
      { l: 38, t: 14, len: 220, th: 2.4, dur: 2.9, del: 1.3, gi: 1 },
      { l: 56, t: 6,  len: 165, th: 2.0, dur: 2.3, del: 0.6, gi: 2 },
      { l: 74, t: 12, len: 235, th: 2.5, dur: 3.1, del: 1.9, gi: 0 },
      { l: 92, t: 16, len: 205, th: 2.3, dur: 2.7, del: 0.4, gi: 3 },
      { l: 28, t: 38, len: 170, th: 1.9, dur: 2.4, del: 1.6, gi: 3 },
      { l: 58, t: 30, len: 205, th: 2.2, dur: 2.8, del: 0.8, gi: 2 },
      { l: 82, t: 36, len: 225, th: 2.4, dur: 3.0, del: 1.1, gi: 0 },
      { l: 96, t: 28, len: 245, th: 2.5, dur: 3.2, del: 2.1, gi: 1 },
      { l: 68, t: 54, len: 180, th: 2.0, dur: 2.6, del: 0.5, gi: 2 },
    ];
    var meteorEls = [];
    for (var mi = 0; mi < mSpecs.length; mi++) {
      var ms = mSpecs[mi];
      var mEl = doc.createElement('span');
      mEl.className = 'meteor';
      mEl.style.setProperty('--ml', ms.l + '%');
      mEl.style.setProperty('--mt', ms.t + '%');
      mEl.style.setProperty('--mlen', ms.len + 'px');
      mEl.style.setProperty('--mth', ms.th + 'px');
      mEl.style.setProperty('--mdur', ms.dur + 's');
      mEl.style.setProperty('--mdel', (-ms.del) + 's');
      mEl.style.setProperty('--mcnt', '2');
      mEl.style.setProperty('--mgrad', mGrads[ms.gi].g);
      mEl.style.setProperty('--mglow', mGrads[ms.gi].glow);
      stage.appendChild(mEl);
      meteorEls.push(mEl);
    }

    // 3) Center Stage (flat sibling actors, no nested opacity surfaces)
    var center = doc.createElement('div');
    center.className = 'center-layer';
    stage.appendChild(center);

    var ring1 = doc.createElement('div');
    ring1.className = 'shockwave';
    var ring2 = doc.createElement('div');
    ring2.className = 'shockwave ring2';
    center.appendChild(ring1);
    center.appendChild(ring2);

    var starWrap = doc.createElement('div');
    starWrap.className = 'gemini-star-wrap';
    starWrap.innerHTML =
      '<div class="star-halo"></div>' +
      '<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">' +
      '<defs><linearGradient id="gmStarGrad" x1="0%" y1="0%" x2="100%" y2="100%">' +
      '<stop offset="0%" stop-color="#38BDF8"/>' +
      '<stop offset="38%" stop-color="#A78BFA"/>' +
      '<stop offset="72%" stop-color="#F472B6"/>' +
      '<stop offset="100%" stop-color="#FDE68A"/>' +
      '</linearGradient></defs>' +
      '<path d="M60 4 C64 42 78 56 116 60 C78 64 64 78 60 116 C56 78 42 64 4 60 C42 56 56 42 60 4 Z" fill="url(#gmStarGrad)"/>' +
      '<path d="M60 22 C62 46 74 58 98 60 C74 62 62 74 60 98 C58 74 46 62 22 60 C46 58 58 46 60 22 Z" fill="#FFFFFF" opacity="0.92"/>' +
      '</svg>';
    center.appendChild(starWrap);

    var heroDecor = null;
    var heroMeta = null;
    var progFill = null;
    var heroActor = null;

    if (mode !== 'star-flash') {
      heroDecor = doc.createElement('div');
      heroDecor.className = 'hero-decor';
      heroDecor.innerHTML = '<div class="hero-glow"></div><div class="orbit-ring"></div><div class="orbit-ring r2"></div>';
      center.appendChild(heroDecor);

      var brandLabel = (heroAsset && heroAsset.brand) ? String(heroAsset.brand) : 'ANTIGRAVITY · GEMINI';
      var brandStar1 = (heroAsset && heroAsset.accent) ? String(heroAsset.accent) : '#7DD3FC';
      var brandStar2 = (heroAsset && heroAsset.accent2) ? String(heroAsset.accent2) : '#FDE68A';
      heroMeta = doc.createElement('div');
      heroMeta.className = 'hero-meta';
      heroMeta.innerHTML =
        '<div class="brand-row">' +
          '<svg class="brand-star" viewBox="0 0 24 24"><path d="M12 1 C13 9 15 11 23 12 C15 13 13 15 12 23 C11 15 9 13 1 12 C9 11 11 9 12 1 Z" fill="' + brandStar1 + '"/></svg>' +
          '<span></span>' +
          '<svg class="brand-star" viewBox="0 0 24 24"><path d="M12 1 C13 9 15 11 23 12 C15 13 13 15 12 23 C11 15 9 13 1 12 C9 11 11 9 12 1 Z" fill="' + brandStar2 + '"/></svg>' +
        '</div>' +
        '<div class="greeting"></div>' +
        '<div class="progress-track"><div class="progress-fill"></div></div>';
      heroMeta.querySelector('.brand-row span').textContent = brandLabel;
      heroMeta.querySelector('.greeting').textContent = greeting;
      progFill = heroMeta.querySelector('.progress-fill');
      center.appendChild(heroMeta);

      if (heroAsset && heroAsset.dataUri) {
        heroActor = doc.createElement('div');
        heroActor.className = 'hero-actor';
        if (heroAsset.accent) {
          heroActor.style.setProperty('--hero-halo1', 'color-mix(in srgb, ' + heroAsset.accent + ' 42%, transparent)');
        }
        if (heroAsset.accent2) {
          heroActor.style.setProperty('--hero-halo2', 'color-mix(in srgb, ' + heroAsset.accent2 + ' 20%, transparent)');
        }
        heroActor.innerHTML = '<div class="actor-halo"></div>';
        var actorImg = doc.createElement('img');
        actorImg.decoding = 'sync';
        actorImg.src = heroAsset.dataUri;
        actorImg.alt = '';
        actorImg.draggable = false;
        heroActor.appendChild(actorImg);
        stage.appendChild(heroActor);
      }
    }

    // Measure live landing target before appending overlay (lands straight onto matching AI girl on composer!)
    var preTarget = resolveLandingTarget(vw, vh, heroAsset && heroAsset.charId);

    doc.body.appendChild(host);
    activeOverlay = host;
    isPlaying = true;

    if (cfg.soundEnabled) {
      stopAudioFn = playStarlightChime(cfg.soundVolume, mode, durSec);
    }

    var tBurstMs = Math.round(totalMs * 0.30);
    var tHeroMs  = Math.round(totalMs * (mode === 'star-flash' ? 0.70 : 0.38));
    var tLandMs  = Math.round(totalMs * (mode === 'star-flash' ? 0.80 : 0.67));
    var landDurMs = Math.max(900, totalMs - tLandMs);

    // Short 260ms fade-in then static opaque (enables Chromium occlusion culling across Acts 1-3!),
    // followed by a separate smooth Act 4 fade-out to reveal the live desktop.
    var fadeInAnim = backdrop.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
    trackAnim(fadeInAnim);
    timers.push(setTimeout(function () {
      if (dismissed) return;
      backdrop.style.willChange = 'opacity';
      trackAnim(backdrop.animate([{ opacity: 1 }, { opacity: 0 }], { duration: Math.round(landDurMs * 0.60), easing: 'ease-in-out', fill: 'forwards' }));
    }, tLandMs));

    if (hintEl) {
      trackAnim(hintEl.animate([{ opacity: 0.9 }, { opacity: 0 }], { delay: tLandMs, duration: Math.round(landDurMs * 0.38), fill: 'forwards' }));
    }

    // Helper: spawn a temporary sparkle only when needed and auto-remove right after finish!
    var sparkCols = ['#ffffff', '#bae6fd', '#7dd3fc', '#c4b5fd', '#f9a8d4', '#fde68a'];
    function spawnTempSpark(x0, y0, x1, y1, size, col, isStar, delay, dur) {
      var sp = doc.createElement('span');
      sp.className = 'spark ' + (isStar ? 'star' : 'dot');
      sp.style.setProperty('--ssz', size + 'px');
      sp.style.setProperty('--scol', col);
      stage.appendChild(sp);
      var a = sp.animate([
        { transform: 'translate3d(' + x0.toFixed(1) + 'px,' + y0.toFixed(1) + 'px,0) scale(0.25) rotate(0deg)', opacity: 0 },
        { transform: 'translate3d(' + ((x0 + x1) * 0.5).toFixed(1) + 'px,' + ((y0 + y1) * 0.5).toFixed(1) + 'px,0) scale(1.2) rotate(40deg)', opacity: 0.96, offset: 0.24 },
        { transform: 'translate3d(' + x1.toFixed(1) + 'px,' + y1.toFixed(1) + 'px,0) scale(0.25) rotate(105deg)', opacity: 0 },
      ], { delay: delay, duration: dur, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' });
      trackAnim(a);
      a.onfinish = function () { if (sp.parentNode) sp.parentNode.removeChild(sp); };
    }

    // Act 1 -> Act 2: Twin Hero Comets curving gracefully to screen center (auto-removed on finish!)
    function launchHeroComet(spec) {
      var comet = doc.createElement('div');
      comet.className = 'hero-comet';
      comet.innerHTML = '<span class="flare-v"></span>';
      comet.style.setProperty('--clen', spec.len + 'px');
      comet.style.setProperty('--cgrad', spec.grad);
      comet.style.setProperty('--cglow', spec.glow);
      stage.appendChild(comet);

      var kfs = [];
      var samples = 14;
      for (var i = 0; i <= samples; i++) {
        var raw = i / samples;
        var t = easeInOutCubic(raw);
        var x = quadBezier(spec.sx, spec.cx, spec.ex, t);
        var y = quadBezier(spec.sy, spec.cy, spec.ey, t);
        var tNext = Math.min(1, t + 0.03);
        var x2 = quadBezier(spec.sx, spec.cx, spec.ex, tNext);
        var y2 = quadBezier(spec.sy, spec.cy, spec.ey, tNext);
        var angDeg = Math.atan2(y - y2, x - x2) * (180 / Math.PI);
        var op = raw < 0.10 ? (raw / 0.10) : (raw > 0.88 ? (1 - raw) / 0.12 : 1);
        var scX = raw < 0.18 ? (0.35 + (raw / 0.18) * 0.65) : (raw > 0.84 ? (1 - (raw - 0.84) / 0.16 * 0.55) : 1.04);
        kfs.push({
          transform: 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + angDeg.toFixed(1) + 'deg) scaleX(' + scX.toFixed(2) + ')',
          opacity: Number(op.toFixed(3)),
          offset: raw,
        });
      }
      var anim = comet.animate(kfs, { delay: spec.delay, duration: spec.dur, easing: 'linear', fill: 'forwards' });
      trackAnim(anim);
      anim.onfinish = function () { if (comet.parentNode) comet.parentNode.removeChild(comet); };
    }

    var cxMid = vw * 0.50;
    var cyMid = vh * 0.48;
    launchHeroComet({
      sx: vw * 0.96, sy: vh * 0.07, cx: vw * 0.72, cy: vh * 0.16, ex: cxMid, ey: cyMid,
      len: 330, delay: Math.round(totalMs * 0.04), dur: Math.round(totalMs * 0.28),
      grad: 'linear-gradient(90deg, #ffffff 0%, rgba(125,211,252,0.98) 18%, rgba(167,139,250,0.72) 52%, transparent 100%)',
      glow: 'rgba(125,211,252,0.92)',
    });
    launchHeroComet({
      sx: vw * 0.05, sy: vh * 0.13, cx: vw * 0.29, cy: vh * 0.18, ex: cxMid, ey: cyMid,
      len: 300, delay: Math.round(totalMs * 0.08), dur: Math.round(totalMs * 0.25),
      grad: 'linear-gradient(90deg, #ffffff 0%, rgba(254,240,138,0.98) 16%, rgba(244,114,182,0.76) 50%, transparent 100%)',
      glow: 'rgba(244,114,182,0.90)',
    });

    // Act 2: Gemini 4-point Star convergence bloom + dual shockwaves + 14 on-demand burst stars
    var burstDur = Math.round(totalMs * 0.21);
    var starAnim = starWrap.animate([
      { opacity: 0, transform: 'scale(0.18) rotate(-32deg)', offset: 0 },
      { opacity: 1, transform: 'scale(1.26) rotate(32deg)', offset: 0.42 },
      { opacity: 0.92, transform: 'scale(1.02) rotate(68deg)', offset: 0.66 },
      { opacity: 0, transform: 'scale(0.62) rotate(112deg)', offset: 1 },
    ], { delay: tBurstMs, duration: burstDur, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' });
    trackAnim(starAnim);
    starAnim.onfinish = function () { if (starWrap.parentNode) starWrap.parentNode.removeChild(starWrap); };

    var r1Anim = ring1.animate([
      { opacity: 0.88, transform: 'scale(0.25)' },
      { opacity: 0, transform: 'scale(5.4)' },
    ], { delay: tBurstMs, duration: Math.round(burstDur * 0.92), easing: 'cubic-bezier(0.16, 0.86, 0.32, 1)', fill: 'forwards' });
    trackAnim(r1Anim);
    r1Anim.onfinish = function () { if (ring1.parentNode) ring1.parentNode.removeChild(ring1); };

    var r2Anim = ring2.animate([
      { opacity: 0.74, transform: 'scale(0.25)' },
      { opacity: 0, transform: 'scale(4.5)' },
    ], { delay: tBurstMs + 130, duration: Math.round(burstDur * 0.90), easing: 'cubic-bezier(0.16, 0.86, 0.32, 1)', fill: 'forwards' });
    trackAnim(r2Anim);
    r2Anim.onfinish = function () { if (ring2.parentNode) ring2.parentNode.removeChild(ring2); };

    timers.push(setTimeout(function () {
      if (dismissed) return;
      for (var b = 0; b < 14; b++) {
        var ang = (Math.PI * 2 * b) / 14 + ((b % 3) - 1) * 0.08;
        var dist = 105 + (b % 4) * 45;
        spawnTempSpark(
          cxMid, cyMid,
          cxMid + Math.cos(ang) * dist, cyMid + Math.sin(ang) * dist,
          b % 2 === 0 ? 12 : 5,
          sparkCols[b % sparkCols.length],
          b % 2 === 0,
          (b % 3) * 24,
          1050
        );
      }
    }, tBurstMs));

    // Act 3 -> Act 4: Unified Neko Actor (welcome at center -> seamless Bezier glide to pixel neko!)
    if (mode !== 'star-flash') {
      var heroCx = vw * 0.5;
      var heroCy = vh * 0.5 - 43;
      var actorW = 246;
      var actorH = 225;

      if (heroDecor) {
        trackAnim(heroDecor.animate([
          { opacity: 0, transform: 'scale(0.84)', offset: 0 },
          { opacity: 1, transform: 'scale(1)', offset: 0.22 },
          { opacity: 1, transform: 'scale(1.03)', offset: 0.82 },
          { opacity: 0, transform: 'scale(1.16)', offset: 1 },
        ], { delay: tHeroMs, duration: (tLandMs - tHeroMs) + 460, easing: 'ease-in-out', fill: 'forwards' }));
      }
      if (heroMeta) {
        trackAnim(heroMeta.animate([
          { opacity: 0, transform: 'translate3d(0, 14px, 0)', offset: 0 },
          { opacity: 1, transform: 'translate3d(0, 0, 0)', offset: 0.22 },
          { opacity: 1, transform: 'translate3d(0, 0, 0)', offset: 0.84 },
          { opacity: 0, transform: 'translate3d(0, -10px, 0)', offset: 1 },
        ], { delay: tHeroMs + 60, duration: (tLandMs - tHeroMs) + 380, easing: 'ease-in-out', fill: 'forwards' }));
      }
      if (progFill) {
        trackAnim(progFill.animate([
          { transform: 'scaleX(0)' },
          { transform: 'scaleX(1)' },
        ], { delay: tHeroMs + 140, duration: Math.max(400, tLandMs - tHeroMs - 160), easing: 'linear', fill: 'forwards' }));
      }

      if (heroActor) {
        var baseTx = (heroCx - actorW * 0.5).toFixed(2);
        var baseTy = (heroCy - actorH * 0.5).toFixed(2);
        var baseTyUp = (heroCy - actorH * 0.5 - 6).toFixed(2);
        heroActor.style.transform = 'translate3d(' + baseTx + 'px,' + baseTy + 'px,0)';

        // Act 3 gentle entrance + subtle floating breath
        trackAnim(heroActor.animate([
          { opacity: 0, transform: 'translate3d(' + baseTx + 'px,' + (heroCy - actorH * 0.5 + 18).toFixed(2) + 'px,0) scale(0.92)', offset: 0 },
          { opacity: 1, transform: 'translate3d(' + baseTx + 'px,' + baseTy + 'px,0) scale(1)', offset: 0.30 },
          { opacity: 1, transform: 'translate3d(' + baseTx + 'px,' + baseTyUp + 'px,0) scale(1)', offset: 0.65 },
          { opacity: 1, transform: 'translate3d(' + baseTx + 'px,' + baseTy + 'px,0) scale(1)', offset: 1 },
        ], { delay: tHeroMs, duration: Math.max(400, tLandMs - tHeroMs), easing: 'ease-in-out', fill: 'forwards' }));

        // Act 4 seamless landing onto the pixel neko's exact live coordinates
        timers.push(setTimeout(function () {
          if (dismissed) return;

          // Clear ambient meteors smoothly so only the descending neko glows above the live desktop
          for (var k = 0; k < meteorEls.length; k++) {
            if (meteorEls[k].parentNode) meteorEls[k].parentNode.removeChild(meteorEls[k]);
          }
          meteorEls = [];

          var target = resolveLandingTarget(vw, vh, heroAsset && heroAsset.charId) || preTarget;
          if (target.hasPixelNeko && target.stageEl) {
            hiddenNekoStageEl = target.stageEl;
            hiddenNekoStageEl.style.transition = 'none';
            hiddenNekoStageEl.style.opacity = '0';
          }

          var glideDelay = Math.round(landDurMs * 0.05);
          var glideDur = Math.round(landDurMs * 0.70);
          var blendDur = Math.round(landDurMs * 0.21);
          var ctrlX = (heroCx + target.cx) * 0.5 + (target.cx >= heroCx ? -38 : 38);
          var ctrlY = Math.min(heroCy, target.cy) - 52;
          var targetScale = target.width / actorW;

          var flyKfs = [];
          var steps = 18;
          for (var i = 0; i <= steps; i++) {
            var raw = i / steps;
            var ft = easeInOutQuart(raw);
            var cx = quadBezier(heroCx, ctrlX, target.cx, ft);
            var cy = quadBezier(heroCy, ctrlY, target.cy, ft);
            var sc = 1 + (targetScale - 1) * ft;
            var tilt = Math.sin(ft * Math.PI) * (target.cx >= heroCx ? 5.0 : -5.0);
            flyKfs.push({
              transform: 'translate3d(' + (cx - actorW * 0.5).toFixed(2) + 'px,' + (cy - actorH * 0.5).toFixed(2) + 'px,0) scale(' + sc.toFixed(4) + ') rotate(' + tilt.toFixed(2) + 'deg)',
              opacity: 1,
              offset: raw,
            });
          }
          trackAnim(heroActor.animate(flyKfs, { delay: glideDelay, duration: glideDur, easing: 'linear', fill: 'forwards' }));

          // 10 delicate starlight tail sparks along the glide arc
          for (var s2 = 1; s2 <= 10; s2++) {
            var rawS = s2 / 11;
            var ftS = easeInOutQuart(rawS);
            var px = quadBezier(heroCx, ctrlX, target.cx, ftS) + ((s2 % 3) - 1) * 10;
            var py = quadBezier(heroCy, ctrlY, target.cy, ftS) + ((s2 % 2) ? 8 : -8);
            spawnTempSpark(
              px, py,
              px + ((s2 % 2) ? -18 : 18), py - 18,
              s2 % 2 === 0 ? 11 : 5,
              sparkCols[s2 % sparkCols.length],
              s2 % 2 === 0,
              glideDelay + Math.round(rawS * glideDur * 0.92),
              680
            );
          }

          // Touchdown rings + seamless cross-dissolve into pixel neko
          var touchAt = glideDelay + glideDur - 35;
          timers.push(setTimeout(function () {
            if (dismissed) return;
            var rColors = [
              { c: 'rgba(125,211,252,0.92)', bg: 'rgba(125,211,252,0.22)', maxS: 2.5, del: 0 },
              { c: 'rgba(244,168,212,0.88)', bg: 'rgba(244,114,182,0.20)', maxS: 1.9, del: 70 },
            ];
            for (var ri = 0; ri < rColors.length; ri++) {
              var rc = rColors[ri];
              var tr = doc.createElement('div');
              tr.className = 'touch-ring';
              tr.style.setProperty('--rcol', rc.c);
              tr.style.setProperty('--rbg', rc.bg);
              stage.appendChild(tr);
              var ta = tr.animate([
                { transform: 'translate3d(' + target.cx.toFixed(1) + 'px,' + target.cy.toFixed(1) + 'px,0) scale(0.35)', opacity: 0.92 },
                { transform: 'translate3d(' + target.cx.toFixed(1) + 'px,' + target.cy.toFixed(1) + 'px,0) scale(' + rc.maxS + ')', opacity: 0 },
              ], { delay: rc.del, duration: 500, easing: 'cubic-bezier(0.16, 0.86, 0.32, 1)', fill: 'forwards' });
              trackAnim(ta);
            }
            for (var tb = 0; tb < 10; tb++) {
              var tang = (Math.PI * 2 * tb) / 10;
              var td = 42 + (tb % 3) * 16;
              spawnTempSpark(
                target.cx, target.cy,
                target.cx + Math.cos(tang) * td, target.cy + Math.sin(tang) * td - 8,
                tb % 2 === 0 ? 10 : 4.5,
                sparkCols[tb % sparkCols.length],
                tb % 2 === 0,
                0,
                480
              );
            }
            trackAnim(heroActor.animate([{ opacity: 1 }, { opacity: 0 }], { duration: blendDur, easing: 'ease-in-out', fill: 'forwards' }));
            if (hiddenNekoStageEl) {
              hiddenNekoStageEl.style.transition = 'opacity ' + blendDur + 'ms ease-in-out';
              hiddenNekoStageEl.style.opacity = '1';
            }
          }, touchAt));
        }, tLandMs));
      }
    }

    timers.push(setTimeout(function () {
      restorePixelNekoVisibility();
      dismiss(true);
    }, totalMs + 120));

    return { played: true, mode: mode, durationMs: totalMs };
  }

  W[API_KEY] = {
    version: VERSION,
    play: play,
    stop: stopCurrent,
    status: function () {
      return {
        installed: true,
        version: VERSION,
        isPlaying: isPlaying,
        playedOnce: Boolean(W.__agyBootIntroPlayed),
      };
    },
    destroy: function () {
      stopCurrent();
      try { delete W[API_KEY]; } catch (_) { W[API_KEY] = undefined; }
      return { destroyed: true };
    },
  };

  return W[API_KEY].status();
})();
