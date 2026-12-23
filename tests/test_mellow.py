"""Automated Chromium E2E, Dynamic CSS X.com parity, Shadow DOM, Modern CSS, Native Dark & v1.5 tests for Mellow."""
from __future__ import annotations

import http.server
import io
import json
import socketserver
import sys
import tempfile
import threading
import zipfile
from pathlib import Path

import pytest
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from build import render_mellow_core  # noqa: E402

UNPACKED = ROOT / "dist" / "unpacked"
ZIP_PATH = ROOT / "dist" / "mellow-v1.5.6.zip"

# Faithful X.com React-Native-Web + Modern CSS + Open Shadow DOM + Same-Origin Iframe fixture
X_V15_FIXTURE_HTML = """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Mellow v1.5 Full Fixture</title>
  <style id="react-native-stylesheet">
    * { box-sizing: border-box; }
    html, body { background-color: rgb(255, 255, 255); color: rgb(15, 20, 25); font-family: "Segoe UI", sans-serif; margin: 0; padding: 0; }
    .r-14lw9ot { background-color: rgb(255, 255, 255); }
    .r-f7f9f9 { background-color: rgb(247, 249, 249); }
    .r-18jsvk2 { color: rgb(15, 20, 25); }
    .r-mky { color: rgb(83, 100, 113); }
    .r-blue { color: rgb(29, 155, 240); }
    .r-4qtqp9 { fill: currentColor; }
    .r-1kqtdi0 { border-color: rgb(239, 243, 244); }
    .r-card-bd { border: 1px solid rgb(207, 217, 222); }
    .modern-oklch { background-color: oklch(0.98 0.004 240); color: oklch(0.2 0.01 240); border: 1px solid oklch(0.92 0.005 240); padding: 10px; border-radius: 10px; margin-top: 10px; }
    .modern-mix { background-color: color-mix(in oklab, white 92%, rgb(29, 155, 240)); color: oklab(0.22 0 0); padding: 10px; border-radius: 10px; margin-top: 10px; }
    .bg-url-combo { background: #ffffff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12'%3E%3Ccircle cx='6' cy='6' r='5' fill='%231d9bf0'/%3E%3C/svg%3E") no-repeat right 10px center; padding: 10px 30px 10px 10px; margin-top: 10px; border-radius: 10px; }
    .layout { display: flex; min-height: 100vh; }
    .sidebar { position: fixed; left: 0; top: 0; width: 220px; height: 100vh; will-change: transform; padding: 20px 18px; border-right: 1px solid rgb(239, 243, 244); }
    .nav-item { display: flex; align-items: center; gap: 14px; padding: 10px 12px; font-size: 17px; }
    .nav-icon { width: 24px; height: 24px; }
    .cta-post { margin-top: 16px; width: 100%; height: 42px; border-radius: 999px; border: none; background-color: rgb(15, 20, 25); color: rgb(255, 255, 255); font-weight: 700; font-size: 15px; }
    .timeline { margin-left: 220px; width: 580px; min-height: 100vh; border-right: 1px solid rgb(239, 243, 244); }
    .sticky-bar { position: sticky; top: 0; z-index: 5; display: flex; gap: 24px; padding: 14px 20px 0; background-color: rgba(255, 255, 255, 0.85); backdrop-filter: blur(12px); border-bottom: 1px solid rgb(239, 243, 244); }
    .tab-active { padding-bottom: 12px; font-weight: 700; border-bottom: 4px solid rgb(29, 155, 240); }
    .tab-idle { padding-bottom: 12px; }
    .tweet-cell { transform: translateY(0px); will-change: transform; padding: 16px 20px; border-bottom: 1px solid rgb(239, 243, 244); }
    .show-more { display: block; text-align: center; padding: 12px; border-bottom: 1px solid rgb(239, 243, 244); text-decoration: none; font-size: 14px; }
    .author-row { display: flex; align-items: center; gap: 6px; font-weight: 700; }
    .link-card { margin-top: 12px; border-radius: 16px; padding: 14px; }
    .sample-img { width: 140px; height: 80px; display: block; margin-top: 10px; border-radius: 10px; }
    .right-rail { margin-left: 24px; padding-top: 16px; width: 280px; }
    .trend-box { border-radius: 16px; padding: 14px; }
    #same-origin-frame { width: 100%; height: 64px; border: 1px solid rgb(207, 217, 222); border-radius: 10px; margin-top: 10px; }
  </style>
</head>
<body class="r-14lw9ot r-18jsvk2">
  <div class="layout r-14lw9ot">
    <aside class="sidebar r-14lw9ot" id="sidebar">
      <div class="nav-item r-18jsvk2">
        <svg id="home-svg" class="nav-icon r-4qtqp9 r-18jsvk2" viewBox="0 0 24 24"><g><path d="M12 3l9 8h-3v9h-5v-6h-2v6H6v-9H3z"/></g></svg>
        <span>Home</span>
      </div>
      <div class="nav-item r-18jsvk2">
        <svg id="explore-svg" class="nav-icon r-4qtqp9 r-18jsvk2" viewBox="0 0 24 24"><g><circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="2" fill="none"/><path d="M16.5 16.5L21 21" stroke="currentColor" stroke-width="2"/></g></svg>
        <span>Explore</span>
      </div>
      <div class="nav-item r-18jsvk2">
        <svg id="attr-svg" class="nav-icon" viewBox="0 0 24 24"><path id="attr-path" fill="#0f1419" d="M4 4h16v16H4z"/></svg>
        <span>Articles</span>
      </div>
      <button type="button" class="cta-post" id="cta-post">Post</button>
    </aside>

    <main class="timeline r-14lw9ot" id="timeline">
      <header class="sticky-bar" id="sticky-bar">
        <span class="tab-active r-18jsvk2" id="tab-active">For you</span>
        <span class="tab-idle r-mky" id="tab-idle">Following</span>
      </header>

      <a href="#posts" class="show-more r-blue" id="show-posts">Show 140 posts</a>

      <article class="tweet-cell r-14lw9ot" id="tweet-1">
        <div class="author-row">
          <span class="r-18jsvk2" id="author-name">Mellow Lab</span>
          <svg id="blue-badge" width="18" height="18" viewBox="0 0 24 24"><circle id="blue-circle" cx="12" cy="12" r="10" fill="#1d9bf0"/></svg>
          <span class="r-mky" id="handle-1">@mellow_ui · 2h</span>
        </div>
        <p class="r-18jsvk2" id="sample-p">Dynamic CSS perceptual dark mode should match Dark Reader clarity with zero white borders.</p>
        <div class="link-card r-f7f9f9 r-card-bd" id="link-card">
          <strong>Uniform Warm Paper Card</strong>
          <span id="faint-gray" style="color: rgb(168, 168, 168); margin-left: 8px; font-size: 13px;">Muted caption</span>
          <div style="display:flex; gap:10px; margin-top:10px;">
            <img id="sample-img" class="sample-img" style="margin-top:0;" alt="teal" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='80'%3E%3Crect width='140' height='80' fill='%233488aa'/%3E%3C/svg%3E">
            <img id="white-shot" class="sample-img" style="margin-top:0;" alt="white-shot" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='80'%3E%3Crect width='140' height='80' fill='%23ffffff'/%3E%3C/svg%3E">
            <img id="dark-photo" class="sample-img" style="margin-top:0;" alt="dark-photo" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='80'%3E%3Crect width='140' height='80' fill='%23506070'/%3E%3C/svg%3E">
          </div>
        </div>
        <div class="modern-oklch" id="modern-oklch">OKLCH Modern Card</div>
        <div class="modern-mix" id="modern-mix">Color-Mix Modern Card</div>
        <div class="bg-url-combo" id="bg-url-combo">Background Color + URL Preserved</div>
        <div id="shadow-host"></div>
        <iframe id="same-origin-frame" src="/iframe-doc"></iframe>
      </article>

      <article class="tweet-cell r-14lw9ot" id="tweet-2" style="background-color: rgb(255, 255, 255); border-bottom: 1px solid rgb(239, 243, 244);">
        <p class="r-18jsvk2">Inline-styled virtualized tweet cell.</p>
      </article>
    </main>

    <aside class="right-rail r-14lw9ot" id="right-rail">
      <div class="trend-box r-f7f9f9" id="trend-box" style="border: 1px solid rgb(239, 243, 244);">What's happening</div>
    </aside>
  </div>
  <script>
    // Attach an Open Shadow DOM component (like Reddit / YouTube Web Components)
    const host = document.getElementById("shadow-host");
    const sr = host.attachShadow({ mode: "open" });
    sr.innerHTML = `
      <style>
        .sh-box { background-color: rgb(255, 255, 255); color: rgb(20, 24, 28); border: 1px solid rgb(230, 234, 238); padding: 10px; border-radius: 10px; margin-top: 10px; }
      </style>
      <div class="sh-box" id="sh-box">Open Shadow DOM Widget</div>
    `;

    // Simulate React Native Web dynamically inserting an atomic rule after load
    setTimeout(() => {
      const sheet = document.getElementById("react-native-stylesheet").sheet;
      sheet.insertRule(".r-dyn-card { background-color: rgb(247, 249, 249); border: 1px solid rgb(239, 243, 244); }", sheet.cssRules.length);
      const dyn = document.createElement("div");
      dyn.id = "dyn-rnw-card";
      dyn.className = "r-dyn-card";
      dyn.textContent = "Dynamically hydrated tweet";
      document.getElementById("timeline").appendChild(dyn);
    }, 120);
  </script>
</body>
</html>
"""

IFRAME_DOC_HTML = """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <style>
    html, body { background-color: rgb(255, 255, 255); color: rgb(18, 22, 26); margin: 0; padding: 10px; font-family: sans-serif; }
  </style>
</head>
<body><div id="frame-text">Same-origin embedded frame</div></body>
</html>
"""

NATIVE_DARK_HTML = """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Native Dark App</title>
  <style>
    html, body { background-color: rgb(18, 20, 26); color: rgb(236, 238, 244); margin: 0; padding: 24px; font-family: sans-serif; }
    .panel { background-color: rgb(28, 32, 42); border: 1px solid rgb(50, 56, 70); padding: 16px; border-radius: 12px; }
  </style>
</head>
<body><div class="panel" id="native-panel">Already dark natively</div></body>
</html>
"""


class _FixtureHandler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Security-Policy", "default-src 'self' data:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'")
        self.end_headers()
        if self.path.startswith("/iframe-doc"):
            self.wfile.write(IFRAME_DOC_HTML.encode("utf-8"))
        elif self.path.startswith("/native-dark"):
            self.wfile.write(NATIVE_DARK_HTML.encode("utf-8"))
        else:
            self.wfile.write(X_V15_FIXTURE_HTML.encode("utf-8"))

    def log_message(self, format, *args):
        return


@pytest.fixture(scope="module")
def local_server():
    httpd = socketserver.TCPServer(("127.0.0.1", 0), _FixtureHandler)
    port = httpd.server_address[1]
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    yield f"http://127.0.0.1:{port}"
    httpd.shutdown()
    httpd.server_close()


def _parse_rgb(s: str) -> tuple[int, int, int]:
    inner = s[s.index("(") + 1 : s.index(")")]
    parts = [int(float(x.strip())) for x in inner.split(",")[:3]]
    return parts[0], parts[1], parts[2]


def test_manifest_v15_core_sync_and_no_mellow_plus():
    # Single-source-of-truth invariant: mellow_core.js must match freshly compiled shared modules
    core_file = ROOT / "src" / "content" / "mellow_core.js"
    assert core_file.read_text(encoding="utf-8") == render_mellow_core(), "mellow_core.js is out of sync with src/shared/*"

    # Legacy entitlements.js must be deleted
    assert not (ROOT / "src" / "shared" / "entitlements.js").exists()

    # Zero Mellow+ remnants in src
    for path in (ROOT / "src").rglob("*"):
        if path.is_file() and path.suffix in {".js", ".html", ".css", ".json"}:
            txt = path.read_text(encoding="utf-8")
            assert "Mellow+" not in txt, f"Found Mellow+ remnant in {path}"
            assert "plus-modal" not in txt, f"Found plus-modal remnant in {path}"

    assert UNPACKED.is_dir(), "dist/unpacked missing"
    manifest = json.loads((UNPACKED / "manifest.json").read_text(encoding="utf-8"))
    assert manifest["manifest_version"] == 3
    assert manifest["version"] == "1.5.6"
    assert manifest["short_name"] == "Mellow"
    assert set(manifest["permissions"]) == {"storage", "alarms", "tabs"}
    assert manifest["content_scripts"][0]["js"] == [
        "content/mellow_core.js",
        "content/overlays.js",
        "content/dynamic_dark_engine.js",
        "content/content_script.js",
    ]
    assert ZIP_PATH.is_file() and ZIP_PATH.stat().st_size > 15000
    with zipfile.ZipFile(ZIP_PATH) as zf:
        names = set(zf.namelist())
        assert {
            "manifest.json",
            "content/mellow_core.js",
            "content/overlays.js",
            "content/dynamic_dark_engine.js",
            "content/content_script.js",
            "content/mellow_engine.css",
            "popup/renderers.js",
        } <= names
        assert "shared/entitlements.js" not in names


def test_e2e_v15_full_engine_shadow_modern_css_and_popup(local_server, tmp_path):
    SHOT_DIR = tmp_path / "screenshots"
    SHOT_DIR.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory(prefix="mellow_pw_v15_") as user_data_dir:
        with sync_playwright() as p:
            context = p.chromium.launch_persistent_context(
                user_data_dir,
                headless=False,
                args=[
                    f"--disable-extensions-except={UNPACKED}",
                    f"--load-extension={UNPACKED}",
                    "--window-position=-2400,-2400",
                    "--no-first-run",
                ],
            )
            try:
                sw = context.service_workers[0] if context.service_workers else context.wait_for_event("serviceworker", timeout=15000)
                ext_id = sw.url.split("/")[2]

                page = context.new_page()
                page.set_viewport_size({"width": 1160, "height": 760})
                page_errors = []
                page.on("pageerror", lambda err: page_errors.append(str(err)))
                page.goto(f"{local_server}/home", wait_until="load")
                page.wait_for_timeout(550)

                # 1. Default Paper Ink mode: semantic warm paper bg + WCAG faint-text boost + TRUE-COLOR un-yellowed photos!
                paper_png = page.screenshot(path=str(SHOT_DIR / "x_v155_paper_ink.png"))
                im_paper = Image.open(io.BytesIO(paper_png)).convert("RGB")
                pts = [im_paper.getpixel((40, 320)), im_paper.getpixel((750, 20)), im_paper.getpixel((750, 180)), im_paper.getpixel((1050, 300))]
                for c_idx in range(3):
                    vals = [px[c_idx] for px in pts]
                    assert max(vals) - min(vals) <= 6, f"Uneven paper ink tint: {pts}"
                assert pts[0][0] - pts[0][2] >= 18, f"Paper Ink warmth too weak: {pts[0]}"

                paper_dom = page.evaluate("""() => {
                    const imgRect = document.getElementById('sample-img').getBoundingClientRect();
                    const shBox = document.getElementById('shadow-host').shadowRoot.getElementById('sh-box');
                    const frDoc = document.getElementById('same-origin-frame').contentDocument;
                    return {
                        paperInkAttr: document.documentElement.dataset.mellowPaperInk,
                        bodyBg: getComputedStyle(document.body).backgroundColor,
                        cardBg: getComputedStyle(document.getElementById('link-card')).backgroundColor,
                        authorFg: getComputedStyle(document.getElementById('author-name')).color,
                        faintFg: getComputedStyle(document.getElementById('faint-gray')).color,
                        ctaBg: getComputedStyle(document.getElementById('cta-post')).backgroundColor,
                        ctaFg: getComputedStyle(document.getElementById('cta-post')).color,
                        shadowBg: getComputedStyle(shBox).backgroundColor,
                        iframeBg: getComputedStyle(frDoc.body).backgroundColor,
                        imgCenter: [Math.round(imgRect.left + imgRect.width / 2), Math.round(imgRect.top + imgRect.height / 2)],
                    };
                }""")
                assert paper_dom["paperInkAttr"] == "true"
                p_bg = _parse_rgb(paper_dom["bodyBg"])
                p_card = _parse_rgb(paper_dom["cardBg"])
                assert p_bg[0] > p_bg[2] + 15, f"Paper Ink body bg not warm paper: {paper_dom['bodyBg']}"
                assert p_card[0] < p_bg[0], f"Paper Ink card hierarchy lost: card={p_card} vs body={p_bg}"
                # Faint gray text (168,168,168) boosted to readable ink (<= 125)
                assert max(_parse_rgb(paper_dom["faintFg"])) <= 125, f"Faint gray not boosted: {paper_dom['faintFg']}"
                # Dark CTA button & its white text preserved untouched!
                assert max(_parse_rgb(paper_dom["ctaBg"])) <= 30, f"Dark CTA button corrupted in Paper Ink: {paper_dom['ctaBg']}"
                assert min(_parse_rgb(paper_dom["ctaFg"])) >= 245, f"White CTA text corrupted in Paper Ink: {paper_dom['ctaFg']}"
                # Shadow DOM & Same-Origin iframe also warm paper
                assert _parse_rgb(paper_dom["shadowBg"])[0] > _parse_rgb(paper_dom["shadowBg"])[2] + 15
                assert _parse_rgb(paper_dom["iframeBg"])[0] > _parse_rgb(paper_dom["iframeBg"])[2] + 15
                # True-color photo check: teal swatch (#3488aa -> rgb(52,136,170)) NOT yellowed!
                img_px = im_paper.getpixel(tuple(paper_dom["imgCenter"]))
                assert img_px[2] > img_px[1] > img_px[0] and img_px[2] >= 158, f"Photo got yellowed in Paper Ink: {img_px}"

                # 2. Open popup (364x580) & check Light zero vertical/horizontal scroll + all 4 views zero horizontal overflow
                popup = context.new_page()
                popup_errors = []
                popup.on("pageerror", lambda err: popup_errors.append(str(err)))
                popup.on("console", lambda msg: popup_errors.append(msg.text) if msg.type == "error" else None)
                popup.set_viewport_size({"width": 364, "height": 580})
                popup.goto(f"chrome-extension://{ext_id}/popup/popup.html", wait_until="load")
                popup.wait_for_timeout(320)

                popup.screenshot(path=str(SHOT_DIR / "popup_v15_light.png"))
                light_v_overflow = popup.evaluate("() => document.getElementById('view-container').scrollHeight > document.getElementById('view-container').clientHeight + 2")
                assert not light_v_overflow, "Light view should have zero vertical scrollbar at 364x580"

                for nav in ("light", "sites", "rhythm", "more"):
                    popup.click(f"#nav-{nav}")
                    popup.wait_for_timeout(120)
                    overflow = popup.evaluate("() => document.documentElement.scrollWidth > document.documentElement.clientWidth")
                    assert not overflow, f"Horizontal overflow in {nav} view"

                # Capture Rhythm (45-min fade removed) & More (Paper Ink + Highlight Guard + Free Support card)
                popup.click("#nav-rhythm")
                popup.wait_for_timeout(120)
                assert popup.locator("#rhythm-gradual-row").count() == 0, "45-min twilight fade row should be removed"
                popup.screenshot(path=str(SHOT_DIR / "popup_v155_rhythm.png"))

                popup.click("#nav-more")
                popup.wait_for_timeout(140)
                assert popup.locator("#paper-ink-toggle").is_checked()
                assert popup.locator("#free-support-card").is_visible()
                assert popup.locator("#plus-modal").count() == 0
                popup.screenshot(path=str(SHOT_DIR / "popup_v155_more_top.png"))
                popup.locator("#free-support-card").scroll_into_view_if_needed()
                popup.screenshot(path=str(SHOT_DIR / "popup_v155_more_support.png"))

                popup.click("#open-coffee-btn")
                popup.wait_for_timeout(100)
                assert popup.locator("#coffee-modal").is_visible()
                popup.keyboard.press("Escape")
                popup.wait_for_timeout(80)
                assert not popup.locator("#coffee-modal").is_visible()

                # 3. Switch to Midnight -> verify X parity + Modern CSS + Shadow DOM + Same-origin iframe + Hover Reveal
                popup.click("#nav-light")
                popup.wait_for_timeout(100)
                popup.click("#scene-midnight")
                popup.wait_for_timeout(160)
                popup.screenshot(path=str(SHOT_DIR / "popup_v15_midnight.png"))

                page.bring_to_front()
                page.wait_for_timeout(480)
                dark_png = page.screenshot(path=str(SHOT_DIR / "x_v155_midnight_charcoal.png"))
                im_dark = Image.open(io.BytesIO(dark_png)).convert("RGB")

                dark = page.evaluate("""() => {
                    const shBox = document.getElementById('shadow-host').shadowRoot.getElementById('sh-box');
                    const frDoc = document.getElementById('same-origin-frame').contentDocument;
                    return {
                        bodyBg: getComputedStyle(document.body).backgroundColor,
                        cardBg: getComputedStyle(document.getElementById('link-card')).backgroundColor,
                        sidebarBorderR: getComputedStyle(document.getElementById('sidebar')).borderRightColor,
                        dynCardBg: getComputedStyle(document.getElementById('dyn-rnw-card')).backgroundColor,
                        dynCardBorder: getComputedStyle(document.getElementById('dyn-rnw-card')).borderTopColor,
                        activeTabBorderB: getComputedStyle(document.getElementById('tab-active')).borderBottomColor,
                        showPostsColor: getComputedStyle(document.getElementById('show-posts')).color,
                        authorColor: getComputedStyle(document.getElementById('author-name')).color,
                        handleColor: getComputedStyle(document.getElementById('handle-1')).color,
                        homeSvgColor: getComputedStyle(document.getElementById('home-svg')).color,
                        attrPathFill: getComputedStyle(document.getElementById('attr-path')).fill,
                        blueBadgeFill: getComputedStyle(document.getElementById('blue-circle')).fill,
                        ctaBg: getComputedStyle(document.getElementById('cta-post')).backgroundColor,
                        oklchBg: getComputedStyle(document.getElementById('modern-oklch')).backgroundColor,
                        oklchFg: getComputedStyle(document.getElementById('modern-oklch')).color,
                        mixBg: getComputedStyle(document.getElementById('modern-mix')).backgroundColor,
                        bgComboColor: getComputedStyle(document.getElementById('bg-url-combo')).backgroundColor,
                        bgComboImg: getComputedStyle(document.getElementById('bg-url-combo')).backgroundImage,
                        shadowBg: getComputedStyle(shBox).backgroundColor,
                        shadowFg: getComputedStyle(shBox).color,
                        shadowAdopted: document.getElementById('shadow-host').shadowRoot.adoptedStyleSheets.length,
                        iframeBg: getComputedStyle(frDoc.body).backgroundColor,
                        iframeFg: getComputedStyle(frDoc.body).color,
                        iframeAdopted: frDoc.adoptedStyleSheets.length,
                        imgFilterIdle: getComputedStyle(document.getElementById('sample-img')).filter,
                        adoptedCount: document.adoptedStyleSheets.length,
                    };
                }""")

                assert dark["adoptedCount"] >= 2
                bg_r, bg_g, bg_b = _parse_rgb(dark["bodyBg"])
                card_r, _, _ = _parse_rgb(dark["cardBg"])
                assert max(bg_r, bg_g, bg_b) < 35, f"Body not dark: {dark['bodyBg']}"
                assert card_r > bg_r and card_r < 55, f"Card hierarchy broken: {dark['cardBg']}"
                assert max(_parse_rgb(dark["sidebarBorderR"])) < 75
                assert max(_parse_rgb(dark["dynCardBg"])) < 55
                assert max(_parse_rgb(dark["dynCardBorder"])) < 75
                for k in ("activeTabBorderB", "showPostsColor", "blueBadgeFill"):
                    r, g, b = _parse_rgb(dark[k])
                    assert b > r + 40, f"Brand blue lost on {k}: {dark[k]}"
                assert min(_parse_rgb(dark["authorColor"])) > 200
                assert min(_parse_rgb(dark["homeSvgColor"])) > 200
                assert min(_parse_rgb(dark["attrPathFill"])) > 200

                # Modern CSS (oklch + color-mix + background color with url preserved)
                assert max(_parse_rgb(dark["oklchBg"])) < 50, f"oklch bg not darkened: {dark['oklchBg']}"
                assert min(_parse_rgb(dark["oklchFg"])) > 190, f"oklch fg too dark: {dark['oklchFg']}"
                assert max(_parse_rgb(dark["mixBg"])) < 60, f"color-mix bg not darkened: {dark['mixBg']}"
                assert max(_parse_rgb(dark["bgComboColor"])) < 45, f"background combo color not darkened: {dark['bgComboColor']}"
                assert "url(" in dark["bgComboImg"], f"background url(...) was stripped: {dark['bgComboImg']}"

                # Open Shadow DOM darkened cleanly
                assert dark["shadowAdopted"] >= 2
                assert max(_parse_rgb(dark["shadowBg"])) < 45, f"Shadow DOM bg not darkened: {dark['shadowBg']}"
                assert min(_parse_rgb(dark["shadowFg"])) > 190, f"Shadow DOM fg too dark: {dark['shadowFg']}"

                # Same-origin iframe darkened cleanly
                assert dark["iframeAdopted"] >= 2
                assert max(_parse_rgb(dark["iframeBg"])) < 45, f"Same-origin iframe bg not darkened: {dark['iframeBg']}"
                assert min(_parse_rgb(dark["iframeFg"])) > 190, f"Same-origin iframe fg too dark: {dark['iframeFg']}"

                # Highlight Guard (nonlinear SVG feComponentTransfer) + 250ms Hover Reveal
                assert "mellow-highlight-guard" in dark["imgFilterIdle"], f"Highlight Guard filter missing: {dark['imgFilterIdle']}"
                media_pts = page.evaluate("""() => {
                    const ws = document.getElementById('white-shot').getBoundingClientRect();
                    const dp = document.getElementById('dark-photo').getBoundingClientRect();
                    return {
                        whiteCenter: [Math.round(ws.left + ws.width / 2), Math.round(ws.top + ws.height / 2)],
                        darkCenter: [Math.round(dp.left + dp.width / 2), Math.round(dp.top + dp.height / 2)],
                    };
                }""")
                ws_px = im_dark.getpixel(tuple(media_pts["whiteCenter"]))
                dp_px = im_dark.getpixel(tuple(media_pts["darkCenter"]))
                # Pure white screenshot (#FFFFFF) is capped cleanly around ~82% (~209), taming glare
                assert 195 <= ws_px[0] <= 222 and abs(ws_px[0] - ws_px[2]) <= 4, f"White screenshot not tamed by Highlight Guard: {ws_px}"
                # Dark-midtone photo (#506070 = 80,96,112) below 0.45 knee stays ~1:1 vivid!
                assert abs(dp_px[0] - 80) <= 6 and abs(dp_px[1] - 96) <= 6 and abs(dp_px[2] - 112) <= 6, f"Dark photo crushed by Highlight Guard: {dp_px}"

                # 250ms hover delay: hover -> wait 420ms -> smoothly reveals 100% original brightness
                page.hover("#white-shot")
                page.wait_for_timeout(450)
                img_hover_filter = page.evaluate("() => getComputedStyle(document.getElementById('white-shot')).filter")
                assert img_hover_filter == "none", f"Hover reveal failed after 250ms delay: {img_hover_filter}"

                # 4. Shortcut feedback toast via SW message
                toast_ok = popup.evaluate("""async () => {
                    const tabs = await chrome.tabs.query({ url: 'http://127.0.0.1/*' });
                    if (!tabs.length) return false;
                    await chrome.tabs.sendMessage(tabs[0].id, {
                        type: 'MELLOW_TOAST',
                        toast: { kind: 'toggle-midnight', enabled: true, scene: 'midnight', darkMode: true, darkTheme: 'charcoal', language: 'zh-CN' }
                    });
                    return true;
                }""")
                assert toast_ok
                page.wait_for_timeout(150)
                toast_text = page.evaluate("() => document.getElementById('mellow-shortcut-toast')?.textContent || ''")
                assert "Mellow · 静夜" in toast_text, f"Unexpected shortcut toast: {toast_text}"

                # 5. Follow System Theme live switch (light -> dark -> light)
                popup.bring_to_front()
                popup.click("#nav-rhythm")
                popup.wait_for_timeout(100)
                popup.click("#rhythm-mode-system")
                popup.select_option("#rhythm-day-scene", "paper")
                popup.select_option("#rhythm-night-scene", "midnight")
                popup.click("label[for='rhythm-toggle']")
                popup.wait_for_timeout(200)

                page.bring_to_front()
                page.emulate_media(color_scheme="light")
                page.wait_for_timeout(260)
                assert page.evaluate("() => document.documentElement.dataset.mellowScene") == "paper"

                page.emulate_media(color_scheme="dark")
                page.wait_for_timeout(260)
                assert page.evaluate("() => document.documentElement.dataset.mellowScene") == "midnight"
                assert page.evaluate("() => document.documentElement.dataset.mellowDark") == "true"

                # Turn off rhythm & restore Original -> 0 residue in Document, Shadow DOM, and Iframe!
                popup.bring_to_front()
                popup.click("label[for='rhythm-toggle']")
                popup.click("#nav-light")
                popup.wait_for_timeout(100)
                popup.click("#ambient-reset-btn")
                page.bring_to_front()
                page.wait_for_timeout(350)
                restored = page.evaluate("""() => ({
                    scene: document.documentElement.dataset.mellowScene,
                    dark: document.documentElement.dataset.mellowDark,
                    paperInk: document.documentElement.dataset.mellowPaperInk || null,
                    bg: getComputedStyle(document.body).backgroundColor,
                    adoptedCount: document.adoptedStyleSheets.length,
                    shadowAdopted: document.getElementById('shadow-host').shadowRoot.adoptedStyleSheets.length,
                    iframeAdopted: document.getElementById('same-origin-frame').contentDocument.adoptedStyleSheets.length,
                    leftoverInl: document.querySelectorAll('[data-mellow-inl]').length,
                })""")
                assert restored["scene"] == "original"
                assert restored["dark"] == "false"
                assert restored["paperInk"] is None
                assert restored["bg"] == "rgb(255, 255, 255)"
                assert restored["adoptedCount"] == 0
                assert restored["shadowAdopted"] == 0
                assert restored["iframeAdopted"] == 0
                assert restored["leftoverInl"] == 0

                # 6. Native dark detection: skipped in Paper Ink (stays dark!) & skipped in Midnight, + Force override + Filter escape hatch
                dark_page = context.new_page()
                dark_page.goto(f"{local_server}/native-dark", wait_until="load")
                dark_page.wait_for_timeout(300)

                # In Paper mode, native dark site must NOT have Paper Ink applied
                popup.bring_to_front()
                popup.click("#scene-paper")
                dark_page.bring_to_front()
                dark_page.wait_for_timeout(320)
                assert dark_page.evaluate("() => document.documentElement.dataset.mellowPaperInk || null") is None
                assert dark_page.evaluate("() => document.adoptedStyleSheets.length") == 0
                assert max(_parse_rgb(dark_page.evaluate("() => getComputedStyle(document.body).backgroundColor"))) < 35

                popup.bring_to_front()
                popup.click("#scene-midnight")
                popup.click("#quick-theme-oled")
                dark_page.bring_to_front()
                dark_page.wait_for_timeout(350)

                # Native dark page is automatically respected by default
                assert dark_page.evaluate("() => document.documentElement.dataset.mellowNativeDark") == "true"
                assert dark_page.evaluate("() => document.adoptedStyleSheets.length") == 0

                # Force Mellow dark palette via per-site rule (forceDarkOnNative: true)
                popup.evaluate("""async () => {
                    const res = await chrome.storage.local.get('mellow_state_v1');
                    const st = res.mellow_state_v1;
                    st.siteRules['127.0.0.1'] = {
                        domain: '127.0.0.1',
                        mode: 'custom',
                        updatedAt: Date.now(),
                        profile: { ...st.profile, darkMode: true, darkTheme: 'oled', forceDarkOnNative: true }
                    };
                    await chrome.storage.local.set({ mellow_state_v1: st });
                }""")
                dark_page.wait_for_timeout(350)
                assert dark_page.evaluate("() => document.documentElement.dataset.mellowNativeDark") is None
                assert dark_page.evaluate("() => document.adoptedStyleSheets.length") >= 2
                oled_bg = _parse_rgb(dark_page.evaluate("() => getComputedStyle(document.body).backgroundColor"))
                assert max(oled_bg) <= 16, f"Forced OLED palette didn't apply on native dark page: {oled_bg}"

                # Per-site Filter fallback escape hatch
                popup.evaluate("""async () => {
                    const res = await chrome.storage.local.get('mellow_state_v1');
                    const st = res.mellow_state_v1;
                    st.siteRules['127.0.0.1'].profile.darkEngine = 'filter';
                    await chrome.storage.local.set({ mellow_state_v1: st });
                }""")
                dark_page.wait_for_timeout(280)
                assert dark_page.evaluate("() => document.documentElement.dataset.mellowDarkEngine") == "filter"
                assert dark_page.evaluate("() => document.adoptedStyleSheets.length") == 0

                assert page_errors == [], f"Page errors: {page_errors}"
                assert popup_errors == [], f"Popup errors: {popup_errors}"
            finally:
                context.close()


@pytest.fixture
def browser_session(tmp_path):
    with sync_playwright() as pw:
        context = pw.chromium.launch_persistent_context(
            str(tmp_path / "profile"), headless=False,
            args=[f"--disable-extensions-except={UNPACKED}", f"--load-extension={UNPACKED}",
                  "--window-position=-2400,-2400", "--no-first-run"],
        )
        try:
            sw = context.service_workers[0] if context.service_workers else context.wait_for_event(
                "serviceworker", timeout=15000)
            page = context.new_page()
            page.set_default_timeout(6000)
            yield page, sw
        finally:
            context.close()


def open_options(page, sw):
    page.goto(sw.url.split("/background/")[0] + "/options/options.html")
    page.wait_for_function("document.querySelector('#opt-smooth').checked")


def test_options_preserve_external_changes(browser_session):
    page, sw = browser_session
    open_options(page, sw)
    sw.evaluate("""async () => {
        const saved = await chrome.storage.local.get("mellow_state_v1");
        saved.mellow_state_v1.enabled = false;
        await chrome.storage.local.set(saved);
    }""")
    page.locator("#opt-smooth").click()
    page.wait_for_function("async () => !(await chrome.storage.local.get('mellow_state_v1')).mellow_state_v1.options.smoothTransitions")
    assert sw.evaluate("async () => (await chrome.storage.local.get('mellow_state_v1')).mellow_state_v1.enabled") is False


def test_legacy_backup_stays_local(browser_session):
    page, sw = browser_session
    open_options(page, sw)
    assert page.locator("#opt-sync").count() == 0
    page.locator("#opt-file-input").set_input_files({
        "name": "old.json", "mimeType": "application/json",
        "buffer": json.dumps({"enabled": False, "options": {"syncEnabled": True}}).encode(),
    })
    page.wait_for_function("async () => !(await chrome.storage.local.get('mellow_state_v1')).mellow_state_v1.enabled")
    page.wait_for_timeout(1600)  # Old releases scheduled a sync write after 1400 ms.
    assert sw.evaluate("async () => chrome.storage.sync.get(null)") == {}
    with page.expect_download() as download:
        page.locator("#opt-export").click()
    backup = json.loads(download.value.path().read_text(encoding="utf-8"))
    assert backup["enabled"] is False and "syncEnabled" not in backup["options"]


def test_stylesheet_replacement_and_removal(browser_session, local_server):
    page, _ = browser_session
    page.goto(local_server + "/home")
    page.locator('html[data-mellow-paper-ink="true"]').wait_for(state="attached")
    page.evaluate("""() => {
        const style = document.createElement("style");
        style.id = "test-source";
        style.textContent = "#trialA {background-color:white!important}";
        document.head.append(style);
        window.hasRule = selector => document.adoptedStyleSheets.some(sheet =>
            Array.from(sheet.cssRules).some(rule => rule.selectorText === selector));
    }""")
    # Keep the fixture's strict CSP. Poll from Python without evaluating strings in page JS.
    def expect_rules(expected):
        for _ in range(80):
            if page.evaluate("() => [hasRule('#trialA'), hasRule('#trialB')]") == expected:
                return
            page.wait_for_timeout(50)
        pytest.fail(f"Expected transformed A/B rules {expected}")

    expect_rules([True, False])
    page.evaluate("""document.getElementById('test-source').firstChild.data =
        '#trialB {background-color:white!important}'""")
    expect_rules([False, True])
    page.evaluate("document.getElementById('test-source').remove()")
    expect_rules([False, False])
