# Mellow

**True-Color Warm Paper Ink & Highlight-Guarded Adaptive Dark Mode for Chrome**

[English](README.md) | [简体中文](README.zh-CN.md)

[![Version: 1.5.6](https://img.shields.io/badge/Version-1.5.6-d97757)](src/manifest.json)
[![Manifest V3](https://img.shields.io/badge/Chrome-Manifest_V3-4285F4?logo=googlechrome&logoColor=white)](src/manifest.json)
[![License: MIT](https://img.shields.io/badge/License-MIT-2ea44f)](LICENSE)
[![Privacy: 100% Local](https://img.shields.io/badge/Privacy-100%25_Local_Zero_Tracking-38bdf8)](#privacy-and-permissions)
[![Languages: EN / 中文](https://img.shields.io/badge/UI-EN_%2F_%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-8b5cf6)](src/shared/i18n.js)

Mellow is an open-source Chrome extension engineered for **effortless, all-day web reading**. Unlike generic blue-light overlays that wash every photo in murky yellow, Mellow semantically remaps bright white backgrounds into soft **true-color warm paper** while keeping illustrations and photos vivid—and transitions smoothly into a **highlight-guarded adaptive dark mode** at night.

---

## Five Light Scenes, One Page

| Original | Paper (Daytime True-Color) |
| :---: | :---: |
| ![Original white page with lake illustration](docs/screenshots/original.png) | ![Paper scene: warm paper background with vivid illustration colors](docs/screenshots/paper.png) |

| Dusk (Evening Warmth) | Midnight (Adaptive Dark) | Focus (Low-Distraction) |
| :---: | :---: | :---: |
| ![Dusk scene: softer brightness and warmer tone](docs/screenshots/dusk.png) | ![Midnight scene: warm charcoal dark mode](docs/screenshots/midnight.png) | ![Focus scene: reduced saturation for deep reading](docs/screenshots/focus.png) |

<details>
<summary>Compare all 4 Midnight dark themes (Charcoal · Graphite · OLED · Slate)</summary>

| Charcoal | Graphite |
| :---: | :---: |
| ![Midnight Charcoal](docs/screenshots/midnight.png) | ![Midnight Graphite](docs/screenshots/midnight-graphite.png) |

| OLED | Slate |
| :---: | :---: |
| ![Midnight OLED](docs/screenshots/midnight-oled.png) | ![Midnight Slate](docs/screenshots/midnight-slate.png) |

</details>

*Rendered with Mellow v1.5.6 in Chromium on the same sample article. Exact results adapt dynamically to each website's stylesheet.*

---

## Why Mellow?

Most eye-comfort extensions either slap a flat tinted film over the entire viewport (ruining images) or blindly invert CSS colors (creating harsh glare or broken media). Mellow separates **reading surface**, **typography**, and **media highlights**.

| Dimension | Generic Blue-Light Overlay | Naive Dark Mode Inverter | Mellow |
| :--- | :--- | :--- | :--- |
| **Daytime Reading** | Yellow film washes out photos & UI | Dark-only; unhelpful in daylight | **True-color warm paper (`paperInk`) softens white backgrounds while keeping photos vivid** |
| **Nighttime Dark Mode** | Just dims brightness; still harsh | Flat inversion breaks icons & images | **Smart adaptive engine with 4 curated palettes (`Charcoal`, `Graphite`, `OLED`, `Slate`) + native-dark awareness** |
| **Media & Photos at Night** | Muddy tint | Blinding white photos or inverted colors | **Nonlinear Highlight Guard dims harsh highlights (70–100%) and restores 100% on 250 ms hover** |
| **White-Flash Prevention** | None | Often flashes white before load | **Anti-Flash Shield injected at `document_start`** |
| **Reading Ergonomics** | Brightness slider only | Toggle only | **Reading Spotlight band, optional paper grain, crisp typography & 20-20-20 eye-break reminders** |
| **Privacy & Footprint** | Often bundles telemetry | Heavy or subscription-gated | **100% free, zero analytics, strictly local storage (Manifest V3)** |

---

## Core Capabilities

1. **5 Curated Light Scenes** — Switch instantly between `Original`, `Paper` (true-color daytime paper), `Dusk` (warm evening tone), `Midnight` (adaptive dark mode), and `Focus` (low-saturation reading). Click the active scene again to toggle back to Original.
2. **Dual Dark Engines & 4 Midnight Palettes** — Powered by a semantic `smart` engine (plus `filter` fallback) with 4 tuned themes: `Charcoal`, `Graphite`, `OLED`, and `Slate`. Automatically respects native dark websites unless explicitly overridden.
3. **Nonlinear Highlight Guard & Hover Reveal** — Tames blinding bright images and videos in dark mode with an adjustable ceiling (`70%–100%`), then smoothly restores full `100%` brightness after hovering for `250 ms`.
4. **Circadian Rhythm Scheduler** — Automatically switches between your chosen day and night scenes by **Sunset**, **Custom Schedule**, or **System Theme**.
5. **Custom Recipes & Per-Site Rules** — Save favorite brightness/warmth combinations as one-click recipes, set site-specific overrides or exclusions, and back up configurations via local JSON export/import.
6. **Reading Ergonomics Toolkit** — Includes an adjustable **Reading Spotlight** focus band, **Anti-Flash Shield**, optional subtle **Paper Grain**, **Crisp Type / High Legibility** toggles, and **20-20-20 Eye-Break Reminders**.
7. **Bilingual UI (EN / 简体中文)** — Automatically matches browser language or switches manually inside the popup.

---

## Control Panel

| Light & Scenes | Midnight Themes | Circadian Rhythm |
| :---: | :---: | :---: |
| ![Light panel: Paper scene with brightness and warmth sliders](docs/screenshots/panel-paper.png) | ![Midnight panel: dark theme selector](docs/screenshots/panel-midnight.png) | ![Rhythm panel: sunset, schedule or system theme](docs/screenshots/panel-rhythm.png) |

---

## Quick Start (Install Locally)

1. Download this repository (**Code → Download ZIP**) and extract it to a permanent folder.
2. Open `chrome://extensions/` in Chrome (or any Chromium-based browser) and enable **Developer mode** in the top-right corner.
3. Click **Load unpacked** and select the **`src`** directory inside the extracted folder.
4. Reload any standard `http://` or `https://` tab and click the **Mellow** icon in your toolbar. *(Chrome internal pages such as `chrome://` are restricted by the browser.)*

---

## Keyboard Shortcuts

Customize anytime at `chrome://extensions/shortcuts`.

| Shortcut | Action |
| :--- | :--- |
| `Alt + Shift + M` | Toggle Mellow on / off |
| `Alt + Shift + S` | Cycle scenes (`Paper → Dusk → Midnight → Focus → Original`) |
| `Alt + Shift + D` | Toggle Midnight dark mode |
| `Alt + Shift + R` | Toggle Reading Spotlight band |

---

## Privacy and Permissions

- **100% Local, Zero Telemetry**: Mellow contains no analytics, tracking pixels, or external API calls. All preferences, recipes, and site rules stay in local browser storage. *(v1.5.6 removed Chrome Sync; exported JSON backups may contain your saved hostnames—keep them private.)*
- **`http://*/*` & `https://*/*`**: Required to adapt page styles at `document_start`. The background service worker may fetch same-page cross-origin stylesheets **without credentials** so the smart dark engine can inspect CSS rules accurately.
- **`storage`, `tabs`, `alarms`**: Used strictly for local settings, per-site rules/live updates, circadian schedules, and optional 20-20-20 eye-break reminders.

---

## Development & Testing

Requires **Python 3.10+**. The build script uses only the Python standard library. Edit `src/shared/constants.js` and `src/shared/engine_math.js` before rebuilding the generated `src/content/mellow_core.js`.

```bash
# Regenerate icons, sync core bundle, and build unpacked + versioned ZIP in dist/
python scripts/build.py

# Install test dependencies and run regression suite
python -m pip install pytest pillow playwright
python -m playwright install chromium
python -m pytest -q tests/test_mellow.py
```

*Browser regression tests require a graphical desktop and run against a local loopback fixture with an isolated temporary Chromium profile.*

---

## License

[MIT](LICENSE)
