# Mellow｜柔光暖纸与护眼阅读扩展

**真彩暖纸护眼 × 高光保护自适应暗黑模式 · 开源 Chrome 阅读扩展**

[English](README.md) | [简体中文](README.zh-CN.md)

[![版本: 1.5.6](https://img.shields.io/badge/Version-1.5.6-d97757)](src/manifest.json)
[![Manifest V3](https://img.shields.io/badge/Chrome-Manifest_V3-4285F4?logo=googlechrome&logoColor=white)](src/manifest.json)
[![开源协议: MIT](https://img.shields.io/badge/License-MIT-2ea44f)](LICENSE)
[![隐私: 100% 本地零追踪](https://img.shields.io/badge/Privacy-100%25_Local_Zero_Tracking-38bdf8)](#隐私与权限说明)
[![双语界面: EN / 中文](https://img.shields.io/badge/UI-EN_%2F_%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-8b5cf6)](src/shared/i18n.js)

Mellow 是一款面向**全天候舒适阅读**设计的开源 Chrome 扩展。不同于直接盖一层发黄滤镜的普通护眼插件，Mellow 通过语义级配色重映射，把刺眼的网页白底调成柔和的**真彩暖纸底色**，同时完整保留文章插图与照片的原本色彩；入夜后平滑切换至带**媒体高光保护**的自适应暗黑模式。

---

## 同一篇文章，五种光感场景

| 原样 · Original | 暖纸 · Paper（白天真彩护眼） |
| :---: | :---: |
| ![原样，白底与湖景插图](docs/screenshots/original.png) | ![暖纸，米白底保留湖水与船帆的原本色彩](docs/screenshots/paper.png) |

| 暮色 · Dusk（傍晚柔和暖光） | 静夜 · Midnight（自适应暗黑） | 专注 · Focus（低饱和静心阅读） |
| :---: | :---: | :---: |
| ![暮色，降低亮度并增加暖色](docs/screenshots/dusk.png) | ![静夜，暖炭背景与浅色正文](docs/screenshots/midnight.png) | ![专注，降低页面与插图饱和度](docs/screenshots/focus.png) |

<details>
<summary>展开对比静夜的 4 种深色配色（暖炭 · 舒目灰 · 纯黑 OLED · 黛蓝）</summary>

| 暖炭 · Charcoal | 舒目灰 · Graphite |
| :---: | :---: |
| ![静夜暖炭](docs/screenshots/midnight.png) | ![静夜舒目灰](docs/screenshots/midnight-graphite.png) |

| 纯黑 · OLED | 黛蓝 · Slate |
| :---: | :---: |
| ![静夜纯黑](docs/screenshots/midnight-oled.png) | ![静夜黛蓝](docs/screenshots/midnight-slate.png) |

</details>

*以上截图均由 Mellow v1.5.6 在 Chromium 中渲染同一篇示例文章，实际效果会根据不同网站的原有样式动态适配。*

---

## 为什么做 Mellow？

市面上大多数护眼或暗黑插件，要么是简单粗暴地全屏叠一层黄膜（导致图片发灰发黄），要么是暴力反色（导致图标错乱、夜间图片刺眼）。Mellow 将**阅读底色**、**正文排版**与**媒体高光**拆开独立处理：

| 对比维度 | 普通全屏护眼滤镜 | 传统暴力反色暗黑插件 | Mellow |
| :--- | :--- | :--- | :--- |
| **白天长文阅读** | 全屏叠黄膜，图片和界面一起偏色 | 只有暗黑模式，白天体验割裂 | **真彩暖纸引擎（`paperInk`），柔和纸质底色 + 完整保留插图原色** |
| **夜间暗黑模式** | 仅压暗亮度，白底依然刺眼 | 简单反色，易破坏 UI 与图表 | **智能动态暗黑引擎 + 4 套调校配色（暖炭/舒目灰/纯黑/黛蓝）+ 原生暗黑站点自动避让** |
| **暗黑模式下的图片** | 整体偏暗发灰 | 刺眼高亮或颜色反转 | **非线性高光保护（70–100% 可调），鼠标悬停 250ms 丝滑恢复 100% 原亮度** |
| **夜间打开防白闪** | 无 | 页面加载瞬间常闪白光 | **防白屏闪瞎护盾（`document_start` 提前介入）** |
| **阅读人体工学** | 只有亮度条 | 只有开关 | **阅读聚光灯、微纸纹质感、清晰排版增强、20-20-20 护眼休息提醒** |
| **隐私与免费程度** | 常带统计或广告 | 体积臃肿或收费墙 | **100% 免费开源、零埋点、纯本地存储（Manifest V3）** |

---

## 核心能力

1. **5 大光感场景一键切换** — 内置「原样」「暖纸」「暮色」「静夜」「专注」五种场景，点击已激活场景即可快速恢复原样。
2. **双暗黑引擎 × 4 套静夜配色** — 默认采用语义级 `smart` 动态引擎（兼容 `filter` 回退模式），提供 `暖炭 Charcoal`、`舒目灰 Graphite`、`纯黑 OLED`、`黛蓝 Slate` 四种暗黑主题，并智能识别原生暗黑网站。
3. **媒体非线性高光保护 + 悬停还原** — 暗黑模式下自动柔化刺眼的图片与视频高光（上限 `70%–100%` 可调），鼠标悬停 `250ms` 自动恢复 `100%` 原图观感。
4. **昼夜节律自动切换** — 支持按**日落时间**、**自定义时段**或**跟随系统主题**，自动在白天与夜间场景之间切换。
5. **自定义配方 & 单站独立规则** — 把顺手的亮度、色温组合保存为一键配方；支持为单个网站设置专属模式或白名单排除，并提供本地 JSON 导入导出。
6. **专注阅读工具箱** — 内置可调高度与暗度的**阅读聚光灯**、**防白闪护盾**、可选**微纸纹**、**清晰排版/高可读增强**以及 **20-20-20 护眼休息提醒**。
7. **原生中英双语界面** — 自动跟随浏览器语言，也可在面板顶部一键切换中/英文。

---

## 控制面板预览

| 光感与场景 · Light | 静夜配色 · Themes | 昼夜节律 · Schedule |
| :---: | :---: | :---: |
| ![选择暖纸，调整亮度和色温](docs/screenshots/panel-paper.png) | ![选择静夜并切换深色主题](docs/screenshots/panel-midnight.png) | ![按日落、定时或系统主题切换场景](docs/screenshots/panel-rhythm.png) |

---

## 本地安装与试用

1. 在仓库顶部点击 **Code → Download ZIP**，解压到准备长期保留的目录。
2. 在 Chrome（或 Edge / Brave / Arc 等 Chromium 浏览器）地址栏打开 `chrome://extensions/`，开启右上角的 **开发者模式**。
3. 点击 **加载已解压的扩展程序**，选择解压目录中的 **`src`** 文件夹。
4. 刷新任意普通 `http://` 或 `https://` 网页，点击工具栏的 **Mellow** 图标即可开始使用。*（浏览器受限页面如 `chrome://` 不允许扩展注入。）*

---

## 全局快捷键

可在 `chrome://extensions/shortcuts` 随时自定义：

| 快捷键 | 功能 |
| :--- | :--- |
| `Alt + Shift + M` | 开启 / 关闭 Mellow 柔光 |
| `Alt + Shift + S` | 循环切换场景（暖纸 → 暮色 → 静夜 → 专注 → 原样） |
| `Alt + Shift + D` | 快速开关静夜暗黑模式 |
| `Alt + Shift + R` | 开关阅读聚光灯 |

---

## 隐私与权限说明

- **100% 本地运行，零追踪**：Mellow 不接入任何统计分析或远端服务，所有偏好、配方和站点规则仅保存在浏览器本地。*（v1.5.6 已移除 Chrome Sync；导出的 JSON 备份包含你设置的站点域名，请妥善私密保管。）*
- **`http://*/*` 与 `https://*/*`**：用于在 `document_start` 阶段适配网页样式；后台 Service Worker 可能会以**不携带凭据**的方式拉取页面同源/外链样式表，以供智能暗黑引擎解析 CSS 规则。
- **`storage`、`tabs`、`alarms`**：仅用于本地配置存储、单站规则与标签页实时同步、昼夜节律定时切换和可选的护眼休息提醒。

---

## 开发与测试

需要 **Python 3.10+**，构建脚本仅依赖标准库。若修改 `src/shared/constants.js` 或 `src/shared/engine_math.js`，请重新运行构建脚本以同步生成 `src/content/mellow_core.js`。

```bash
# 重新生成图标、同步核心脚本，并在 dist/ 生成 unpacked 目录与带版本号的 ZIP 包
python scripts/build.py

# 安装测试依赖并运行回归测试
python -m pip install pytest pillow playwright
python -m playwright install chromium
python -m pytest -q tests/test_mellow.py
```

*浏览器回归测试需要图形桌面环境，会在本地回环测试页与隔离的临时 Chromium 配置中运行。*

---

## 开源协议

[MIT](LICENSE)
