# Antigravity Gemini Neko Suite

> **100% Zero-Disk-Modification** visual customization plugin suite for Google Antigravity:  
> Frosted Glass Composer + 32-bit Pixel Gemini Neko Companion + Starlight Meteor Shower + 140Hz Pure-GPU Meteor Boot Intro with Seamless Match-Cut Landing.

[简体中文说明](./README.md)

---

## Preview

<p align="center">
  <img src="./assets/preview-demo.gif" alt="Antigravity Gemini Neko Suite Demo" width="880" />
</p>

> Full 1080p 60FPS showcase video with synthesized starlight chimes: [`assets/preview-1080p60.mp4`](./assets/preview-1080p60.mp4).

---

### New Artwork Showcase (`composer v4.4.0` · `boot-intro v3.2.0`)

<p align="center">
  <img src="./assets/neko-v44-showcase.png" alt="New Gemini Neko Artwork & Lifted Kicking-Legs Animation" width="680" />
</p>

## Included Plugins

### 1. `agy-pixel-neko-composer` (`v4.4.0`)
- **Frosted Glass Composer**: High-priority `backdrop-filter` glass styling with 3 presets (Lavender Smoke, Ice Clear, Midnight Glass) and state-aware glowing rims. Compatible with `agy-wallpaper-prism`.
- **32-bit Pixel Gemini Neko Companion**: Rebuilt 17-frame transparent pixel-art sprite set from the new full-body sitting artwork (`96×96` perched hugging-knees pose + `96×126` lifted dangling kicking-legs animation with black thigh-high socks) supporting 9 real-time states (`idle`, `sleep`, `typing`, `thinking`, `working`, `waiting`, `done`, `pet`, `drag`), free dragging with 22px magnetic rim snap, and double-click dock reset.
- **Shadow DOM Starlight Meteor Shower & Send-Triggered Twin Wish Burst**: Isolated from external theme CSS resets; sending any message launches twin cyan-violet and rose-gold wish meteors, starlight sparks, rim aurora sweep, and a glowing ring around the neko.
- **Built-in Aux Pane UI**: Port `18945` with live sliders and toggles.

### 2. `agy-gemini-boot-intro` (`v3.2.0`)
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
