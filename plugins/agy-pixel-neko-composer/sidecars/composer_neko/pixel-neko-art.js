// Multi-character pixel-art AI girl sprite registry & renderer for agy-pixel-neko-composer (v4.8.0).
// Supports 8 AI girl companions (Gemini, Claude, DeepSeek, GPT, Grok, GLM, Qwen, Kimi) with on-demand
// lossless WebP sprite pack registration, 4-frame physics drag animations, signature specials, and multi-perching.

(function definePixelNekoArt(globalScope) {
  'use strict';

  var VERSION = '5.1.0';

  var PIXEL_NEKO_PALETTES = {
    'gemini-classic': {
      id: 'gemini-classic',
      label: '原画经典色调',
      cssFilter: 'none',
    },
    'starlight-vivid': {
      id: 'starlight-vivid',
      label: '星辉增艳款',
      cssFilter: 'saturate(1.22) contrast(1.04)',
    },
    'sakura-tint': {
      id: 'sakura-tint',
      label: '樱粉微醺款',
      cssFilter: 'hue-rotate(24deg) saturate(1.12)',
    },
    'ice-aqua': {
      id: 'ice-aqua',
      label: '星海冰蓝款',
      cssFilter: 'hue-rotate(-24deg) saturate(1.15)',
    },
  };

  var CHARACTERS = [
    { id: 'gemini',   name: 'Gemini',   label: 'Gemini 猫娘',   accent: '#a78bfa', accent2: '#38bdf8', width: 96, height: 96, fullHeight: 126, specialLabel: '' },
    { id: 'claude',   name: 'Claude',   label: 'Claude 娘',     accent: '#f97316', accent2: '#fbbf24', width: 96, height: 96, fullHeight: 126, specialLabel: '合规红牌' },
    { id: 'deepseek', name: 'DeepSeek', label: 'DeepSeek 鲸娘', accent: '#60a5fa', accent2: '#818cf8', width: 96, height: 96, fullHeight: 126, specialLabel: '铁盆干饭' },
    { id: 'gpt',      name: 'GPT',      label: 'GPT 龙娘',      accent: '#2dd4bf', accent2: '#e2e8f0', width: 96, height: 96, fullHeight: 126, specialLabel: '撒算力金币' },
    { id: 'grok',     name: 'Grok',     label: 'Grok 战斧娘',   accent: '#fbbf24', accent2: '#ef4444', width: 96, height: 96, fullHeight: 126, specialLabel: '战斧爆炎' },
    { id: 'glm',      name: 'GLM',      label: 'GLM 狐耳娘',    accent: '#3b82f6', accent2: '#6366f1', width: 96, height: 96, fullHeight: 126, specialLabel: '记仇小本本' },
    { id: 'qwen',     name: 'Qwen',     label: 'Qwen 折扇娘',   accent: '#a855f7', accent2: '#fbbf24', width: 96, height: 96, fullHeight: 126, specialLabel: '折扇花雨' },
    { id: 'kimi',     name: 'Kimi',     label: 'Kimi 月笛娘',   accent: '#93c5fd', accent2: '#e0e7ff', width: 96, height: 96, fullHeight: 126, specialLabel: '百万字吞卷' },
  ];

  var CHAR_META_MAP = {};
  for (var i = 0; i < CHARACTERS.length; i++) {
    CHAR_META_MAP[CHARACTERS[i].id] = CHARACTERS[i];
  }

  var prevCache = (globalScope.__AGY_PIXEL_NEKO_ART__ && globalScope.__AGY_PIXEL_NEKO_ART__.VERSION === VERSION)
    ? (globalScope.__AGY_PIXEL_NEKO_ART__.CHARS || {})
    : {};
  var CHARS = Object.assign({}, prevCache);
  var SPRITE_CACHE = {};

  function registerCharacter(pack) {
    if (!pack || !pack.id || !pack.frames) return false;
    CHARS[pack.id] = pack;
    // Invalidate built SVG cache for this character
    var keys = Object.keys(SPRITE_CACHE);
    for (var k = 0; k < keys.length; k++) {
      if (keys[k].indexOf(pack.id + ':') === 0) delete SPRITE_CACHE[keys[k]];
    }
    return true;
  }

  function hasCharacter(charId) {
    return Boolean(CHARS[charId] && CHARS[charId].frames);
  }

  function getCharacterMeta(charId) {
    var base = CHAR_META_MAP[charId] || CHARACTERS[0];
    var pack = CHARS[charId];
    if (!pack) return base;
    return Object.assign({}, base, {
      width: pack.width || base.width,
      height: pack.height || base.height,
      fullHeight: pack.fullHeight || base.fullHeight,
      specialLabel: pack.specialLabel || base.specialLabel || '',
      tags: pack.tags || null,
      hasSpecial: Boolean(pack.frames && pack.frames.special_1),
    });
  }

  function makeSvgFrame(uri, width, height, cssFilter) {
    var filterAttr = (cssFilter && cssFilter !== 'none') ? (' style="filter:' + cssFilter + '"') : '';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width + ' ' + height + '" width="' + width + '" height="' + height + '" shape-rendering="crispEdges">'
      + '<image href="' + uri + '" x="0" y="0" width="' + width + '" height="' + height + '" preserveAspectRatio="xMidYMax meet"' + filterAttr + ' style="image-rendering:pixelated"/>'
      + '</svg>';
  }

  function buildCharacterSprites(charId, paletteId) {
    var cid = CHARS[charId] ? charId : (CHARS.gemini ? 'gemini' : Object.keys(CHARS)[0]);
    if (!cid || !CHARS[cid]) return {};
    var pal = PIXEL_NEKO_PALETTES[paletteId] || PIXEL_NEKO_PALETTES['gemini-classic'];
    var cacheKey = cid + ':' + pal.id;
    if (SPRITE_CACHE[cacheKey]) return SPRITE_CACHE[cacheKey];

    var pack = CHARS[cid];
    var w = pack.width || 96;
    var h = pack.height || 96;
    var fullH = pack.fullHeight || h;
    var frames = pack.frames || {};
    var out = {};
    var names = Object.keys(frames);
    for (var j = 0; j < names.length; j++) {
      var name = names[j];
      var fh = (name.indexOf('drag_') === 0) ? fullH : h;
      out[name] = makeSvgFrame(frames[name], w, fh, pal.cssFilter);
    }
    SPRITE_CACHE[cacheKey] = out;
    return out;
  }

  function buildPixelNekoSprites(paletteId) {
    return buildCharacterSprites('gemini', paletteId);
  }

  globalScope.__AGY_PIXEL_NEKO_ART__ = {
    VERSION: VERSION,
    WIDTH: 96,
    HEIGHT: 96,
    FULL_HEIGHT: 126,
    PALETTES: PIXEL_NEKO_PALETTES,
    CHARACTERS: CHARACTERS,
    CHARS: CHARS,
    registerCharacter: registerCharacter,
    hasCharacter: hasCharacter,
    getCharacterMeta: getCharacterMeta,
    buildCharacterSprites: buildCharacterSprites,
    buildPixelNekoSprites: buildPixelNekoSprites,
  };
})(typeof window !== 'undefined' ? window : globalThis);
