# Antigravity Gemini Neko Suite

> **100% Zero-Disk-Modification** visual customization plugin suite for Google Antigravity:  
> Frosted Glass Composer + **8 Selectable & Multi-Perch Pixel-Art AI Girl Companions** + Outfit-Faithful 4-Frame Physics Drag Animations + Signature Specials + 165Hz Pure-GPU Meteor Boot Intro.

[简体中文说明](./README.md)

---

## Preview

<p align="center">
  <img src="./assets/preview-demo.gif" alt="Antigravity Gemini Neko Suite Demo" width="880" />
</p>

> Full 1080p 60FPS showcase video with synthesized starlight chimes: [`assets/preview-1080p60.mp4`](./assets/preview-1080p60.mp4).

---

### All 8 AI Girls Showcase (`composer v5.1.0` · `boot-intro v3.3.0`)

<p align="center">
  <img src="./assets/all8-v51-showcase.png" alt="8 AI Girls v5.1.0 AI-PRO Lifted Showcase" width="880" />
</p>

## Included Plugins

### 1. `agy-pixel-neko-composer` (`v5.1.0`)
- **Frosted Glass Composer**: High-priority `backdrop-filter` glass styling with 3 presets (Lavender Smoke, Ice Clear, Midnight Glass) and state-aware glowing rims. Compatible with `agy-wallpaper-prism`.
- **8 Pixel-Art AI Girls & Multi-Perch Mode (166 Lossless WebP Frames)**: Includes **Gemini, DeepSeek, Claude, GPT, Grok, GLM, Qwen, and Kimi** loaded on demand. Switch freely via a 4×2 thumbnail selector or perch **1–8 AI girls simultaneously** along the composer rim with adjustable spacing.
- **Signature Special Animations & Persona Dialogue Tags**: Each companion features custom pixel-art facial expressions, unique working props, persona status tags, and right-click / idle-triggered signature specials (DeepSeek rice basin, Claude safety red card, GPT gold compute coins, Grok battle-axe sparks, GLM grudge notebook +1, Qwen folding-fan petals, Kimi 1M-context flute notes).
- **Outfit-Faithful AI-PRO 4-Frame Physics Drag**: Every companion expands to a `96×126` full-body lifted pose faithful to her original outfit with smooth 4-frame hip-aligned kicking legs and velocity-based pendulum inertia when dragged.
- **Shadow DOM Starlight Meteor Shower & Send-Triggered Twin Wish Burst**: Isolated from external theme CSS resets; sending any message launches twin cyan-violet and rose-gold wish meteors, starlight sparks, and rim aurora sweep.

### 2. `agy-gemini-boot-intro` (`v3.3.0`)
- **8-Character Boot Welcome Sync**: Supports following your active composer companion (default), picking any of the 8 AI girls, or randomizing each launch, with matching brand accents, star-ring halos, and exact match-cut landing onto the composer.
- **Zero-Canvas Pure-GPU Compositor Engine**: Runs entirely on the Chromium compositor thread (CSS Keyframes + WAAPI) with opaque occlusion culling during Acts 1–3 for buttery 60–165Hz smoothness and 0% idle overhead after teardown.
- **4-Act Seamless Match-Cut Intro** (default `6.4s`, configurable `3.0s–10.0s`):
  1. Romantic meteor shower & converging twin silk hero comets;
  2. Iconic 4-point Gemini star convergence bloom & dual shockwaves;
  3. High-resolution Gemini Neko welcome card with time-aware greetings;
  4. Night sky fades to reveal the live Antigravity workspace while the hero neko glides directly onto the exact live coordinates and scale of the perched pixel neko, cross-dissolving seamlessly into place.
- **3 Modes & Web Audio Chimes**: Default Meteor + Seamless Neko Landing, Quick Star Flash, or Custom Local MP4/WebM Video Intro. Press `Esc` or click anytime to skip.

---

## Zero-Disk-Modification Architecture

- Never modifies `app.asar`, Antigravity installation binaries, or `~/.gemini/config/config.json`.
- Zero external npm dependencies (pure Node.js built-ins + passive loopback CDP + Shadow DOM).
- Clean teardown on toggle off; uninstall by simply removing the plugin folders.

---

## Installation

**Windows (PowerShell):**
```powershell
git clone https://github.com/A3964/-.git antigravity-gemini-neko-suite
cd antigravity-gemini-neko-suite
powershell -ExecutionPolicy Bypass -File .\install.ps1
```

**macOS / Linux:**
```bash
git clone https://github.com/A3964/-.git antigravity-gemini-neko-suite
cd antigravity-gemini-neko-suite
chmod +x ./install.sh && ./install.sh
```

Then restart Antigravity (or toggle both plugins on in the **Plugins** sidebar).

## License

[MIT](./LICENSE)
