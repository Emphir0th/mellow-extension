# Mellow

Mellow 是一款开源的 Chrome 阅读扩展。白天读长文，用「暖纸」把白底调成柔和的纸色，插图仍保留原来的色彩。傍晚可以切到「暮色」，夜里用「静夜」。想减少页面上的色彩干扰，就试试「专注」。

Mellow is an open-source Chrome extension for comfortable reading. Adjust brightness and warmth, save preferences for individual sites, or switch scenes on a schedule.

## 同一篇文章，五种场景 · Scenes

| 原样 · Original | 暖纸 · Paper |
| :---: | :---: |
| ![原样，白底与湖景插图](docs/screenshots/original.png) | ![暖纸，米白底保留湖水与船帆的颜色](docs/screenshots/paper.png) |

| 暮色 · Dusk | 静夜 · Midnight | 专注 · Focus |
| :---: | :---: | :---: |
| ![暮色，降低亮度并增加暖色](docs/screenshots/dusk.png) | ![静夜，暖炭背景与浅色正文](docs/screenshots/midnight.png) | ![专注，降低页面和插图的饱和度](docs/screenshots/focus.png) |

<details>
<summary>展开对比静夜的四种配色 · Compare Midnight themes</summary>

| 暖炭 · Charcoal | 舒目灰 · Graphite |
| :---: | :---: |
| ![静夜暖炭](docs/screenshots/midnight.png) | ![静夜舒目灰](docs/screenshots/midnight-graphite.png) |

| 纯黑 · OLED | 黛蓝 · Slate |
| :---: | :---: |
| ![静夜纯黑](docs/screenshots/midnight-oled.png) | ![静夜黛蓝](docs/screenshots/midnight-slate.png) |

</details>

以上截图由 Mellow v1.5.6 在 Chromium 中渲染同一篇示例文章。不同网站的效果会随原有样式变化。

## 使用面板 · Controls

| 光感 · Light | 静夜配色 · Themes | 昼夜节律 · Schedule |
| :---: | :---: | :---: |
| ![选择暖纸，调整亮度和色温](docs/screenshots/panel-paper.png) | ![选择静夜并切换深色主题](docs/screenshots/panel-midnight.png) | ![按日落、定时或系统主题切换场景](docs/screenshots/panel-rhythm.png) |

点击场景卡片即可切换，再点一次恢复原样。可以把常用的亮度和色温存为配方，也可以在「站点」中为某个网站单独设置。

## 安装与试用 · Try it locally

1. 在仓库顶部点击 **Code → Download ZIP**，解压到准备长期保留的目录。
2. 在 Chrome 地址栏打开 `chrome://extensions/`，开启右上角的「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择解压后的 **src** 文件夹。刷新普通网页，点击 Mellow 图标即可试用。


1. Open `chrome://extensions` and turn on Developer mode.
2. Click **Load unpacked** and select the **src** directory in this repository.
3. Reload an ordinary HTTP or HTTPS tab and open the Mellow popup. Chrome internal pages are outside the extension's scope.

| Shortcut | Action |
| --- | --- |
| Alt + Shift + M | Toggle Mellow |
| Alt + Shift + S | Cycle scenes |
| Alt + Shift + D | Toggle Midnight |
| Alt + Shift + R | Toggle the reading spotlight |

## Privacy and permissions

Mellow stores preferences, recipes and site rules locally. Exported JSON files can contain domains. Keep backups private. Version 1.5.6 removes Chrome Sync and ignores the old sync preference. It does not delete previous Chrome Sync data.

The extension uses HTTP/HTTPS access to adapt page styles. The background worker may request stylesheets from the page's CSS hosts without credentials. Mellow has no analytics service. Tabs access supports site rules and live updates. Alarms drive schedules and optional break reminders.

## Build and test

Use Python 3.10 or newer. The build uses the standard library. Edit `src/shared/constants.js` and `src/shared/engine_math.js` to change the generated `src/content/mellow_core.js`.

```sh
python scripts/build.py
python -m pip install pytest pillow playwright
python -m playwright install chromium
python -m pytest -q tests/test_mellow.py
```

The build regenerates icons, replaces `dist/unpacked` and creates a versioned ZIP in `dist`. Browser tests need a graphical desktop and run against a loopback fixture with a temporary Chromium profile.

## License

[MIT](LICENSE)
