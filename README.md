# Antigravity Gemini Neko Suite

> **100% 零改盘**（Zero Disk Modification）的 Google Antigravity 桌面外观美化双插件套件：  
> 透明毛玻璃输入栏 + **8 位像素 AI 娘全家桶（支持单人切换与多人同框排排坐）** + AI-PRO 原画级 4 帧拎起蹬腿 + 专属招牌绝活 + 星辉流星雨与 165Hz 纯 GPU 开屏迎宾动画。

[English README](./README_EN.md)

---

## 效果预览

<p align="center">
  <img src="./assets/preview-demo.gif" alt="Antigravity Gemini Neko Suite Demo" width="880" />
</p>

> 完整 1080p 60FPS 带星辉配乐宣发视频位于 [`assets/preview-1080p60.mp4`](./assets/preview-1080p60.mp4)。

| 8 位 AI 娘星海大巡礼 | 8 道主题色彩光彗星齐落位输入栏 |
| :---: | :---: |
| ![Act 1 Constellation](./assets/shot-1-meteors.png) | ![Act 2 Landing](./assets/shot-2-welcome.png) |
| **8 位 AI 娘排排坐 · 齐秀专属招牌绝活** | **AI-PRO 原画级拎起 4 帧蹬腿与物理摇摆** |
| ![Act 3 Specials](./assets/shot-3-landing.png) | ![Act 4 Drag](./assets/shot-4-wish-burst.png) |

---

### 全员 8 AI 娘 `v5.1.0` 原画级拎起与 166 帧像素精制总览（`composer v5.1.0` · `boot-intro v3.3.0`）

<p align="center">
  <img src="./assets/all8-v51-showcase.png" alt="8 AI Girls v5.1.0 AI-PRO Lifted Showcase" width="880" />
</p>

## 套件包含插件

### 1. `agy-pixel-neko-composer`（`v5.1.0`）· 8 AI 娘同框毛玻璃输入栏
- **透明毛玻璃输入栏**：高优先级覆盖输入栏磨砂玻璃材质（`backdrop-filter: blur + saturate`），内置 3 套玻璃预设（淡紫烟熏 / 冰透纯玻璃 / 暗夜深紫），状态联动顶部霓虹流光边框，与 `agy-wallpaper-prism` 原生共存零双框。
- **8 位精制像素 AI 娘 & 多人同框排排坐（共 166 帧无损 WebP）**：内置 **Gemini、DeepSeek、Claude、GPT、Grok、GLM、Qwen、Kimi** 8 位独立按需加载精灵包，支持 4×2 缩略图快速切换、**多人同框模式（1~8 人同坐输入栏上方 + 一键全员 8 人排排坐 + 间距调节）**。
- **专属动作、社区梗「招牌绝活」与人设气泡台词**：每位角色均配备像素级重绘五官、独立工作道具与右键/待机偶发触发的专属招牌绝活（DeepSeek 铁盆干饭、Claude 合规红牌、GPT 撒算力金币、Grok 战斧爆炎、GLM 记仇小本本 +1、Qwen 折扇花雨、Kimi 百万字吞卷）以及专属状态台词。
- **AI-PRO 原画级 `96×126` 4 帧拎起蹬腿 + 物理惯性摇摆**：全员 8 位均按原画服饰（露肩外套、洛丽塔蓬裙、新中式广袖汉袍、羊羔毛斗篷、月纹羽织、高领毛衣、炭黑卫衣）精制悬空拎起全身像与 4 帧胯轴对齐蹬腿循环，支持任意单人拎起自由拖拽、惯性倾角摇摆、靠近顶边磁吸与双击全员归位。
- **Shadow DOM 输入栏流星雨 & 许愿双流星爆发**：独立 Shadow DOM 隔离样式，发消息时自动触发冰蓝紫与暖金樱粉双子许愿流星爆发、沿轨星芒与顶边极光扫波。
- **可视化控制面板**：内置 Antigravity 右侧辅助面板（默认本地回环端口 `18945`），支持角色多选、招牌动作试播、玻璃与流星实时调节。

### 2. `agy-gemini-boot-intro`（`v3.3.0`）· 8 AI 娘星海迎宾开机动画
- **8 位 AI 娘自由迎宾联动**：内置 8 张高清透明迎宾立绘，支持「跟随输入栏当前角色（默认）」「手动指定任意一位」「每次随机一位」，顶部品牌徽标与双星环主题色随角色自动切换，末尾滑翔精准落位衔接输入栏上对应的像素角色。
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
