# Antigravity Gemini Neko Suite

> **100% 零改盘**（Zero Disk Modification）的 Google Antigravity 桌面外观美化双插件套件：  
> 透明毛玻璃输入栏 + 32-bit 像素 Gemini 猫娘状态伴侣 + 星辉流星雨 + 165Hz 纯 GPU 流星海开屏动画（无缝落位衔接像素猫娘）。

[English README](./README_EN.md)

---

## 效果预览

<p align="center">
  <img src="./assets/preview-demo.gif" alt="Antigravity Gemini Neko Suite Demo" width="880" />
</p>

> 完整 1080p 60FPS 带星辉配乐宣发视频位于 [`assets/preview-1080p60.mp4`](./assets/preview-1080p60.mp4)。

| 漫天丝绸流星海 · 双子主流星交汇 | 小 Gemini 猫娘星海迎宾 |
| :---: | :---: |
| ![Act 1 Meteors](./assets/shot-1-meteors.png) | ![Act 3 Welcome](./assets/shot-2-welcome.png) |
| **画面回落 · 滑翔无缝衔接对话框** | **毛玻璃输入栏 · 像素猫娘与许愿双流星爆发** |
| ![Act 4 Landing](./assets/shot-3-landing.png) | ![Act 5 Wish Burst](./assets/shot-4-wish-burst.png) |

---

### 新立绘预览（`composer v4.4.0` · `boot-intro v3.2.0`）

<p align="center">
  <img src="./assets/neko-v44-showcase.png" alt="New Gemini Neko Artwork & Lifted Kicking-Legs Animation" width="680" />
</p>

## 套件包含插件

### 1. `agy-pixel-neko-composer`（`v4.4.0`）· 像素 Gemini 猫娘毛玻璃输入栏
- **透明毛玻璃输入栏**：高优先级覆盖输入栏磨砂玻璃材质（`backdrop-filter: blur + saturate`），内置 3 套玻璃预设（淡紫烟熏 / 冰透纯玻璃 / 暗夜深紫），状态联动顶部霓虹流光边框，与 `agy-wallpaper-prism` 原生共存零双框。
- **32-bit 高精像素小 Gemini 猫娘**：全新全身抱膝原画重绘的 17 帧透明像素立绘（`96×96` 抱膝坐姿停靠态 + `96×126` 拎起全身悬空黑袜蹬腿态），支持 **9 态实时状态感知**（待机 / 眨眼 / 打盹 / 陪打字 / 思考中 / 敲代码干活 / 等你确认 / 完工开心 / 摸头呼噜），支持自由拖拽、靠近顶边 22px 自动磁吸、双击一键归位。
- **Shadow DOM 输入栏流星雨**：独立 Shadow DOM 隔离样式，含常驻星辉流星雨、柔光星尘、环绕猫娘闪烁四芒星与顶边极光微雾，纯 CSS GPU 合成。
- **发消息彩蛋 · 许愿双流星爆发**：每次按下回车或点击发送消息时，输入栏上空划过冰蓝紫与暖金樱粉双子许愿流星、沿轨星芒、顶边极光扫波与猫娘星环高光，播完自动销毁零残留。
- **可视化控制面板**：内置 Antigravity 右侧辅助面板（默认本地回环端口 `18945`），支持实时调节透明度、模糊度、描边光晕、猫娘尺寸与水平位置、试放许愿双流星与状态预览。

### 2. `agy-gemini-boot-intro`（`v3.2.0`）· 星海流星雨与猫娘迎宾开机动画
- **零 Canvas · 纯 GPU 合成器引擎**：全部动画运行在 Chromium 独立合成器线程（CSS Keyframes + WAAPI `transform` / `opacity`）并启用 Act 1–3 静态不透明遮挡剔除，实测在高刷屏下稳定跑满 **138+ FPS**，播完彻底销毁所有节点与定时器（**0% 后台占用**）。
- **四幕电影级分镜（默认 `6.4s`，可在 `3.0s ~ 10.0s` 自由调节）**：
  1. **Act 1**：深空紫蓝银河 + 漫天浪漫斜向流星雨 + 冰蓝与暖金樱粉双子主流星弧线滑落；
  2. **Act 2**：双星交汇绽放 Gemini 蓝紫粉金四芒星、双层星光涟漪与星尘；
  3. **Act 3**：精抠高清原画小 Gemini 猫娘乘双星环迎宾，支持按早/午/晚/深夜时段自动问候或自定义迎宾语；
  4. **Act 4**：夜空淡出透出真实工作台，原画猫娘沿抛物弧线缩小滑落并**实时追踪主窗口像素猫娘的精确坐标与尺寸**，触底绽放落地双星环并无缝交叉溶解变身回像素猫娘。
- **3 种开场模式 + 星辉合成音效**：支持「流星海 + 猫娘无缝落位（默认）」「极速四芒星快闪」「本地自定义 MP4 / WebM 视频开场」，内置 Web Audio 实时合成星辉和弦与落地星铃，随时按 `Esc` 或点击秒跳过。

---

## 安全与架构原则

- **100% 零改盘**：绝不修改 `app.asar`、绝不修改 Antigravity 安装目录文件、绝不篡改 `~/.gemini/config/config.json`。
- **原生 Sidecar + 被动 CDP 热注入**：仅通过 Antigravity 官方插件 Sidecar 机制与本地回环 `127.0.0.1` CDP 端口注入运行时 Shadow DOM，总开关关闭即刻无痕还原，卸载只需删除插件目录。
- **零外部 npm 依赖**：全部 Sidecar 仅使用 Node.js 原生标准库，开箱即用。

---

## 快速安装

### 方式一：一键脚本安装（推荐）

**Windows (PowerShell)：**
```powershell
git clone https://github.com/A3964/-.git antigravity-gemini-neko-suite
cd antigravity-gemini-neko-suite
powershell -ExecutionPolicy Bypass -File .\install.ps1
```

**macOS / Linux：**
```bash
git clone https://github.com/A3964/-.git antigravity-gemini-neko-suite
cd antigravity-gemini-neko-suite
chmod +x ./install.sh && ./install.sh
```

### 方式二：手动安装
1. 将本仓库 `plugins/` 目录下的两个文件夹复制到 Antigravity 全局插件目录：
   - Windows：`%USERPROFILE%\.gemini\config\plugins\`
   - macOS / Linux：`~/.gemini/config/plugins/`
2. 重启 Antigravity，或在左侧 **Plugins** 面板中启用：
   - `Pixel Neko Composer · 像素 Gemini 猫娘毛玻璃输入栏`
   - `Gemini Boot Intro · 星海跃迁与猫娘迎宾开机动画`
3. 启用后即可在右侧辅助面板打开对应控制界面进行个性化调节（本地调试也可访问 `http://127.0.0.1:18945` 与 `http://127.0.0.1:18946`）。

---

## 卸载方式

直接删除 `~/.gemini/config/plugins/agy-pixel-neko-composer` 与 `~/.gemini/config/plugins/agy-gemini-boot-intro` 两个目录（以及可选的 `~/.gemini/antigravity/sidecar_data/` 下对应配置目录）并重启 Antigravity 即可完全无痕移除。

---

## 开源协议

本项目基于 [MIT License](./LICENSE) 开源。
