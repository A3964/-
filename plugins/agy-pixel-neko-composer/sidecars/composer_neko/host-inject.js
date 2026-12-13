// Host frosted glass composer & draggable chibi pixel-art purple cat microkernel for Antigravity.
// Pure runtime CDP injection: zero app.asar writes, zero config.json writes, clean teardown.

(function agyPixelNekoKernelMain() {
  'use strict';

  var VERSION = '4.3.0';
  var W = typeof window !== 'undefined' ? window : null;
  if (!W || !W.document) return { installed: false, reason: 'no-window' };
  if (W.top && W !== W.top) return { installed: false, reason: 'subframe' };
  var doc = W.document;

  var API_KEY = '__agyPixelNeko';
  var STYLE_ID = 'agy-pixel-neko-css';
  var STAGE_ID = 'agy-pixel-neko-stage';
  var METEOR_ID = 'agy-pixel-neko-meteors';
  var ROOT_ATTR = 'data-agy-pixel-neko';
  var STATE_ATTR = 'data-agy-neko-state';
  var TINT_ATTR = 'data-agy-neko-tint';

  var DEFAULT_CONFIG = {
    enabled: true,
    tintPreset: 'lavender-smoke', // 'lavender-smoke' | 'ice-clear' | 'midnight-glass'
    glassOpacity: 0.34,           // 0.06 ~ 0.80
    glassBlur: 18,                // 2 ~ 36 px
    glassSaturate: 165,           // 100 ~ 220 %
    borderGlow: 0.55,             // 0 ~ 1
    catEnabled: true,
    catPalette: 'gemini-classic',
    catScale: 0.85,               // 0.45 ~ 2.0 (96x88 high-bit pixel art)
    catPosX: 82,                  // 4 ~ 96 % along composer top rim
    catOffsetY: 0,                // vertical free-drag offset in px (0 = half-body perched on rim)
    meteorEnabled: true,          // pure-CSS GPU meteor shower above composer & around neko
    meteorIntensity: 0.8,         // 0.2 ~ 1.2
    wishBurstEnabled: true,       // twin wish meteor burst when sending a message
    showStatusTag: true,
    sleepAfterSec: 45,
    previewState: 'auto',
  };

  var TINT_PRESETS = {
    'lavender-smoke': {
      bgRgb: '24, 18, 42',
      sheenTop: 'rgba(216, 188, 255, 0.22)',
      sheenMid: 'rgba(142, 108, 239, 0.07)',
      borderRgb: '188, 152, 255',
      glowRgb: '155, 114, 255',
      specular: 'rgba(244, 232, 255, 0.36)',
    },
    'ice-clear': {
      bgRgb: '18, 22, 34',
      sheenTop: 'rgba(255, 255, 255, 0.20)',
      sheenMid: 'rgba(186, 224, 255, 0.05)',
      borderRgb: '215, 232, 255',
      glowRgb: '167, 139, 250',
      specular: 'rgba(255, 255, 255, 0.42)',
    },
    'midnight-glass': {
      bgRgb: '14, 11, 26',
      sheenTop: 'rgba(167, 139, 250, 0.16)',
      sheenMid: 'rgba(79, 70, 229, 0.05)',
      borderRgb: '147, 112, 240',
      glowRgb: '124, 58, 237',
      specular: 'rgba(216, 180, 254, 0.26)',
    },
  };

  var STATE_META = {
    idle:     { tag: '待机中',   frames: ['idle_1', 'idle_2'],         intervalMs: 880, blinkFrame: 'idle_blink' },
    drag:     { tag: '被拎起来啦!', frames: ['drag_1', 'drag_2'],      intervalMs: 210 },
    sleep:    { tag: '打盹 zZ',  frames: ['sleep_1', 'sleep_2'],       intervalMs: 1150 },
    typing:   { tag: '看着你写', frames: ['typing_1', 'typing_2'],     intervalMs: 300 },
    thinking: { tag: '思考中…',  frames: ['thinking_1', 'thinking_2'], intervalMs: 560 },
    working:  { tag: '敲代码中', frames: ['working_1', 'working_2'],   intervalMs: 170 },
    waiting:  { tag: '等你确认!', frames: ['waiting_1', 'waiting_2'],  intervalMs: 350 },
    done:     { tag: '搞定啦',   frames: ['done_1', 'done_2'],         intervalMs: 320 },
    pet:      { tag: '呼噜~',    frames: ['done_1', 'done_2'],         intervalMs: 250 },
  };

  if (W[API_KEY] && typeof W[API_KEY].destroy === 'function') {
    try { W[API_KEY].destroy(); } catch (_) {}
  }

  var config = Object.assign({}, DEFAULT_CONFIG);
  var sprites = {};
  var currentPalette = '';
  var currentState = 'idle';
  var frameIdx = 0;
  var lastTickAt = 0;
  var nextBlinkAt = Date.now() + 3400;
  var blinkUntil = 0;

  var lastActivityAt = Date.now();
  var lastTypingAt = 0;
  var wasRunning = false;
  var runStartedAt = 0;
  var lastRunStepCount = 0;
  var lastStepBumpAt = 0;
  var lastBodyTextLen = 0;
  var lastStreamGrowthAt = 0;
  var doneUntil = 0;
  var petUntil = 0;
  var lastWishBurstAt = 0;
  var wishGlowTimer = null;
  var pendingSendCheckTimer = null;

  // Interactive drag state (supports free dragging + automatic magnetic snap to composer rim)
  var dragActive = false;
  var dragMoved = false;
  var dragPointerId = null;
  var dragStartClientX = 0;
  var dragStartClientY = 0;
  var dragStartPosX = 82;
  var dragStartOffsetY = 0;
  var dragHostWidth = 768;
  var pendingPositionSync = null;

  var externalSignal = {
    updatedAt: 0,
    isThinking: false,
    waitState: '',
    waitToolName: '',
    steps: 0,
    isRunning: false,
  };

  var stageEl = null;
  var spriteEl = null;
  var tagEl = null;
  var meteorEl = null;
  var meteorAmbientEl = null;
  var meteorBurstLayerEl = null;
  var mountedHost = null;
  var animTimer = null;
  var stateTimer = null;
  var domObserver = null;
  var listenersBound = false;
  var destroyed = false;

  function clamp(num, min, max, fallback) {
    var n = Number(num);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function mergeConfig(patch) {
    var next = Object.assign({}, config, patch || {});
    next.enabled = next.enabled !== false;
    next.catEnabled = next.catEnabled !== false;
    next.meteorEnabled = next.meteorEnabled !== false;
    next.meteorIntensity = clamp(next.meteorIntensity, 0.2, 1.3, DEFAULT_CONFIG.meteorIntensity);
    next.wishBurstEnabled = next.wishBurstEnabled !== false;
    next.showStatusTag = next.showStatusTag !== false;
    next.tintPreset = TINT_PRESETS[next.tintPreset] ? next.tintPreset : 'lavender-smoke';
    next.glassOpacity = clamp(next.glassOpacity, 0.06, 0.80, DEFAULT_CONFIG.glassOpacity);
    next.glassBlur = clamp(next.glassBlur, 2, 36, DEFAULT_CONFIG.glassBlur);
    next.glassSaturate = clamp(next.glassSaturate, 100, 220, DEFAULT_CONFIG.glassSaturate);
    next.borderGlow = clamp(next.borderGlow, 0, 1, DEFAULT_CONFIG.borderGlow);
    next.catScale = clamp(next.catScale, 0.45, 2.2, DEFAULT_CONFIG.catScale);
    next.catPosX = clamp(next.catPosX, 4, 96, DEFAULT_CONFIG.catPosX);
    next.catOffsetY = clamp(next.catOffsetY, -520, 140, DEFAULT_CONFIG.catOffsetY);
    next.sleepAfterSec = clamp(next.sleepAfterSec, 15, 600, DEFAULT_CONFIG.sleepAfterSec);
    if (!next.previewState || (next.previewState !== 'auto' && !STATE_META[next.previewState])) {
      next.previewState = 'auto';
    }
    config = next;
  }

  function ensureSprites() {
    var art = W.__AGY_PIXEL_NEKO_ART__;
    if (!art || typeof art.buildPixelNekoSprites !== 'function') return;
    var palId = config.catPalette || 'gemini-classic';
    if (palId !== currentPalette || !sprites.idle_1) {
      sprites = art.buildPixelNekoSprites(palId);
      currentPalette = palId;
    }
  }

  function isFullBodyActive() {
    return currentState === 'drag';
  }

  function applyStagePosition() {
    if (!stageEl) return;
    var art = W.__AGY_PIXEL_NEKO_ART__ || {};
    var artW = art.WIDTH || 96;
    var halfH = art.HEIGHT || 88;
    var fullH = art.FULL_HEIGHT || 134;
    var full = isFullBodyActive();
    var wPx = Math.round(artW * config.catScale);
    var hPx = Math.round((full ? fullH : halfH) * config.catScale);

    if (spriteEl) {
      spriteEl.style.width = wPx + 'px';
      spriteEl.style.height = hPx + 'px';
    }
    stageEl.style.left = config.catPosX.toFixed(2) + '%';
    // Keep head anchored seamlessly when full body unfurls downward from behind the glass rim!
    var bodyDropComp = full ? Math.round((fullH - halfH) * config.catScale) : 0;
    var lift = dragActive ? -8 : 0;
    var y = Math.round((config.catOffsetY || 0) + bodyDropComp + lift);
    stageEl.style.transform = 'translateX(-50%) translateY(' + y + 'px)';
    if (meteorEl) {
      meteorEl.style.setProperty('--neko-x', config.catPosX.toFixed(1) + '%');
    }
  }

  function buildCss() {
    var tint = TINT_PRESETS[config.tintPreset] || TINT_PRESETS['lavender-smoke'];
    var alpha = config.glassOpacity.toFixed(2);
    var blurPx = Math.round(config.glassBlur);
    var satPct = Math.round(config.glassSaturate);
    var glow = config.borderGlow;
    var borderAlpha = (0.18 + glow * 0.30).toFixed(2);
    var focusBorderAlpha = (0.34 + glow * 0.42).toFixed(2);
    var glowAlpha = (0.10 + glow * 0.28).toFixed(2);
    var artW = (W.__AGY_PIXEL_NEKO_ART__ && W.__AGY_PIXEL_NEKO_ART__.WIDTH) || 96;
    var artH = (W.__AGY_PIXEL_NEKO_ART__ && W.__AGY_PIXEL_NEKO_ART__.HEIGHT) || 88;
    var catW = Math.round(artW * config.catScale);
    var catH = Math.round(artH * config.catScale);

    var H = 'html[' + ROOT_ATTR + '="on"]';
    var BOX = '#antigravity\\.agentSidePanelInputBox';

    return [
      '/* agy-pixel-neko-composer v' + VERSION + ' */',
      H + ' ' + BOX + ' {',
      '  position: relative !important;',
      '  isolation: isolate !important;',
      '  overflow: visible !important;',
      '  background: transparent !important;',
      '  background-color: transparent !important;',
      '  background-image: none !important;',
      '  backdrop-filter: none !important;',
      '  -webkit-backdrop-filter: none !important;',
      '  border: 1px solid rgba(' + tint.borderRgb + ', ' + borderAlpha + ') !important;',
      '  border-radius: 18px !important;',
      '  box-shadow: 0 12px 32px rgba(4, 3, 12, 0.34), 0 0 22px rgba(' + tint.glowRgb + ', ' + (glow * 0.14).toFixed(2) + ') !important;',
      '  transition: border-color 260ms ease, box-shadow 260ms ease !important;',
      '}',
      H + ' ' + BOX + '::before {',
      '  content: "" !important;',
      '  position: absolute !important;',
      '  inset: 0 !important;',
      '  z-index: -1 !important;',
      '  border-radius: inherit !important;',
      '  pointer-events: none !important;',
      '  background-color: rgba(' + tint.bgRgb + ', ' + alpha + ') !important;',
      '  background-image: linear-gradient(168deg, ' + tint.sheenTop + ' 0%, ' + tint.sheenMid + ' 42%, rgba(8, 6, 18, 0.08) 100%) !important;',
      '  backdrop-filter: blur(' + blurPx + 'px) saturate(' + satPct + '%) !important;',
      '  -webkit-backdrop-filter: blur(' + blurPx + 'px) saturate(' + satPct + '%) !important;',
      '  box-shadow: inset 0 1px 0 ' + tint.specular + ', inset 0 -1px 0 rgba(255, 255, 255, 0.06) !important;',
      '}',
      H + ' ' + BOX + '::after {',
      '  content: "" !important;',
      '  display: block !important;',
      '  position: absolute !important;',
      '  left: 14px !important;',
      '  right: 14px !important;',
      '  top: -1px !important;',
      '  height: 2px !important;',
      '  border-radius: 999px !important;',
      '  pointer-events: none !important;',
      '  opacity: 0 !important;',
      '  z-index: 4 !important;',
      '  transition: opacity 280ms ease !important;',
      '}',
      H + ' ' + BOX + ' > .surface-composer-card,',
      H + ' ' + BOX + ' .surface-composer-card,',
      H + ' ' + BOX + ' .agy-composer-footer,',
      H + ' ' + BOX + ' [data-testid="composer-editor-container"] {',
      '  background: transparent !important;',
      '  background-color: transparent !important;',
      '  background-image: none !important;',
      '  border-color: transparent !important;',
      '  box-shadow: none !important;',
      '  backdrop-filter: none !important;',
      '  -webkit-backdrop-filter: none !important;',
      '}',
      H + ' ' + BOX + ':focus-within,',
      H + '[' + STATE_ATTR + '="typing"] ' + BOX + ' {',
      '  border-color: rgba(' + tint.borderRgb + ', ' + focusBorderAlpha + ') !important;',
      '  box-shadow: 0 14px 36px rgba(5, 3, 16, 0.42), 0 0 28px rgba(' + tint.glowRgb + ', ' + glowAlpha + ') !important;',
      '}',
      H + '[' + STATE_ATTR + '="thinking"] ' + BOX + ' {',
      '  border-color: rgba(196, 160, 255, ' + focusBorderAlpha + ') !important;',
      '  animation: agyNekoThinkRim 2.4s ease-in-out infinite !important;',
      '}',
      H + '[' + STATE_ATTR + '="thinking"] ' + BOX + '::after {',
      '  opacity: 0.9 !important;',
      '  background: linear-gradient(90deg, transparent 5%, rgba(192, 132, 252, 0.85) 50%, transparent 95%) !important;',
      '  animation: agyNekoThinkPulse 2.2s ease-in-out infinite !important;',
      '}',
      H + '[' + STATE_ATTR + '="working"] ' + BOX + ' {',
      '  border-color: rgba(167, 139, 250, ' + focusBorderAlpha + ') !important;',
      '  box-shadow: 0 14px 36px rgba(5, 4, 18, 0.44), 0 0 26px rgba(139, 92, 246, ' + glowAlpha + ') !important;',
      '}',
      H + '[' + STATE_ATTR + '="working"] ' + BOX + '::after {',
      '  opacity: 0.95 !important;',
      '  background: linear-gradient(90deg, transparent 0%, rgba(56, 189, 248, 0.88) 28%, rgba(192, 132, 252, 0.95) 55%, rgba(244, 114, 182, 0.85) 76%, transparent 100%) !important;',
      '  background-size: 200% 100% !important;',
      '  animation: agyNekoWorkSweep 1.6s linear infinite !important;',
      '}',
      H + '[' + STATE_ATTR + '="waiting"] ' + BOX + ' {',
      '  border-color: rgba(251, 191, 36, 0.68) !important;',
      '  box-shadow: 0 12px 32px rgba(6, 4, 12, 0.38), 0 0 24px rgba(251, 191, 36, 0.28) !important;',
      '}',
      H + '[' + STATE_ATTR + '="waiting"] ' + BOX + '::after {',
      '  opacity: 0.95 !important;',
      '  background: linear-gradient(90deg, transparent 10%, rgba(251, 191, 36, 0.92) 50%, transparent 90%) !important;',
      '}',
      H + '[' + STATE_ATTR + '="done"] ' + BOX + ',',
      H + '[' + STATE_ATTR + '="pet"] ' + BOX + ' {',
      '  border-color: rgba(244, 154, 216, 0.65) !important;',
      '  box-shadow: 0 12px 32px rgba(6, 4, 14, 0.36), 0 0 26px rgba(232, 121, 249, 0.28) !important;',
      '}',
      '#' + STAGE_ID + ' {',
      '  position: absolute !important;',
      '  bottom: calc(100% - 1px) !important;',
      '  z-index: 30 !important;',
      '  pointer-events: none !important;',
      '  display: ' + (config.catEnabled ? 'flex' : 'none') + ' !important;',
      '  flex-direction: column !important;',
      '  align-items: center !important;',
      '  user-select: none !important;',
      '  -webkit-user-select: none !important;',
      '  touch-action: none !important;',
      '  transition: transform 140ms cubic-bezier(0.22, 1, 0.36, 1) !important;',
      '}',
      '#' + STAGE_ID + '[data-dragging="1"] {',
      '  transition: none !important;',
      '}',
      '#' + STAGE_ID + ' .agy-neko-body {',
      '  position: relative !important;',
      '  width: ' + catW + 'px;',
      '  height: ' + catH + 'px;',
      '  pointer-events: auto !important;',
      '  cursor: grab !important;',
      '  filter: drop-shadow(0 3px 6px rgba(14, 7, 32, 0.45)) !important;',
      '  transition: transform 160ms ease, filter 180ms ease !important;',
      '}',
      '#' + STAGE_ID + '[data-dragging="1"] .agy-neko-body {',
      '  cursor: grabbing !important;',
      '  filter: drop-shadow(0 10px 14px rgba(14, 7, 32, 0.52)) !important;',
      '}',
      '#' + STAGE_ID + ' .agy-neko-body:hover {',
      '  filter: drop-shadow(0 4px 10px rgba(192, 132, 252, 0.62)) !important;',
      '}',
      '#' + STAGE_ID + '[data-wish-glow="1"] .agy-neko-body {',
      '  filter: drop-shadow(0 0 10px rgba(125, 211, 252, 0.92)) drop-shadow(0 0 22px rgba(244, 114, 182, 0.72)) brightness(1.12) !important;',
      '  transform: translateY(-2px) scale(1.03) !important;',
      '}',
      '#' + STAGE_ID + ' .agy-neko-body svg {',
      '  width: 100% !important;',
      '  height: 100% !important;',
      '  display: block !important;',
      '  image-rendering: pixelated !important;',
      '  pointer-events: none !important;',
      '}',
      '#' + STAGE_ID + '[data-state="working"] .agy-neko-body {',
      '  animation: agyNekoWorkBob 0.34s steps(2, end) infinite !important;',
      '}',
      '#' + STAGE_ID + '[data-state="waiting"] .agy-neko-body {',
      '  animation: agyNekoAlertHop 0.72s ease-in-out infinite !important;',
      '}',
      '#' + STAGE_ID + '[data-state="thinking"] .agy-neko-body {',
      '  animation: agyNekoThinkSway 2.2s ease-in-out infinite !important;',
      '}',
      '#' + STAGE_ID + '[data-state="drag"] .agy-neko-body {',
      '  animation: agyNekoDragSwing 0.42s ease-in-out infinite !important;',
      '}',
      '#' + STAGE_ID + '[data-state="pet"] .agy-neko-body,',
      '#' + STAGE_ID + '[data-state="done"] .agy-neko-body {',
      '  animation: agyNekoHappyBounce 0.62s ease-in-out infinite !important;',
      '}',
      '#' + STAGE_ID + ' .agy-neko-tag {',
      '  position: absolute !important;',
      '  right: calc(100% + 4px) !important;',
      '  bottom: 10px !important;',
      '  padding: 2px 7px !important;',
      '  border-radius: 999px !important;',
      '  font-size: 10px !important;',
      '  line-height: 1.35 !important;',
      '  font-family: ui-monospace, "Cascadia Mono", "Segoe UI", sans-serif !important;',
      '  white-space: nowrap !important;',
      '  color: rgba(243, 232, 255, 0.96) !important;',
      '  background: rgba(26, 16, 48, 0.76) !important;',
      '  border: 1px solid rgba(196, 160, 255, 0.38) !important;',
      '  backdrop-filter: blur(8px) !important;',
      '  -webkit-backdrop-filter: blur(8px) !important;',
      '  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25) !important;',
      '  pointer-events: none !important;',
      '  opacity: 0 !important;',
      '  transform: translateY(2px) !important;',
      '  transition: opacity 180ms ease, transform 180ms ease !important;',
      '}',
      '#' + STAGE_ID + '[data-show-tag="1"][data-state="thinking"] .agy-neko-tag,',
      '#' + STAGE_ID + '[data-show-tag="1"][data-state="working"] .agy-neko-tag,',
      '#' + STAGE_ID + '[data-show-tag="1"][data-state="waiting"] .agy-neko-tag,',
      '#' + STAGE_ID + '[data-show-tag="1"][data-state="done"] .agy-neko-tag,',
      '#' + STAGE_ID + '[data-show-tag="1"][data-state="pet"] .agy-neko-tag,',
      '#' + STAGE_ID + '[data-show-tag="1"][data-state="drag"] .agy-neko-tag,',
      '#' + STAGE_ID + '[data-show-tag="1"]:hover .agy-neko-tag {',
      '  opacity: 1 !important;',
      '  transform: translateY(0) !important;',
      '}',
      '@keyframes agyNekoThinkRim {',
      '  0%, 100% { box-shadow: 0 12px 32px rgba(5, 3, 16, 0.38), 0 0 16px rgba(167, 139, 250, 0.18); }',
      '  50% { box-shadow: 0 14px 36px rgba(5, 3, 16, 0.44), 0 0 30px rgba(192, 132, 252, 0.38); }',
      '}',
      '@keyframes agyNekoThinkPulse {',
      '  0%, 100% { opacity: 0.35; transform: scaleX(0.75); }',
      '  50% { opacity: 0.95; transform: scaleX(1); }',
      '}',
      '@keyframes agyNekoWorkSweep {',
      '  0% { background-position: 200% 0; }',
      '  100% { background-position: -200% 0; }',
      '}',
      '@keyframes agyNekoWorkBob {',
      '  0% { transform: translateY(0); }',
      '  50% { transform: translateY(-1px); }',
      '}',
      '@keyframes agyNekoAlertHop {',
      '  0%, 100% { transform: translateY(0); }',
      '  40% { transform: translateY(-4px); }',
      '  60% { transform: translateY(-2px); }',
      '}',
      '@keyframes agyNekoThinkSway {',
      '  0%, 100% { transform: rotate(0deg); }',
      '  50% { transform: rotate(-2.2deg) translateY(-1px); }',
      '}',
      '@keyframes agyNekoDragSwing {',
      '  0%, 100% { transform: rotate(-4deg); }',
      '  50% { transform: rotate(4deg); }',
      '}',
      '@keyframes agyNekoHappyBounce {',
      '  0%, 100% { transform: translateY(0) scale(1); }',
      '  50% { transform: translateY(-3px) scale(1.04); }',
      '}',
      // Pure CSS GPU-composited starlight meteor shower & twin wish burst container
      // (inner DOM isolated in Shadow DOM so external glass themes like agy-wallpaper-prism cannot strip effects)
      '#' + METEOR_ID + ' {',
      '  position: absolute !important;',
      '  left: -24px !important;',
      '  right: -24px !important;',
      '  bottom: calc(100% - 2px) !important;',
      '  height: 175px !important;',
      '  z-index: 22 !important;',
      '  pointer-events: none !important;',
      '  overflow: visible !important;',
      '  opacity: 1 !important;',
      '  display: ' + ((config.meteorEnabled || config.wishBurstEnabled) ? 'block' : 'none') + ' !important;',
      '  --ambient-opacity: ' + (config.meteorEnabled ? Math.min(1, config.meteorIntensity).toFixed(2) : '0') + ' !important;',
      '}',
      H + '[' + STATE_ATTR + '="sleep"] #' + METEOR_ID + ' {',
      '  --ambient-opacity: ' + (config.meteorEnabled ? (config.meteorIntensity * 0.45).toFixed(2) : '0') + ' !important;',
      '}',
    ].join('\n');
  }

  function applyStyleTag() {
    var existing = doc.getElementById(STYLE_ID);
    if (!config.enabled) {
      if (existing) existing.remove();
      doc.documentElement.removeAttribute(ROOT_ATTR);
      doc.documentElement.removeAttribute(STATE_ATTR);
      doc.documentElement.removeAttribute(TINT_ATTR);
      return;
    }
    if (!existing) {
      existing = doc.createElement('style');
      existing.id = STYLE_ID;
      doc.head.appendChild(existing);
    } else if (doc.head.lastElementChild !== existing) {
      doc.head.appendChild(existing);
    }
    var css = buildCss();
    if (existing.textContent !== css) existing.textContent = css;
    doc.documentElement.setAttribute(ROOT_ATTR, 'on');
    doc.documentElement.setAttribute(TINT_ATTR, config.tintPreset);
    doc.documentElement.setAttribute(STATE_ATTR, currentState);
  }

  function findMainComposerHost() {
    var list = doc.querySelectorAll('#antigravity\\.agentSidePanelInputBox');
    if (list.length > 0) {
      for (var i = 0; i < list.length; i++) {
        var r = list[i].getBoundingClientRect();
        if (r.width > 120 && r.height > 20) return list[i];
      }
      return list[0];
    }
    return doc.querySelector('[data-testid="agent-input-box"]');
  }

  function onCatPointerDown(ev) {
    if (ev.button !== 0) return;
    ev.preventDefault();
    ev.stopPropagation();
    lastActivityAt = Date.now();
    dragPointerId = ev.pointerId;
    dragMoved = false;
    dragActive = false;
    dragStartClientX = ev.clientX;
    dragStartClientY = ev.clientY;
    dragStartPosX = config.catPosX;
    dragStartOffsetY = config.catOffsetY || 0;
    var rect = mountedHost ? mountedHost.getBoundingClientRect() : null;
    dragHostWidth = (rect && rect.width > 80) ? rect.width : 768;
    try { spriteEl.setPointerCapture(ev.pointerId); } catch (_) {}
  }

  function onCatPointerMove(ev) {
    if (dragPointerId === null || ev.pointerId !== dragPointerId) return;
    var dx = ev.clientX - dragStartClientX;
    var dy = ev.clientY - dragStartClientY;
    if (!dragMoved && Math.hypot(dx, dy) >= 5) {
      dragMoved = true;
      dragActive = true;
      if (stageEl) stageEl.setAttribute('data-dragging', '1');
      currentState = 'drag';
      frameIdx = 0;
      lastTickAt = Date.now();
      renderCurrentFrame(true);
    }
    if (!dragActive) return;

    var nextPosX = clamp(dragStartPosX + (dx / dragHostWidth) * 100, 4, 96, dragStartPosX);
    var rawOffsetY = clamp(dragStartOffsetY + dy, -520, 140, 0);
    // Gentle magnetic snap back to the glass composer rim when dragged within 18px vertically
    var nextOffsetY = Math.abs(rawOffsetY) <= 18 ? 0 : Math.round(rawOffsetY);

    config.catPosX = Number(nextPosX.toFixed(1));
    config.catOffsetY = nextOffsetY;
    applyStagePosition();
  }

  function onCatPointerUp(ev) {
    if (dragPointerId === null || ev.pointerId !== dragPointerId) return;
    try { spriteEl.releasePointerCapture(ev.pointerId); } catch (_) {}
    dragPointerId = null;

    if (dragActive) {
      dragActive = false;
      if (stageEl) stageEl.removeAttribute('data-dragging');
      // Final magnetic snap within 22px of the top rim
      if (Math.abs(config.catOffsetY || 0) <= 22) {
        config.catOffsetY = 0;
      }
      applyStagePosition();
      pendingPositionSync = {
        catPosX: config.catPosX,
        catOffsetY: config.catOffsetY,
        ts: Date.now(),
      };
      // Brief happy bounce on landing
      petUntil = Date.now() + 900;
      stepState();
    } else {
      triggerPet();
    }
  }

  function onCatDoubleClick(ev) {
    ev.preventDefault();
    ev.stopPropagation();
    config.catPosX = 82;
    config.catOffsetY = 0;
    applyStagePosition();
    pendingPositionSync = { catPosX: 82, catOffsetY: 0, ts: Date.now() };
    triggerPet();
  }

  function buildMeteorShowerElement() {
    var wrap = doc.createElement('div');
    wrap.id = METEOR_ID;
    wrap.setAttribute('data-agy-pixel-neko-ui', '1');
    wrap.style.setProperty('--neko-x', config.catPosX.toFixed(1) + '%');

    // Shadow DOM completely shields meteor trails, stardust & sparkles from host/Prism CSS overrides!
    var shadow = wrap.attachShadow({ mode: 'open' });
    var style = doc.createElement('style');
    style.textContent = [
      ':host { display: block; pointer-events: none; }',
      '.sky { position: relative; width: 100%; height: 100%; pointer-events: none; overflow: visible; }',
      '.ambient {',
      '  position: absolute; inset: 0; pointer-events: none; overflow: visible;',
      '  opacity: var(--ambient-opacity, 0.8); transition: opacity 320ms ease;',
      '}',
      '.burst-layer {',
      '  position: absolute; inset: 0; pointer-events: none; overflow: visible; z-index: 6;',
      '}',
      '.star-mist {',
      '  position: absolute; left: 26px; right: 26px; bottom: 0; height: 12px; border-radius: 999px;',
      '  background: linear-gradient(90deg, transparent 0%, rgba(167,139,250,0.20) 16%, rgba(125,211,252,0.28) 50%, rgba(244,168,212,0.20) 84%, transparent 100%);',
      '  filter: blur(5px);',
      '}',
      '.meteor {',
      '  position: absolute; top: var(--m-top); left: var(--m-left);',
      '  width: var(--m-len); height: var(--m-thick); border-radius: 999px;',
      '  background: var(--m-grad);',
      '  box-shadow: 0 0 10px var(--m-glow);',
      '  opacity: 0; transform-origin: left center; will-change: transform, opacity;',
      '  animation: meteorFall var(--m-dur) linear var(--m-delay) infinite;',
      '}',
      '.meteor::before {',
      '  content: ""; position: absolute; left: -2px; top: 50%; width: 5.5px; height: 5.5px;',
      '  border-radius: 50%; transform: translateY(-50%); background: #ffffff;',
      '  box-shadow: 0 0 6px #ffffff, 0 0 14px #ffffff, 0 0 22px var(--m-glow);',
      '}',
      '.meteor::after {',
      '  content: ""; position: absolute; left: -5px; top: 50%; width: 12px; height: 1.5px;',
      '  border-radius: 999px; transform: translateY(-50%) rotate(45deg);',
      '  background: rgba(255,255,255,0.92); box-shadow: 0 0 6px var(--m-glow);',
      '}',
      '.stardust {',
      '  position: absolute; left: var(--d-left); top: var(--d-top);',
      '  width: var(--d-size); height: var(--d-size); border-radius: 50%;',
      '  background: var(--d-col);',
      '  box-shadow: 0 0 5px var(--d-col), 0 0 10px rgba(196,181,253,0.85);',
      '  opacity: 0; will-change: transform, opacity;',
      '  animation: dustDrift var(--d-dur) linear var(--d-delay) infinite;',
      '}',
      '.twinkle {',
      '  position: absolute; left: var(--s-left); top: var(--s-top);',
      '  width: var(--s-size); height: var(--s-size); opacity: 0; will-change: transform, opacity;',
      '  animation: starTwinkle var(--s-dur) ease-in-out var(--s-delay) infinite;',
      '}',
      '.twinkle::before, .twinkle::after {',
      '  content: ""; position: absolute; left: 50%; top: 50%; border-radius: 999px;',
      '  background: var(--s-col); box-shadow: 0 0 6px var(--s-col);',
      '}',
      '.twinkle::before { width: 100%; height: 1.6px; transform: translate(-50%, -50%); }',
      '.twinkle::after { width: 1.6px; height: 100%; transform: translate(-50%, -50%); }',
      '.cluster {',
      '  position: absolute; left: var(--neko-x, 50%); bottom: 0; width: 280px; height: 175px;',
      '  transform: translateX(-50%); pointer-events: none;',
      '}',
      /* Twin Wish Meteor Burst (triggered on message send) */
      '.wish-burst { position: absolute; inset: 0; pointer-events: none; overflow: visible; }',
      '.wish-meteor {',
      '  position: absolute; left: var(--w-left); top: var(--w-top);',
      '  width: var(--w-len); height: var(--w-thick); border-radius: 999px;',
      '  background: var(--w-grad);',
      '  box-shadow: 0 0 14px var(--w-glow), 0 0 28px var(--w-glow2);',
      '  opacity: 0; transform-origin: left center; will-change: transform, opacity;',
      '  animation: wishMeteorFly var(--w-dur) cubic-bezier(0.16, 0.84, 0.36, 1) var(--w-delay) forwards;',
      '}',
      '.wish-meteor::before {',
      '  content: ""; position: absolute; left: -5px; top: 50%; width: var(--w-head); height: var(--w-head);',
      '  border-radius: 50%; transform: translateY(-50%); background: #ffffff;',
      '  box-shadow: 0 0 8px #ffffff, 0 0 18px #ffffff, 0 0 30px var(--w-glow), 0 0 46px var(--w-glow2);',
      '}',
      '.wish-meteor::after {',
      '  content: ""; position: absolute; left: -12px; top: 50%; width: 26px; height: 2px;',
      '  border-radius: 999px; transform: translateY(-50%);',
      '  background: linear-gradient(90deg, transparent, #ffffff 42%, #ffffff 58%, transparent);',
      '  box-shadow: 0 0 10px var(--w-glow);',
      '}',
      '.wish-flare {',
      '  position: absolute; left: -1px; top: 50%; width: 2px; height: 24px; border-radius: 999px;',
      '  transform: translate(-50%, -50%);',
      '  background: linear-gradient(180deg, transparent, #ffffff 42%, #ffffff 58%, transparent);',
      '  box-shadow: 0 0 10px var(--w-glow);',
      '}',
      '.wish-spark {',
      '  position: absolute; left: var(--sp-left); top: var(--sp-top);',
      '  width: var(--sp-size); height: var(--sp-size); opacity: 0; will-change: transform, opacity;',
      '  animation: wishSparkPop var(--sp-dur) cubic-bezier(0.18, 0.88, 0.32, 1) var(--sp-delay) forwards;',
      '}',
      '.wish-spark.star::before, .wish-spark.star::after {',
      '  content: ""; position: absolute; left: 50%; top: 50%; border-radius: 999px;',
      '  background: var(--sp-col); box-shadow: 0 0 8px var(--sp-col), 0 0 14px #ffffff;',
      '}',
      '.wish-spark.star::before { width: 100%; height: 2px; transform: translate(-50%, -50%); }',
      '.wish-spark.star::after { width: 2px; height: 100%; transform: translate(-50%, -50%); }',
      '.wish-spark.dot {',
      '  border-radius: 50%; background: var(--sp-col);',
      '  box-shadow: 0 0 7px #ffffff, 0 0 14px var(--sp-col);',
      '}',
      '.wish-rim-wave {',
      '  position: absolute; left: 20px; right: 20px; bottom: -2px; height: 14px; border-radius: 999px;',
      '  background: linear-gradient(90deg, transparent 0%, rgba(125,211,252,0.58) 26%, rgba(255,255,255,0.88) 48%, rgba(244,114,182,0.62) 72%, transparent 100%);',
      '  filter: blur(5px); opacity: 0; will-change: transform, opacity;',
      '  animation: wishRimSweep 1.05s cubic-bezier(0.22, 0.82, 0.34, 1) 0.08s forwards;',
      '}',
      '.wish-neko-ring {',
      '  position: absolute; left: var(--neko-x, 50%); bottom: 18px; width: 64px; height: 64px;',
      '  margin-left: -32px; border-radius: 50%;',
      '  border: 1.5px solid rgba(224, 242, 254, 0.82);',
      '  box-shadow: 0 0 18px rgba(125,211,252,0.65), inset 0 0 14px rgba(244,114,182,0.52);',
      '  opacity: 0; will-change: transform, opacity;',
      '  animation: wishRingExpand 0.96s cubic-bezier(0.16, 0.86, 0.32, 1) 0.14s forwards;',
      '}',
      '@keyframes meteorFall {',
      '  0% { opacity: 0; transform: translate3d(68px, -36px, 0) rotate(-26deg) scaleX(0.38); }',
      '  10% { opacity: 1; transform: translate3d(42px, -22px, 0) rotate(-26deg) scaleX(0.95); }',
      '  52% { opacity: 0.92; transform: translate3d(-44px, 24px, 0) rotate(-26deg) scaleX(1.05); }',
      '  72% { opacity: 0; transform: translate3d(-96px, 50px, 0) rotate(-26deg) scaleX(0.75); }',
      '  100% { opacity: 0; transform: translate3d(-96px, 50px, 0) rotate(-26deg) scaleX(0.75); }',
      '}',
      '@keyframes wishMeteorFly {',
      '  0% { opacity: 0; transform: translate3d(48px, -34px, 0) rotate(var(--w-ang)) scaleX(0.25); }',
      '  12% { opacity: 1; transform: translate3d(0px, -12px, 0) rotate(var(--w-ang)) scaleX(1.08); }',
      '  68% { opacity: 0.96; transform: translate3d(var(--w-dx), var(--w-dy), 0) rotate(var(--w-ang)) scaleX(1.0); }',
      '  100% { opacity: 0; transform: translate3d(var(--w-dx2), var(--w-dy2), 0) rotate(var(--w-ang)) scaleX(0.55); }',
      '}',
      '@keyframes wishSparkPop {',
      '  0% { opacity: 0; transform: translate3d(0, 0, 0) scale(0.2) rotate(0deg); }',
      '  22% { opacity: 1; transform: translate3d(var(--sp-mx), var(--sp-my), 0) scale(1.25) rotate(32deg); }',
      '  100% { opacity: 0; transform: translate3d(var(--sp-ex), var(--sp-ey), 0) scale(0.35) rotate(95deg); }',
      '}',
      '@keyframes wishRimSweep {',
      '  0% { opacity: 0; transform: translate3d(22%, 0, 0) scaleX(0.35); }',
      '  28% { opacity: 0.95; transform: translate3d(0%, 0, 0) scaleX(1.0); }',
      '  100% { opacity: 0; transform: translate3d(-24%, 0, 0) scaleX(0.72); }',
      '}',
      '@keyframes wishRingExpand {',
      '  0% { opacity: 0; transform: scale(0.35); }',
      '  24% { opacity: 0.92; transform: scale(0.92); }',
      '  100% { opacity: 0; transform: scale(2.15); }',
      '}',
      '@keyframes dustDrift {',
      '  0% { opacity: 0; transform: translate3d(16px, -12px, 0) scale(0.7); }',
      '  18% { opacity: 0.95; transform: translate3d(6px, 16px, 0) scale(1.05); }',
      '  78% { opacity: 0.85; transform: translate3d(-18px, 98px, 0) scale(0.95); }',
      '  100% { opacity: 0; transform: translate3d(-28px, 134px, 0) scale(0.5); }',
      '}',
      '@keyframes starTwinkle {',
      '  0%, 100% { opacity: 0.22; transform: scale(0.55) rotate(0deg); }',
      '  50% { opacity: 1; transform: scale(1.2) rotate(45deg); }',
      '}',
    ].join('\n');
    shadow.appendChild(style);

    var sky = doc.createElement('div');
    sky.className = 'sky';

    var ambient = doc.createElement('div');
    ambient.className = 'ambient';
    meteorAmbientEl = ambient;

    var mist = doc.createElement('div');
    mist.className = 'star-mist';
    ambient.appendChild(mist);

    var grads = [
      { g: 'linear-gradient(90deg, #ffffff 0%, rgba(125,211,252,0.96) 24%, rgba(167,139,250,0.55) 62%, transparent 100%)', glow: 'rgba(125,211,252,0.95)' },
      { g: 'linear-gradient(90deg, #ffffff 0%, rgba(221,214,254,0.96) 26%, rgba(168,85,247,0.52) 62%, transparent 100%)', glow: 'rgba(192,132,252,0.95)' },
      { g: 'linear-gradient(90deg, #ffffff 0%, rgba(254,240,138,0.96) 22%, rgba(244,114,182,0.50) 60%, transparent 100%)', glow: 'rgba(253,224,71,0.90)' },
      { g: 'linear-gradient(90deg, #ffffff 0%, rgba(251,207,232,0.96) 25%, rgba(139,92,246,0.48) 60%, transparent 100%)', glow: 'rgba(244,114,182,0.90)' },
    ];

    var rowSpecs = [
      { left: 8,  top: 72, len: 84,  dur: 3.4, delay: 0.3, thick: 2.1, gi: 0 },
      { left: 19, top: 46, len: 102, dur: 4.1, delay: 1.7, thick: 2.3, gi: 1 },
      { left: 30, top: 82, len: 78,  dur: 3.1, delay: 0.8, thick: 1.9, gi: 2 },
      { left: 41, top: 38, len: 112, dur: 4.3, delay: 2.5, thick: 2.4, gi: 0 },
      { left: 53, top: 68, len: 88,  dur: 3.6, delay: 1.2, thick: 2.1, gi: 3 },
      { left: 64, top: 50, len: 98,  dur: 3.9, delay: 2.9, thick: 2.2, gi: 1 },
      { left: 75, top: 76, len: 82,  dur: 3.2, delay: 0.5, thick: 2.0, gi: 2 },
      { left: 85, top: 42, len: 106, dur: 4.0, delay: 2.0, thick: 2.3, gi: 0 },
      { left: 94, top: 68, len: 84,  dur: 3.5, delay: 1.1, thick: 2.0, gi: 3 },
    ];
    for (var i = 0; i < rowSpecs.length; i++) {
      var s = rowSpecs[i];
      var m = doc.createElement('span');
      m.className = 'meteor';
      m.style.setProperty('--m-left', s.left + '%');
      m.style.setProperty('--m-top', s.top + 'px');
      m.style.setProperty('--m-len', s.len + 'px');
      m.style.setProperty('--m-thick', s.thick + 'px');
      m.style.setProperty('--m-dur', s.dur + 's');
      m.style.setProperty('--m-delay', (-s.delay) + 's');
      m.style.setProperty('--m-grad', grads[s.gi].g);
      m.style.setProperty('--m-glow', grads[s.gi].glow);
      ambient.appendChild(m);
    }

    var dustColors = ['#ffffff', '#e0f2fe', '#ede9fe', '#fef08a', '#fbcfe8'];
    for (var d = 0; d < 24; d++) {
      var dot = doc.createElement('span');
      dot.className = 'stardust';
      var leftPct = 4 + ((d * 4.1 + (d % 3) * 1.5) % 92);
      var topPx = 12 + ((d * 17) % 58);
      var sz = (d % 4 === 0) ? 3.8 : ((d % 2 === 0) ? 2.8 : 2.2);
      var dur = 4.6 + (d % 5) * 0.75;
      var del = (d * 0.67) % dur;
      dot.style.setProperty('--d-left', leftPct.toFixed(1) + '%');
      dot.style.setProperty('--d-top', topPx + 'px');
      dot.style.setProperty('--d-size', sz + 'px');
      dot.style.setProperty('--d-dur', dur.toFixed(2) + 's');
      dot.style.setProperty('--d-delay', (-del).toFixed(2) + 's');
      dot.style.setProperty('--d-col', dustColors[d % dustColors.length]);
      ambient.appendChild(dot);
    }

    var cluster = doc.createElement('div');
    cluster.className = 'cluster';
    var localMeteors = [
      { left: 16, top: 64, len: 70, dur: 2.9, delay: 0.4, thick: 2.0, gi: 2 },
      { left: 54, top: 34, len: 88, dur: 3.3, delay: 1.5, thick: 2.3, gi: 0 },
      { left: 86, top: 68, len: 74, dur: 2.8, delay: 2.2, thick: 2.0, gi: 3 },
      { left: 38, top: 80, len: 64, dur: 3.6, delay: 0.9, thick: 1.9, gi: 1 },
    ];
    for (var j = 0; j < localMeteors.length; j++) {
      var lm = localMeteors[j];
      var el = doc.createElement('span');
      el.className = 'meteor';
      el.style.setProperty('--m-left', lm.left + '%');
      el.style.setProperty('--m-top', lm.top + 'px');
      el.style.setProperty('--m-len', lm.len + 'px');
      el.style.setProperty('--m-thick', lm.thick + 'px');
      el.style.setProperty('--m-dur', lm.dur + 's');
      el.style.setProperty('--m-delay', (-lm.delay) + 's');
      el.style.setProperty('--m-grad', grads[lm.gi].g);
      el.style.setProperty('--m-glow', grads[lm.gi].glow);
      cluster.appendChild(el);
    }
    var twinkles = [
      { left: 12, top: 112, size: 8, dur: 2.4, delay: 0.2, col: '#fde68a' },
      { left: 24, top: 72,  size: 7, dur: 2.9, delay: 1.1, col: '#7dd3fc' },
      { left: 42, top: 48,  size: 6, dur: 2.2, delay: 0.6, col: '#ffffff' },
      { left: 66, top: 56,  size: 8, dur: 2.7, delay: 1.5, col: '#f9a8d4' },
      { left: 80, top: 86,  size: 7, dur: 2.3, delay: 0.4, col: '#7dd3fc' },
      { left: 92, top: 120, size: 6, dur: 3.1, delay: 1.8, col: '#fde68a' },
      { left: 52, top: 90,  size: 6, dur: 2.5, delay: 0.9, col: '#e9d5ff' },
      { left: 32, top: 130, size: 7, dur: 2.8, delay: 1.3, col: '#ffffff' },
    ];
    for (var k = 0; k < twinkles.length; k++) {
      var tw = twinkles[k];
      var sp = doc.createElement('span');
      sp.className = 'twinkle';
      sp.style.setProperty('--s-left', tw.left + '%');
      sp.style.setProperty('--s-top', tw.top + 'px');
      sp.style.setProperty('--s-size', tw.size + 'px');
      sp.style.setProperty('--s-dur', tw.dur + 's');
      sp.style.setProperty('--s-delay', (-tw.delay) + 's');
      sp.style.setProperty('--s-col', tw.col);
      cluster.appendChild(sp);
    }
    ambient.appendChild(cluster);
    sky.appendChild(ambient);

    var burstLayer = doc.createElement('div');
    burstLayer.className = 'burst-layer';
    meteorBurstLayerEl = burstLayer;
    sky.appendChild(burstLayer);

    shadow.appendChild(sky);
    return wrap;
  }

  function triggerWishBurst(source) {
    if (destroyed || !config.enabled) return false;
    if (source !== 'manual' && !config.wishBurstEnabled) return false;
    var now = Date.now();
    if (source !== 'manual' && (now - lastWishBurstAt) < 900) return false;
    lastWishBurstAt = now;

    ensureStageMounted();
    if (!meteorBurstLayerEl) return false;

    // Cap concurrent bursts to avoid DOM buildup on rapid taps
    while (meteorBurstLayerEl.children.length >= 3) {
      meteorBurstLayerEl.removeChild(meteorBurstLayerEl.firstChild);
    }

    var hostRect = mountedHost ? mountedHost.getBoundingClientRect() : null;
    var hostW = (hostRect && hostRect.width > 200) ? hostRect.width : 760;
    var travelX = -Math.round(Math.min(620, Math.max(320, hostW * 0.68)));
    var travelX2 = Math.round(travelX * 1.24);

    var burst = doc.createElement('div');
    burst.className = 'wish-burst';

    var rimWave = doc.createElement('div');
    rimWave.className = 'wish-rim-wave';
    burst.appendChild(rimWave);

    if (config.catEnabled) {
      var ring = doc.createElement('div');
      ring.className = 'wish-neko-ring';
      burst.appendChild(ring);
    }

    // Twin primary Gemini wish meteors (Cyan-Violet starlight + Sakura-Gold rose starlight)
    // plus 2 companion micro-comets for rich depth
    var jitterY = Math.round((Math.random() - 0.5) * 14);
    var meteors = [
      {
        left: 80, top: -22 + jitterY, len: 215, thick: 3.6, head: 10.5, dur: 1.12, delay: 0.0, ang: -18.5,
        dx: travelX, dy: 126, dx2: travelX2, dy2: 158,
        grad: 'linear-gradient(90deg, #ffffff 0%, rgba(125,211,252,0.98) 18%, rgba(167,139,250,0.82) 52%, rgba(139,92,246,0.22) 82%, transparent 100%)',
        glow: 'rgba(125,211,252,0.98)', glow2: 'rgba(167,139,250,0.75)', flare: true,
      },
      {
        left: 89, top: -2 + jitterY, len: 192, thick: 3.2, head: 9.5, dur: 1.18, delay: 0.11, ang: -17.0,
        dx: Math.round(travelX * 1.04), dy: 118, dx2: Math.round(travelX2 * 1.04), dy2: 148,
        grad: 'linear-gradient(90deg, #ffffff 0%, rgba(254,240,138,0.98) 16%, rgba(244,114,182,0.86) 48%, rgba(192,132,252,0.26) 80%, transparent 100%)',
        glow: 'rgba(244,114,182,0.95)', glow2: 'rgba(253,224,71,0.72)', flare: true,
      },
      {
        left: 72, top: 8 + jitterY, len: 108, thick: 2.0, head: 6.0, dur: 0.92, delay: 0.18, ang: -19.5,
        dx: Math.round(travelX * 0.72), dy: 96, dx2: Math.round(travelX * 0.92), dy2: 122,
        grad: 'linear-gradient(90deg, #ffffff 0%, rgba(224,242,254,0.92) 28%, rgba(196,181,253,0.42) 66%, transparent 100%)',
        glow: 'rgba(196,181,253,0.85)', glow2: 'rgba(125,211,252,0.55)', flare: false,
      },
      {
        left: 93, top: 24 + jitterY, len: 96, thick: 1.8, head: 5.5, dur: 0.96, delay: 0.25, ang: -16.5,
        dx: Math.round(travelX * 0.76), dy: 88, dx2: Math.round(travelX * 0.95), dy2: 112,
        grad: 'linear-gradient(90deg, #ffffff 0%, rgba(251,207,232,0.92) 26%, rgba(253,224,71,0.38) 64%, transparent 100%)',
        glow: 'rgba(251,207,232,0.88)', glow2: 'rgba(244,114,182,0.52)', flare: false,
      },
    ];

    for (var i = 0; i < meteors.length; i++) {
      var spec = meteors[i];
      var m = doc.createElement('span');
      m.className = 'wish-meteor';
      m.style.setProperty('--w-left', spec.left + '%');
      m.style.setProperty('--w-top', spec.top + 'px');
      m.style.setProperty('--w-len', spec.len + 'px');
      m.style.setProperty('--w-thick', spec.thick + 'px');
      m.style.setProperty('--w-head', spec.head + 'px');
      m.style.setProperty('--w-dur', spec.dur + 's');
      m.style.setProperty('--w-delay', spec.delay + 's');
      m.style.setProperty('--w-ang', spec.ang + 'deg');
      m.style.setProperty('--w-dx', spec.dx + 'px');
      m.style.setProperty('--w-dy', spec.dy + 'px');
      m.style.setProperty('--w-dx2', spec.dx2 + 'px');
      m.style.setProperty('--w-dy2', spec.dy2 + 'px');
      m.style.setProperty('--w-grad', spec.grad);
      m.style.setProperty('--w-glow', spec.glow);
      m.style.setProperty('--w-glow2', spec.glow2);
      if (spec.flare) {
        var fl = doc.createElement('span');
        fl.className = 'wish-flare';
        m.appendChild(fl);
      }
      burst.appendChild(m);
    }

    // 14 twinkling starlight sparks blooming along the twin meteor trail
    var sparkColors = ['#ffffff', '#7dd3fc', '#f9a8d4', '#fde68a', '#c4b5fd'];
    for (var s = 0; s < 14; s++) {
      var progress = s / 13;
      var sp = doc.createElement('span');
      var isStar = (s % 2 === 0);
      sp.className = 'wish-spark ' + (isStar ? 'star' : 'dot');
      var leftPct = 86 - progress * 68 + ((s % 3) - 1) * 2.5;
      var topPx = 10 + progress * 108 + ((s % 2 === 0 ? -1 : 1) * (8 + (s % 4) * 5)) + jitterY;
      var sz = isStar ? (9 + (s % 3) * 3) : (3.5 + (s % 3) * 1.5);
      var spDelay = 0.08 + progress * 0.56 + (s % 2) * 0.06;
      var spDur = 0.68 + (s % 4) * 0.12;
      var driftX = -22 - (s % 4) * 10;
      var driftY = 14 + (s % 3) * 9;
      sp.style.setProperty('--sp-left', leftPct.toFixed(1) + '%');
      sp.style.setProperty('--sp-top', Math.round(topPx) + 'px');
      sp.style.setProperty('--sp-size', sz + 'px');
      sp.style.setProperty('--sp-delay', spDelay.toFixed(2) + 's');
      sp.style.setProperty('--sp-dur', spDur.toFixed(2) + 's');
      sp.style.setProperty('--sp-col', sparkColors[s % sparkColors.length]);
      sp.style.setProperty('--sp-mx', Math.round(driftX * 0.45) + 'px');
      sp.style.setProperty('--sp-my', Math.round(driftY * 0.45) + 'px');
      sp.style.setProperty('--sp-ex', driftX + 'px');
      sp.style.setProperty('--sp-ey', driftY + 'px');
      burst.appendChild(sp);
    }

    meteorBurstLayerEl.appendChild(burst);

    // Brief starlight shimmer on the perched pixel neko
    if (stageEl && config.catEnabled) {
      stageEl.setAttribute('data-wish-glow', '1');
      if (wishGlowTimer) clearTimeout(wishGlowTimer);
      wishGlowTimer = setTimeout(function () {
        wishGlowTimer = null;
        if (stageEl) stageEl.removeAttribute('data-wish-glow');
      }, 950);
    }

    setTimeout(function () {
      if (burst.parentNode) burst.parentNode.removeChild(burst);
    }, 1900);

    return true;
  }

  function ensureStageMounted() {
    if (!config.enabled) {
      if (stageEl && stageEl.parentNode) stageEl.parentNode.removeChild(stageEl);
      if (meteorEl && meteorEl.parentNode) meteorEl.parentNode.removeChild(meteorEl);
      mountedHost = null;
      return;
    }
    var host = findMainComposerHost();
    if (!host) return;

    // Mount or clean up the meteor shower / wish burst strip above the composer rim
    if (config.meteorEnabled || config.wishBurstEnabled) {
      var staleMeteor = doc.getElementById(METEOR_ID);
      if (staleMeteor && staleMeteor !== meteorEl) staleMeteor.remove();
      if (!meteorEl) meteorEl = buildMeteorShowerElement();
      if (!host.contains(meteorEl)) host.appendChild(meteorEl);
      meteorEl.style.setProperty('--neko-x', config.catPosX.toFixed(1) + '%');
    } else if (meteorEl && meteorEl.parentNode) {
      meteorEl.parentNode.removeChild(meteorEl);
    }

    if (!config.catEnabled) {
      if (stageEl && stageEl.parentNode) stageEl.parentNode.removeChild(stageEl);
      mountedHost = host;
      return;
    }
    if (stageEl && mountedHost === host && host.contains(stageEl)) {
      stageEl.setAttribute('data-show-tag', config.showStatusTag ? '1' : '0');
      applyStagePosition();
      return;
    }
    var stale = doc.getElementById(STAGE_ID);
    if (stale && stale !== stageEl) stale.remove();

    if (!stageEl) {
      stageEl = doc.createElement('div');
      stageEl.id = STAGE_ID;
      stageEl.setAttribute('data-agy-pixel-neko-ui', '1');

      tagEl = doc.createElement('div');
      tagEl.className = 'agy-neko-tag';

      spriteEl = doc.createElement('div');
      spriteEl.className = 'agy-neko-body';
      spriteEl.title = '点我摸摸头 · 按住可自由拖动 · 双击回到栏顶';
      spriteEl.addEventListener('pointerdown', onCatPointerDown);
      spriteEl.addEventListener('pointermove', onCatPointerMove);
      spriteEl.addEventListener('pointerup', onCatPointerUp);
      spriteEl.addEventListener('pointercancel', onCatPointerUp);
      spriteEl.addEventListener('dblclick', onCatDoubleClick);

      stageEl.appendChild(tagEl);
      stageEl.appendChild(spriteEl);
    }

    stageEl.setAttribute('data-show-tag', config.showStatusTag ? '1' : '0');
    stageEl.setAttribute('data-state', currentState);
    applyStagePosition();
    renderCurrentFrame(true);
    host.appendChild(stageEl);
    mountedHost = host;
  }

  function detectDomApprovalPrompt() {
    var btns = doc.querySelectorAll('button');
    for (var i = btns.length - 1; i >= Math.max(0, btns.length - 36); i--) {
      var b = btns[i];
      if (!b || b.disabled) continue;
      if (mountedHost && mountedHost.contains(b)) continue;
      var txt = (b.innerText || b.getAttribute('aria-label') || '').trim();
      if (!txt || txt.length > 28) continue;
      if (/^(Approve|Allow|Allow once|Accept|Proceed|Run command|Confirm|允许|批准|继续|确认执行)$/i.test(txt)) {
        var r = b.getBoundingClientRect();
        if (r.width > 20 && r.height > 14) return true;
      }
    }
    return false;
  }

  function detectDomThinkingCue() {
    var nodes = doc.querySelectorAll('[data-testid*="thought"], [class*="thought"], [class*="thinking"], [aria-busy="true"]');
    for (var i = nodes.length - 1; i >= Math.max(0, nodes.length - 8); i--) {
      var n = nodes[i];
      var r = n.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      var txt = (n.innerText || '').slice(0, 60);
      if (/Thinking|Thought|思考中/i.test(txt)) {
        if (n.querySelector('.animate-pulse, .animate-spin, [class*="pulse"], [class*="spin"]')) {
          return true;
        }
      }
    }
    return false;
  }

  function computeState() {
    var now = Date.now();
    if (dragActive) {
      return 'drag';
    }
    if (config.previewState && config.previewState !== 'auto') {
      return config.previewState;
    }
    if (now < petUntil) {
      return 'pet';
    }

    var cancelBtn = doc.querySelector('[data-testid="input-cancel-button"]');
    var domRunning = !!cancelBtn;
    var signalFresh = (now - externalSignal.updatedAt) < 8000;
    var extWaiting = signalFresh && Boolean(externalSignal.waitState);
    var extThinking = signalFresh && Boolean(externalSignal.isThinking);
    var extRunning = signalFresh && Boolean(externalSignal.isRunning);

    var isRunning = domRunning || extRunning;

    if (!wasRunning && isRunning) {
      runStartedAt = now;
      lastRunStepCount = externalSignal.steps || 0;
      lastStepBumpAt = 0;
      lastStreamGrowthAt = 0;
      // Fallback trigger if a message started running right after composer interaction
      if (config.wishBurstEnabled && (now - lastTypingAt) < 4200 && (now - lastWishBurstAt) > 1200) {
        triggerWishBurst('run-start');
      }
    }
    if (wasRunning && !isRunning) {
      doneUntil = now + 4500;
    }
    wasRunning = isRunning;

    if (extWaiting || detectDomApprovalPrompt()) {
      lastActivityAt = now;
      return 'waiting';
    }

    if (isRunning) {
      lastActivityAt = now;
      var convRoot = doc.querySelector('[data-testid="conversation-view"]') || doc.body;
      var curLen = convRoot ? (convRoot.innerText || '').length : 0;
      if (lastBodyTextLen > 0 && curLen > lastBodyTextLen + 12) {
        lastStreamGrowthAt = now;
      }
      lastBodyTextLen = curLen;

      if (detectDomThinkingCue()) {
        return 'thinking';
      }
      var activelyStreaming = (now - lastStreamGrowthAt) < 2400 || (now - lastStepBumpAt) < 3200;
      if (!activelyStreaming && (now - runStartedAt < 4500 || extThinking)) {
        return 'thinking';
      }
      return 'working';
    }

    if (now < doneUntil) {
      return 'done';
    }

    if (now - lastTypingAt < 3400) {
      return 'typing';
    }

    if (now - lastActivityAt > config.sleepAfterSec * 1000) {
      return 'sleep';
    }

    return 'idle';
  }

  function renderCurrentFrame(force) {
    if (!spriteEl || !config.enabled || !config.catEnabled) return;
    ensureSprites();
    var meta = STATE_META[currentState] || STATE_META.idle;
    var now = Date.now();
    var spriteKey = meta.frames[frameIdx % meta.frames.length];

    if (currentState === 'idle' && meta.blinkFrame) {
      if (now >= nextBlinkAt) {
        blinkUntil = now + 170;
        nextBlinkAt = now + 3000 + Math.floor(Math.random() * 2400);
      }
      if (now < blinkUntil) {
        spriteKey = meta.blinkFrame;
      }
    }

    var svg = sprites[spriteKey] || sprites.idle_1 || '';
    if (force || spriteEl.__lastSpriteKey !== spriteKey + ':' + currentPalette) {
      spriteEl.innerHTML = svg;
      spriteEl.__lastSpriteKey = spriteKey + ':' + currentPalette;
    }
    if (tagEl && tagEl.textContent !== meta.tag) {
      tagEl.textContent = meta.tag;
    }
    if (stageEl) {
      stageEl.setAttribute('data-state', currentState);
      applyStagePosition();
    }
    if (config.enabled) {
      doc.documentElement.setAttribute(STATE_ATTR, currentState);
    }
  }

  function stepAnimation() {
    if (destroyed || !config.enabled) return;
    var now = Date.now();
    var meta = STATE_META[currentState] || STATE_META.idle;
    if (now - lastTickAt >= meta.intervalMs) {
      frameIdx = (frameIdx + 1) % meta.frames.length;
      lastTickAt = now;
      renderCurrentFrame(false);
    } else if (currentState === 'idle' && (now < blinkUntil || now >= nextBlinkAt)) {
      renderCurrentFrame(false);
    }
  }

  function stepState() {
    if (destroyed || !config.enabled) return;
    ensureStageMounted();
    var styleNode = doc.getElementById(STYLE_ID);
    if (styleNode && doc.head.lastElementChild !== styleNode) {
      doc.head.appendChild(styleNode);
    }
    var next = computeState();
    if (next !== currentState) {
      currentState = next;
      frameIdx = 0;
      lastTickAt = Date.now();
      renderCurrentFrame(true);
    }
  }

  function triggerPet() {
    lastActivityAt = Date.now();
    petUntil = Date.now() + 2600;
    currentState = 'pet';
    frameIdx = 0;
    lastTickAt = Date.now();
    renderCurrentFrame(true);
  }

  function readComposerDraftText(host) {
    if (!host) return '';
    var ed = host.querySelector('[contenteditable="true"], textarea, [role="textbox"], [role="combobox"]');
    if (!ed) return '';
    var val = (typeof ed.value === 'string') ? ed.value : (ed.innerText || ed.textContent || '');
    return val.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
  }

  function hasComposerAttachment(host) {
    if (!host) return false;
    return Boolean(host.querySelector('img:not([data-agy-pixel-neko-ui] img), [data-testid*="attachment"], [data-testid*="context-chip"]'));
  }

  function isAutocompleteMenuOpen() {
    var menus = doc.querySelectorAll('[role="listbox"], [role="menu"]');
    for (var i = 0; i < menus.length; i++) {
      var r = menus[i].getBoundingClientRect();
      if (r.width > 40 && r.height > 20) return true;
    }
    return false;
  }

  function isSendButtonElement(btn) {
    if (!btn || btn.disabled) return false;
    var tid = String(btn.getAttribute('data-testid') || '').toLowerCase();
    var tip = String(btn.getAttribute('data-tooltip-id') || '').toLowerCase();
    var aria = String(btn.getAttribute('aria-label') || '').toLowerCase();
    var title = String(btn.getAttribute('title') || '').toLowerCase();
    if (/cancel|stop|record|voice|mic|prism|model|permission|attach|context/.test(tid + ' ' + tip + ' ' + aria)) {
      return false;
    }
    if (tid.indexOf('send') !== -1 || tid.indexOf('submit') !== -1) return true;
    if (tip.indexOf('send') !== -1 && tip.indexOf('record') === -1 && tip.indexOf('cancel') === -1) return true;
    if (/\b(send|submit|queue)\b|发送/.test(aria + ' ' + title)) return true;
    if (btn.type === 'submit') return true;
    return false;
  }

  function onComposerInput(ev) {
    var target = ev.target;
    if (!target || typeof target.closest !== 'function') return;
    var host = target.closest('#antigravity\\.agentSidePanelInputBox, [data-testid="agent-input-box"]');
    if (!host) return;
    var now = Date.now();
    lastActivityAt = now;
    lastTypingAt = now;
    if (currentState === 'sleep' || currentState === 'idle') {
      stepState();
    }

    if (ev.type === 'keydown' && config.wishBurstEnabled && ev.key === 'Enter' && !ev.shiftKey && !ev.altKey && !ev.isComposing && ev.keyCode !== 229) {
      var draftBefore = readComposerDraftText(host);
      var hasContent = draftBefore.length > 0 || hasComposerAttachment(host);
      if (!hasContent) return;

      if (!isAutocompleteMenuOpen()) {
        triggerWishBurst('enter');
      } else {
        if (pendingSendCheckTimer) clearTimeout(pendingSendCheckTimer);
        pendingSendCheckTimer = setTimeout(function () {
          pendingSendCheckTimer = null;
          var after = readComposerDraftText(host);
          if (after.length === 0) {
            triggerWishBurst('enter-confirm');
          }
        }, 160);
      }
    }
  }

  function onComposerClick(ev) {
    if (!config.enabled || !config.wishBurstEnabled) return;
    var target = ev.target;
    if (!target || typeof target.closest !== 'function') return;
    var host = target.closest('#antigravity\\.agentSidePanelInputBox, [data-testid="agent-input-box"]');
    if (!host) return;
    var btn = target.closest('button');
    if (!btn || !isSendButtonElement(btn)) return;
    var draft = readComposerDraftText(host);
    if (draft.length > 0 || hasComposerAttachment(host)) {
      lastTypingAt = Date.now();
      triggerWishBurst('click-send');
    }
  }

  function onUserPointerDown() {
    lastActivityAt = Date.now();
  }

  function bindEvents() {
    if (listenersBound) return;
    doc.addEventListener('input', onComposerInput, true);
    doc.addEventListener('keydown', onComposerInput, true);
    doc.addEventListener('click', onComposerClick, true);
    doc.addEventListener('pointerdown', onUserPointerDown, true);
    listenersBound = true;
  }

  function unbindEvents() {
    if (!listenersBound) return;
    doc.removeEventListener('input', onComposerInput, true);
    doc.removeEventListener('keydown', onComposerInput, true);
    doc.removeEventListener('click', onComposerClick, true);
    doc.removeEventListener('pointerdown', onUserPointerDown, true);
    listenersBound = false;
  }

  function startLoops() {
    if (!animTimer) animTimer = setInterval(stepAnimation, 90);
    if (!stateTimer) stateTimer = setInterval(stepState, 380);
    if (!domObserver && typeof MutationObserver === 'function') {
      domObserver = new MutationObserver(function () {
        if (!config.enabled) return;
        if (config.catEnabled && (!stageEl || !doc.contains(stageEl))) {
          ensureStageMounted();
        }
      });
      domObserver.observe(doc.body || doc.documentElement, { childList: true, subtree: true });
    }
  }

  function stopLoops() {
    if (animTimer) { clearInterval(animTimer); animTimer = null; }
    if (stateTimer) { clearInterval(stateTimer); stateTimer = null; }
    if (domObserver) { domObserver.disconnect(); domObserver = null; }
  }

  function applyConfig(patch) {
    mergeConfig(patch);
    ensureSprites();
    applyStyleTag();
    if (!config.enabled) {
      if (stageEl && stageEl.parentNode) stageEl.parentNode.removeChild(stageEl);
      if (meteorEl && meteorEl.parentNode) meteorEl.parentNode.removeChild(meteorEl);
      mountedHost = null;
      return getStatus();
    }
    bindEvents();
    startLoops();
    ensureStageMounted();
    applyStagePosition();
    stepState();
    renderCurrentFrame(true);
    return getStatus();
  }

  function setExternalSignal(sig) {
    if (!sig || typeof sig !== 'object') return;
    var nextSteps = Number(sig.steps || 0);
    if (lastRunStepCount > 0 && nextSteps > lastRunStepCount) {
      lastStepBumpAt = Date.now();
    }
    if (nextSteps > 0) lastRunStepCount = nextSteps;
    externalSignal = {
      updatedAt: Date.now(),
      isThinking: Boolean(sig.isThinking),
      waitState: String(sig.waitState || ''),
      waitToolName: String(sig.waitToolName || ''),
      steps: nextSteps,
      isRunning: Boolean(sig.isRunning),
    };
  }

  function consumePendingPosition() {
    var p = pendingPositionSync;
    pendingPositionSync = null;
    return p;
  }

  function getStatus() {
    return {
      installed: true,
      version: VERSION,
      enabled: config.enabled,
      state: currentState,
      mounted: Boolean(stageEl && doc.contains(stageEl)),
      composerFound: Boolean(findMainComposerHost()),
      pendingPosition: consumePendingPosition(),
      config: Object.assign({}, config),
    };
  }

  function destroy() {
    destroyed = true;
    stopLoops();
    unbindEvents();
    if (wishGlowTimer) { clearTimeout(wishGlowTimer); wishGlowTimer = null; }
    if (pendingSendCheckTimer) { clearTimeout(pendingSendCheckTimer); pendingSendCheckTimer = null; }
    var s = doc.getElementById(STYLE_ID);
    if (s) s.remove();
    var st = doc.getElementById(STAGE_ID);
    if (st) st.remove();
    var mt = doc.getElementById(METEOR_ID);
    if (mt) mt.remove();
    if (stageEl && stageEl.parentNode) stageEl.parentNode.removeChild(stageEl);
    if (meteorEl && meteorEl.parentNode) meteorEl.parentNode.removeChild(meteorEl);
    doc.documentElement.removeAttribute(ROOT_ATTR);
    doc.documentElement.removeAttribute(STATE_ATTR);
    doc.documentElement.removeAttribute(TINT_ATTR);
    stageEl = null;
    spriteEl = null;
    tagEl = null;
    meteorEl = null;
    meteorAmbientEl = null;
    meteorBurstLayerEl = null;
    mountedHost = null;
    try { delete W[API_KEY]; } catch (_) { W[API_KEY] = undefined; }
    return { destroyed: true };
  }

  W[API_KEY] = {
    version: VERSION,
    applyConfig: applyConfig,
    setExternalSignal: setExternalSignal,
    triggerPet: triggerPet,
    triggerWishBurst: triggerWishBurst,
    status: getStatus,
    destroy: destroy,
  };

  if (W.__AGY_PIXEL_NEKO_BOOT_CONFIG__) {
    applyConfig(W.__AGY_PIXEL_NEKO_BOOT_CONFIG__);
  } else {
    applyConfig(DEFAULT_CONFIG);
  }

  return getStatus();
})();
