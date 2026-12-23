/* Mellow v1.5 — Optical Overlays, Paper Grain, Reading Spotlight & In-Page Toasts
 * Strict single-pass optical invariant:
 * NEVER stack mix-blend-mode:multiply on top of backdrop-filter.
 */
(function (global) {
  "use strict";

  const CORE = global.__MELLOW_CORE__;
  const clamp = CORE.clamp;
  const computeUnifiedOptical = CORE.computeUnifiedOptical;
  const computeHighlightGuardTable = CORE.computeHighlightGuardTable;

  const SVG_NS = "http://www.w3.org/2000/svg";
  const BASE_OVERLAY_STYLES = [
    ["position", "fixed"],
    ["inset", "0"],
    ["width", "100vw"],
    ["height", "100vh"],
    ["pointer-events", "none"],
    ["margin", "0"],
    ["padding", "0"],
    ["border", "0"],
    ["box-sizing", "border-box"],
  ];

  let activeCfg = null;
  let spotlightY = Math.round((window.innerHeight || 720) / 2);
  let spotlightBound = false;
  let spotlightRaf = false;
  let shortcutToastTimer = null;

  function setImportant(el, pairs) {
    for (let i = 0; i < pairs.length; i += 1) {
      el.style.setProperty(pairs[i][0], pairs[i][1], "important");
    }
  }

  function ensureOverlay(id, zIndex, extra) {
    const root = document.documentElement;
    if (!root) return null;
    let el = document.getElementById(id);
    if (!el) {
      el = document.createElement("div");
      el.id = id;
      el.setAttribute("data-mellow-owned", "true");
      el.setAttribute("aria-hidden", "true");
      setImportant(el, BASE_OVERLAY_STYLES);
      el.style.setProperty("z-index", String(zIndex), "important");
      if (extra) setImportant(el, extra);
      root.appendChild(el);
    } else if (el.parentElement !== root) {
      root.appendChild(el);
    }
    return el;
  }

  function ensureSvgDefs(matrixValues, highlightTable) {
    const root = document.documentElement;
    if (!root) return null;
    let svg = document.getElementById("mellow-svg-defs");
    if (!svg) {
      svg = document.createElementNS(SVG_NS, "svg");
      svg.id = "mellow-svg-defs";
      svg.setAttribute("data-mellow-owned", "true");
      svg.setAttribute("aria-hidden", "true");
      setImportant(svg, [
        ["position", "fixed"],
        ["width", "0"],
        ["height", "0"],
        ["pointer-events", "none"],
        ["overflow", "hidden"],
      ]);

      // 1. Unified single-pass optical color matrix
      const cmFilter = document.createElementNS(SVG_NS, "filter");
      cmFilter.id = "mellow-color-matrix";
      cmFilter.setAttribute("color-interpolation-filters", "sRGB");
      const cm = document.createElementNS(SVG_NS, "feColorMatrix");
      cm.id = "mellow-fe-matrix";
      cm.setAttribute("type", "matrix");
      cm.setAttribute("values", matrixValues || "1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0");
      cmFilter.appendChild(cm);
      svg.appendChild(cmFilter);

      // 2. Nonlinear Highlight Guard (preserves shadows/midtones, smoothly caps blinding whites)
      const hgFilter = document.createElementNS(SVG_NS, "filter");
      hgFilter.id = "mellow-highlight-guard";
      hgFilter.setAttribute("color-interpolation-filters", "sRGB");
      const transfer = document.createElementNS(SVG_NS, "feComponentTransfer");
      const initTable = highlightTable || computeHighlightGuardTable(82);
      [["feFuncR", "mellow-hg-r"], ["feFuncG", "mellow-hg-g"], ["feFuncB", "mellow-hg-b"]].forEach(([tag, id]) => {
        const fn = document.createElementNS(SVG_NS, tag);
        fn.id = id;
        fn.setAttribute("type", "table");
        fn.setAttribute("tableValues", initTable);
        transfer.appendChild(fn);
      });
      hgFilter.appendChild(transfer);
      svg.appendChild(hgFilter);

      root.appendChild(svg);
    } else if (svg.parentElement !== root) {
      root.appendChild(svg);
    }

    if (matrixValues) {
      const cm = document.getElementById("mellow-fe-matrix");
      if (cm) cm.setAttribute("values", matrixValues);
    }
    if (highlightTable) {
      ["mellow-hg-r", "mellow-hg-g", "mellow-hg-b"].forEach((id) => {
        const fn = document.getElementById(id);
        if (fn && fn.getAttribute("tableValues") !== highlightTable) {
          fn.setAttribute("tableValues", highlightTable);
        }
      });
    }
    return svg;
  }

  function syncPaperGrain(enabled) {
    const root = document.documentElement;
    if (!root) return;
    let grain = document.getElementById("mellow-grain-layer");
    if (!enabled) {
      if (grain) grain.style.setProperty("display", "none", "important");
      return;
    }
    if (!grain) {
      grain = document.createElementNS(SVG_NS, "svg");
      grain.id = "mellow-grain-layer";
      grain.setAttribute("data-mellow-owned", "true");
      grain.setAttribute("aria-hidden", "true");
      setImportant(grain, [
        ...BASE_OVERLAY_STYLES,
        ["z-index", "2147483645"],
        ["opacity", "0.036"],
        ["mix-blend-mode", "multiply"],
      ]);
      const filter = document.createElementNS(SVG_NS, "filter");
      filter.id = "mellow-paper-noise";
      const turb = document.createElementNS(SVG_NS, "feTurbulence");
      turb.setAttribute("type", "fractalNoise");
      turb.setAttribute("baseFrequency", "0.78");
      turb.setAttribute("numOctaves", "3");
      turb.setAttribute("stitchTiles", "stitch");
      const desat = document.createElementNS(SVG_NS, "feColorMatrix");
      desat.setAttribute("type", "saturate");
      desat.setAttribute("values", "0");
      filter.appendChild(turb);
      filter.appendChild(desat);

      const rect = document.createElementNS(SVG_NS, "rect");
      rect.setAttribute("width", "100%");
      rect.setAttribute("height", "100%");
      rect.setAttribute("filter", "url(#mellow-paper-noise)");
      grain.appendChild(filter);
      grain.appendChild(rect);
      root.appendChild(grain);
    } else if (grain.parentElement !== root) {
      root.appendChild(grain);
    }
    grain.style.setProperty("display", "block", "important");
  }

  function hideAllOverlays() {
    ["mellow-optical-overlay", "mellow-warm-overlay", "mellow-grain-layer", "mellow-spot-top", "mellow-spot-bottom"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.style.setProperty("display", "none", "important");
    });
  }

  function paintSpotlight() {
    spotlightRaf = false;
    const cfg = activeCfg;
    const topEl = document.getElementById("mellow-spot-top");
    const botEl = document.getElementById("mellow-spot-bottom");
    if (!cfg || !cfg.active || !cfg.tools?.readingSpotlight) {
      if (topEl) topEl.style.setProperty("display", "none", "important");
      if (botEl) botEl.style.setProperty("display", "none", "important");
      return;
    }
    const band = clamp(cfg.tools.spotlightHeight || 220, 120, 420);
    const alphaMax = clamp((cfg.tools.spotlightOpacity || 52) / 100, 0.25, 0.78);
    const alphaMid = Number((alphaMax * 0.76).toFixed(2));
    const half = Math.round(band / 2);
    const topHeight = Math.max(0, Math.round(spotlightY - half));
    const botTop = Math.min(window.innerHeight, Math.round(spotlightY + half));
    const botHeight = Math.max(0, window.innerHeight - botTop);

    const t = ensureOverlay("mellow-spot-top", 2147483644);
    const b = ensureOverlay("mellow-spot-bottom", 2147483644);
    if (t) {
      setImportant(t, [
        ["display", topHeight > 0 ? "block" : "none"],
        ["top", "0"],
        ["bottom", "auto"],
        ["height", `${topHeight}px`],
        ["background", `linear-gradient(to bottom, rgba(18, 15, 13, ${alphaMax}) 0%, rgba(18, 15, 13, ${alphaMid}) 78%, rgba(18, 15, 13, 0) 100%)`],
      ]);
    }
    if (b) {
      setImportant(b, [
        ["display", botHeight > 0 ? "block" : "none"],
        ["top", `${botTop}px`],
        ["bottom", "auto"],
        ["height", `${botHeight}px`],
        ["background", `linear-gradient(to top, rgba(18, 15, 13, ${alphaMax}) 0%, rgba(18, 15, 13, ${alphaMid}) 78%, rgba(18, 15, 13, 0) 100%)`],
      ]);
    }
  }

  function onPointerMove(e) {
    spotlightY = e.clientY;
    if (!spotlightRaf) {
      spotlightRaf = true;
      window.requestAnimationFrame(paintSpotlight);
    }
  }

  function syncSpotlight(enabled) {
    if (enabled && !spotlightBound) {
      spotlightBound = true;
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("resize", paintSpotlight, { passive: true });
    } else if (!enabled && spotlightBound) {
      spotlightBound = false;
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", paintSpotlight);
    }
    paintSpotlight();
  }

  function updateOverlays(cfg, opts = null) {
    activeCfg = cfg;
    if (!document.documentElement) return;
    if (!cfg || !cfg.active) {
      hideAllOverlays();
      syncSpotlight(false);
      return;
    }

    const paperInkActive = Boolean(opts?.paperInkActive);
    const opt = computeUnifiedOptical(cfg, { paperInkActive });
    const needsHighlightGuard = Boolean(cfg.darkMode && cfg.tools?.softMedia && (Number(cfg.tools.mediaDimLevel) || 82) < 100);
    const hgTable = needsHighlightGuard ? computeHighlightGuardTable(cfg.tools.mediaDimLevel ?? 82) : null;
    if (opt.mode === "matrix" || needsHighlightGuard) {
      ensureSvgDefs(opt.mode === "matrix" ? opt.matrixValues : null, hgTable);
    }

    const layer = ensureOverlay("mellow-optical-overlay", 2147483646);
    const legacyWarm = document.getElementById("mellow-warm-overlay");
    if (legacyWarm) legacyWarm.style.setProperty("display", "none", "important");

    if (layer) {
      if (opt.mode === "multiply") {
        setImportant(layer, [
          ["display", "block"],
          ["backdrop-filter", "none"],
          ["-webkit-backdrop-filter", "none"],
          ["mix-blend-mode", "multiply"],
          ["background-color", opt.multiplyRgb],
        ]);
      } else if (opt.mode === "matrix") {
        setImportant(layer, [
          ["display", "block"],
          ["mix-blend-mode", "normal"],
          ["background-color", "transparent"],
          ["backdrop-filter", "url(#mellow-color-matrix)"],
          ["-webkit-backdrop-filter", "url(#mellow-color-matrix)"],
        ]);
      } else {
        setImportant(layer, [
          ["display", "none"],
          ["mix-blend-mode", "normal"],
          ["background-color", "transparent"],
          ["backdrop-filter", "none"],
          ["-webkit-backdrop-filter", "none"],
        ]);
      }
    }

    const grainOn = Boolean(!cfg.darkMode && (cfg.paperGrain || cfg.tools?.paperGrain));
    syncPaperGrain(grainOn);
    syncSpotlight(Boolean(cfg.tools?.readingSpotlight));
  }

  function isZhLanguage(langPref) {
    return (
      langPref === "zh-CN" ||
      (langPref !== "en" && String(navigator.language || "").toLowerCase().startsWith("zh"))
    );
  }

  function showEyeBreakToast(langPref) {
    const root = document.documentElement;
    if (!root) return;
    const isZh = isZhLanguage(langPref);

    const existing = document.getElementById("mellow-eye-break-toast");
    if (existing) existing.remove();

    const toast = document.createElement("div");
    toast.id = "mellow-eye-break-toast";
    toast.setAttribute("data-mellow-owned", "true");
    toast.setAttribute("role", "status");
    setImportant(toast, [
      ["all", "initial"],
      ["position", "fixed"],
      ["right", "22px"],
      ["bottom", "22px"],
      ["z-index", "2147483647"],
      ["max-width", "310px"],
      ["padding", "14px 16px"],
      ["border-radius", "16px"],
      ["background", "#24201D"],
      ["border", "1px solid rgba(217, 119, 87, 0.48)"],
      ["box-shadow", "0 14px 36px rgba(0, 0, 0, 0.4)"],
      ["color", "#F3EBE2"],
      ["font-family", '"Segoe UI", -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif'],
      ["cursor", "pointer"],
      ["display", "flex"],
      ["flex-direction", "column"],
      ["gap", "5px"],
    ]);

    const title = document.createElement("div");
    title.textContent = isZh ? "Mellow · 20-20-20 护眼时刻" : "Mellow · 20-20-20 Eye Rest";
    setImportant(title, [
      ["font-size", "13px"],
      ["font-weight", "600"],
      ["color", "#E69578"],
    ]);

    const body = document.createElement("div");
    body.textContent = isZh
      ? "向远处眺望 20 秒，让双眼睫状肌放松一下。（点击关闭）"
      : "Look 20 ft away for 20 seconds to relax your eyes. (Click to dismiss)";
    setImportant(body, [
      ["font-size", "12px"],
      ["line-height", "1.45"],
      ["color", "#DDD2C6"],
    ]);

    toast.appendChild(title);
    toast.appendChild(body);
    toast.addEventListener("click", () => toast.remove(), { once: true });
    root.appendChild(toast);

    setTimeout(() => {
      if (toast.isConnected) toast.remove();
    }, 14000);
  }

  function formatShortcutMessage(payload) {
    const isZh = isZhLanguage(payload?.language);
    if (payload?.text) return String(payload.text);

    const sceneNames = isZh
      ? { original: "网页原样", paper: "暖纸", dusk: "暮色", midnight: "静夜", focus: "专注", custom: "自定义" }
      : { original: "Original", paper: "Paper", dusk: "Dusk", midnight: "Midnight", focus: "Focus", custom: "Custom" };
    const themeNames = isZh
      ? { charcoal: "暖炭", graphite: "舒目灰", oled: "纯黑", slate: "黛蓝" }
      : { charcoal: "Charcoal", graphite: "Graphite", oled: "OLED", slate: "Slate" };

    const kind = payload?.kind;
    if (kind === "toggle-mellow") {
      if (!payload.enabled) return isZh ? "Mellow · 已暂停" : "Mellow · Paused";
      const s = sceneNames[payload.scene] || payload.scene || (isZh ? "已开启" : "On");
      return `Mellow · ${s}`;
    }
    if (kind === "toggle-spotlight") {
      return isZh
        ? `Mellow · 阅读聚光带${payload.spotlight ? "已开启" : "已关闭"}`
        : `Mellow · Spotlight ${payload.spotlight ? "On" : "Off"}`;
    }
    const sLabel = sceneNames[payload?.scene] || payload?.scene || "Paper";
    if (payload?.darkMode) {
      const th = themeNames[payload.darkTheme] || themeNames.charcoal;
      return isZh ? `Mellow · ${sLabel}（${th}）` : `Mellow · ${sLabel} (${th})`;
    }
    return `Mellow · ${sLabel}`;
  }

  function showShortcutToast(payload) {
    const root = document.documentElement;
    if (!root) return;
    const text = formatShortcutMessage(payload);

    let toast = document.getElementById("mellow-shortcut-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "mellow-shortcut-toast";
      toast.setAttribute("data-mellow-owned", "true");
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      setImportant(toast, [
        ["all", "initial"],
        ["position", "fixed"],
        ["right", "20px"],
        ["bottom", "20px"],
        ["z-index", "2147483647"],
        ["pointer-events", "none"],
        ["padding", "8px 14px"],
        ["border-radius", "999px"],
        ["background", "rgba(32, 28, 25, 0.94)"],
        ["border", "1px solid rgba(217, 119, 87, 0.45)"],
        ["box-shadow", "0 10px 26px rgba(0, 0, 0, 0.36)"],
        ["color", "#F3EBE2"],
        ["font-family", '"Segoe UI", -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif'],
        ["font-size", "12.5px"],
        ["font-weight", "600"],
        ["letter-spacing", "0.01em"],
        ["display", "inline-flex"],
        ["align-items", "center"],
        ["gap", "8px"],
        ["opacity", "0"],
        ["transform", "translateY(6px)"],
        ["transition", "opacity 140ms ease, transform 140ms ease"],
      ]);
      const dot = document.createElement("span");
      dot.id = "mellow-shortcut-toast-dot";
      setImportant(dot, [
        ["width", "7px"],
        ["height", "7px"],
        ["border-radius", "50%"],
        ["background", "#D97757"],
        ["flex-shrink", "0"],
      ]);
      const label = document.createElement("span");
      label.id = "mellow-shortcut-toast-label";
      toast.appendChild(dot);
      toast.appendChild(label);
      root.appendChild(toast);
    } else if (toast.parentElement !== root) {
      root.appendChild(toast);
    }

    const labelEl = document.getElementById("mellow-shortcut-toast-label");
    if (labelEl) labelEl.textContent = text;
    toast.style.setProperty("display", "inline-flex", "important");

    window.requestAnimationFrame(() => {
      if (!toast.isConnected) return;
      toast.style.setProperty("opacity", "1", "important");
      toast.style.setProperty("transform", "translateY(0)", "important");
    });

    clearTimeout(shortcutToastTimer);
    shortcutToastTimer = setTimeout(() => {
      if (!toast.isConnected) return;
      toast.style.setProperty("opacity", "0", "important");
      toast.style.setProperty("transform", "translateY(6px)", "important");
      setTimeout(() => {
        if (toast.isConnected && toast.style.opacity === "0") {
          toast.remove();
        }
      }, 170);
    }, 1200);
  }

  global.__mellowOverlays = Object.freeze({
    updateOverlays,
    showEyeBreakToast,
    showShortcutToast,
  });
})(typeof globalThis !== "undefined" ? globalThis : window);
