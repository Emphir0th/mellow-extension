# Mellow

A Chrome extension that softens bright web pages without applying a blanket tint to every photo. Choose Paper, Dusk, Midnight, Focus or Original. Adjust brightness and warmth, save site preferences, or follow a schedule.

## Try it locally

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
