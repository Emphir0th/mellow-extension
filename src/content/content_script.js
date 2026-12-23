/* Mellow v1.5 — Content Script Coordinator
 * Depends on:
 *   1. content/mellow_core.js (window.__MELLOW_CORE__)
 *   2. content/overlays.js (window.__mellowOverlays)
 *   3. content/dynamic_dark_engine.js (window.__mellowDynamicEngine)
 */
(function () {
  "use strict";

  const CORE = globalThis.__MELLOW_CORE__;
  const OVERLAYS = globalThis.__mellowOverlays;
  const dynEngine = window.__mellowDynamicEngine;
  if (!CORE || !OVERLAYS) return;

  const {
    STORAGE_KEY,
    MSG_TYPES,
    clamp,
    computePaperStrength,
    normalizeDomain,
    resolveEffectiveConfig,
  } = CORE;

  const SESSION_CACHE_KEY = "__mellow_prepaint_v1";
  const PAGE_URL = window.location.href || "";
  const PAGE_DOMAIN = normalizeDomain(PAGE_URL);

  let latestRawState = undefined;
  let currentConfig = null;
  let lastAppliedSig = "";
  let lastNativeDarkDetected = false;
  let currentPaperInkActive = false;
  let mutationObserver = null;
  let rafScheduled = false;
  let nativeCheckPending = false;
  const pendingNodes = new Set();

  const colorSchemeQuery =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-color-scheme: dark)")
      : null;
  let systemDark = Boolean(colorSchemeQuery?.matches);

  function parseCssColor(str) {
    if (!str || typeof str !== "string") return null;
    const cm = str.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+%?))?\s*\)/i);
    if (cm) {
      let a = 1;
      if (cm[4] !== undefined) a = cm[4].endsWith("%") ? parseFloat(cm[4]) / 100 : parseFloat(cm[4]);
      return { r: clamp(parseFloat(cm[1]), 0, 255), g: clamp(parseFloat(cm[2]), 0, 255), b: clamp(parseFloat(cm[3]), 0, 255), a: clamp(a, 0, 1) };
    }
    const sm = str.match(/rgba?\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)/i);
    if (sm) {
      let a = 1;
      if (sm[4] !== undefined) a = sm[4].endsWith("%") ? parseFloat(sm[4]) / 100 : parseFloat(sm[4]);
      return { r: clamp(parseFloat(sm[1]), 0, 255), g: clamp(parseFloat(sm[2]), 0, 255), b: clamp(parseFloat(sm[3]), 0, 255), a: clamp(a, 0, 1) };
    }
    return null;
  }

  function relLuminance(r, g, b) {
    const lin = [r / 255, g / 255, b / 255].map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  }

  function detectNativeDark() {
    const root = document.documentElement;
    if (!root) return false;
    const hadPre = root.hasAttribute("data-mellow-prepaint");
    const prevDark = root.getAttribute("data-mellow-dark");
    const prevPaperInk = root.getAttribute("data-mellow-paper-ink");
    const hadSmooth = root.hasAttribute("data-mellow-smooth");
    const wasEngineActive = Boolean(dynEngine && dynEngine.active);

    if (wasEngineActive) dynEngine.detachSheets();
    if (hadSmooth) root.removeAttribute("data-mellow-smooth");
    if (hadPre) root.removeAttribute("data-mellow-prepaint");
    if (prevDark !== null) root.removeAttribute("data-mellow-dark");
    if (prevPaperInk !== null) root.removeAttribute("data-mellow-paper-ink");

    let nativeDark = false;
    try {
      const rootCS = window.getComputedStyle(root);
      const bodyCS = document.body ? window.getComputedStyle(document.body) : null;
      let bg = null;
      if (bodyCS) {
        const b = parseCssColor(bodyCS.backgroundColor);
        if (b && b.a > 0.15) bg = b;
      }
      if (!bg && rootCS) {
        const r = parseCssColor(rootCS.backgroundColor);
        if (r && r.a > 0.15) bg = r;
      }
      const fg = parseCssColor((bodyCS || rootCS)?.color);
      if (bg && fg) {
        if (relLuminance(bg.r, bg.g, bg.b) < 0.22 && relLuminance(fg.r, fg.g, fg.b) > 0.55) {
          nativeDark = true;
        }
      }
    } catch (_) {
      nativeDark = false;
    } finally {
      if (hadPre) root.setAttribute("data-mellow-prepaint", "true");
      if (prevDark !== null) root.setAttribute("data-mellow-dark", prevDark);
      if (prevPaperInk !== null) root.setAttribute("data-mellow-paper-ink", prevPaperInk);
      if (hadSmooth) root.setAttribute("data-mellow-smooth", "true");
      if (wasEngineActive) dynEngine.attachSheets();
    }
    return nativeDark;
  }

  function saveSessionCache(cfg) {
    try {
      window.sessionStorage.setItem(
        SESSION_CACHE_KEY,
        JSON.stringify({
          active: Boolean(cfg.active),
          darkMode: Boolean(cfg.darkMode),
          darkTheme: cfg.darkTheme || "charcoal",
          darkEngine: cfg.darkEngine || "smart",
          forceDarkOnNative: Boolean(cfg.forceDarkOnNative),
          brightness: cfg.brightness,
          warmth: cfg.warmth,
          contrast: cfg.contrast,
          grayscale: cfg.grayscale,
          paperTone: cfg.paperTone,
          paperGrain: Boolean(cfg.paperGrain),
          paperInk: cfg.tools?.paperInk !== false,
          antiFlashShield: cfg.antiFlashShield !== false,
        })
      );
    } catch (_) {}
  }

  function resolvePaperInkPlan(cfg, nativeDark) {
    if (!cfg || !cfg.active || cfg.darkMode) return null;
    if (cfg.tools?.paperInk === false || cfg.darkEngine === "filter" || nativeDark) return null;
    const strength = computePaperStrength(cfg.warmth, cfg.paperTone);
    if (strength < 0.08 || !dynEngine?.getPaperTokens) return null;
    return dynEngine.getPaperTokens(strength);
  }

  function syncDataset(cfg, paperPlan) {
    const root = document.documentElement;
    if (!root) return;
    const ds = root.dataset;
    ds.mellowActive = cfg.active ? "true" : "false";
    ds.mellowScene = cfg.active ? String(cfg.scene) : "original";
    ds.mellowDark = cfg.active && cfg.darkMode ? "true" : "false";
    ds.mellowDarkTheme = cfg.darkTheme || "charcoal";
    ds.mellowDarkEngine = cfg.darkEngine || "smart";
    ds.mellowBrightness = String(cfg.active ? cfg.brightness : 100);
    ds.mellowWarmth = String(cfg.active ? cfg.warmth : 0);
    ds.mellowRuleMode = String(cfg.ruleMode || "global");

    if (paperPlan) {
      ds.mellowPaperInk = "true";
      root.style.setProperty("--mellow-paper-bg1", paperPlan.tokens.bg1);
      root.style.setProperty("--mellow-paper-fg1", paperPlan.tokens.fg1);
    } else {
      delete ds.mellowPaperInk;
      root.style.removeProperty("--mellow-paper-bg1");
      root.style.removeProperty("--mellow-paper-fg1");
    }

    if (cfg.active && !cfg.darkMode && (cfg.warmth > 8 || cfg.paperTone > 0.2 || cfg.brightness < 98)) {
      ds.mellowWarmScroll = "true";
    } else {
      delete ds.mellowWarmScroll;
    }

    if (cfg.active && cfg.smoothTransitions) ds.mellowSmooth = "true";
    else delete ds.mellowSmooth;

    if (cfg.active && cfg.darkMode && cfg.tools?.highLegibility) ds.mellowLegibility = "true";
    else delete ds.mellowLegibility;

    if (cfg.active && cfg.darkMode && cfg.tools?.crispType) ds.mellowCrisp = "true";
    else delete ds.mellowCrisp;

    const dimPct = clamp(Number(cfg.tools?.mediaDimLevel) || 82, 70, 100);
    if (cfg.active && cfg.darkMode && cfg.tools?.softMedia && dimPct < 100) {
      ds.mellowSoftMedia = "true";
      ds.mellowHoverReveal = cfg.tools?.hoverRevealMedia !== false ? "true" : "false";
      root.style.setProperty("--mellow-media-dim", (dimPct / 100).toFixed(2));
    } else {
      delete ds.mellowSoftMedia;
      delete ds.mellowHoverReveal;
      root.style.removeProperty("--mellow-media-dim");
    }
  }

  function evaluateSurfaceEngine(cfg) {
    const root = document.documentElement;
    if (!root) return;
    if (!cfg || !cfg.active) {
      lastNativeDarkDetected = false;
      currentPaperInkActive = false;
      delete root.dataset.mellowNativeDark;
      syncDataset(cfg || { active: false }, null);
      OVERLAYS.updateOverlays(cfg, { paperInkActive: false });
      dynEngine?.disable();
      ensureObserver(false);
      return;
    }

    lastNativeDarkDetected = detectNativeDark();

    if (cfg.darkMode) {
      currentPaperInkActive = false;
      const shouldBypassNative = lastNativeDarkDetected && !cfg.forceDarkOnNative;
      syncDataset(cfg, null);
      OVERLAYS.updateOverlays(cfg, { paperInkActive: false });
      if (shouldBypassNative) {
        root.dataset.mellowNativeDark = "true";
        dynEngine?.disable();
      } else {
        delete root.dataset.mellowNativeDark;
        if (cfg.darkEngine === "filter") {
          dynEngine?.disable();
        } else {
          dynEngine?.enable(cfg.darkTheme || "charcoal");
        }
      }
      ensureObserver(cfg.darkEngine !== "filter");
      return;
    }

    // Light scene: True-Color Paper Ink semantic remapping (auto-skips native dark pages)
    const paperPlan = resolvePaperInkPlan(cfg, lastNativeDarkDetected);
    currentPaperInkActive = Boolean(paperPlan);
    if (lastNativeDarkDetected) {
      root.dataset.mellowNativeDark = "true";
    } else {
      delete root.dataset.mellowNativeDark;
    }
    syncDataset(cfg, paperPlan);
    OVERLAYS.updateOverlays(cfg, { paperInkActive: currentPaperInkActive });
    if (paperPlan) {
      dynEngine?.enable(paperPlan.spec);
    } else {
      dynEngine?.disable();
    }
    ensureObserver(true);
  }

  function schedulePass() {
    if (rafScheduled) return;
    rafScheduled = true;
    const run = () => {
      if (!rafScheduled) return;
      rafScheduled = false;
      if (!currentConfig) {
        pendingNodes.clear();
        nativeCheckPending = false;
        return;
      }

      const isSmartDark =
        currentConfig.active &&
        currentConfig.darkMode &&
        currentConfig.darkEngine !== "filter";
      const isSmartPaper =
        currentConfig.active &&
        !currentConfig.darkMode &&
        currentPaperInkActive;

      if (nativeCheckPending && currentConfig.active) {
        nativeCheckPending = false;
        const wasNative = lastNativeDarkDetected;
        const nextNative = detectNativeDark();
        if (nextNative !== wasNative) {
          evaluateSurfaceEngine(currentConfig);
          pendingNodes.clear();
          return;
        }
      } else {
        nativeCheckPending = false;
      }

      if (currentConfig.active) {
        OVERLAYS.updateOverlays(currentConfig, { paperInkActive: currentPaperInkActive });
      }

      const smartRunning =
        (isSmartDark && document.documentElement.dataset.mellowNativeDark !== "true") ||
        isSmartPaper;

      if (smartRunning) {
        const batch = Array.from(pendingNodes);
        pendingNodes.clear();
        dynEngine?.onDomUpdate(batch);
      } else {
        pendingNodes.clear();
      }
    };
    window.requestAnimationFrame(run);
    setTimeout(run, 40);
  }

  function ensureObserver(active) {
    if (!active) {
      if (mutationObserver) {
        mutationObserver.disconnect();
        mutationObserver = null;
      }
      pendingNodes.clear();
      nativeCheckPending = false;
      return;
    }
    if (mutationObserver || !document.documentElement) return;
    mutationObserver = new MutationObserver((mutations) => {
      let work = false;
      for (let i = 0; i < mutations.length; i += 1) {
        const m = mutations[i];
        if (dynEngine?.invalidateStyleMutation(m)) work = true;
        if (m.type === "attributes") {
          if (m.attributeName?.startsWith("data-mellow-")) continue;
          if (m.target?.nodeType === 1 && !m.target.hasAttribute("data-mellow-owned")) {
            if (m.target === document.documentElement || m.target === document.body) {
              nativeCheckPending = true;
            } else {
              pendingNodes.add(m.target);
            }
            work = true;
          }
        } else if (m.type === "childList") {
          for (const rem of m.removedNodes) {
            if (rem?.nodeType === 1 && rem.hasAttribute("data-mellow-owned")) work = true;
          }
          for (const add of m.addedNodes) {
            if (add?.nodeType === 1 && !add.hasAttribute("data-mellow-owned")) {
              if (add.tagName === "STYLE" || add.tagName === "LINK") {
                work = true;
              } else {
                pendingNodes.add(add);
                work = true;
              }
            }
          }
        }
      }
      if (work) schedulePass();
    });
    mutationObserver.observe(document.documentElement, {
      childList: true,
      characterData: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style", "fill", "stroke"],
    });
  }

  function applyConfig(cfg, force = false) {
    const sig = JSON.stringify(cfg);
    if (!force && sig === lastAppliedSig) return;
    lastAppliedSig = sig;
    currentConfig = cfg;

    const root = document.documentElement;
    if (!root) return;

    delete root.dataset.mellowPrepaint;
    saveSessionCache(cfg);
    evaluateSurfaceEngine(cfg);
  }

  function applyState(rawState, force = false) {
    latestRawState = rawState;
    applyConfig(resolveEffectiveConfig(rawState, PAGE_URL, new Date(), { systemDark }), force);
  }

  // Instant Prepaint & Cached Optical Layer (reduces white flash during page boot)
  try {
    const raw = window.sessionStorage.getItem(SESSION_CACHE_KEY);
    if (raw) {
      const c = JSON.parse(raw);
      if (c && c.active && document.documentElement) {
        const paperPreActive = Boolean(!c.darkMode && c.paperInk !== false && c.darkEngine !== "filter" && computePaperStrength(c.warmth, c.paperTone) >= 0.08);
        if (c.antiFlashShield !== false && c.darkMode) {
          document.documentElement.dataset.mellowPrepaint = "true";
          document.documentElement.dataset.mellowDark = "true";
          document.documentElement.dataset.mellowDarkTheme = c.darkTheme || "charcoal";
          document.documentElement.dataset.mellowDarkEngine = c.darkEngine || "smart";
        } else if (paperPreActive && dynEngine?.getPaperTokens) {
          const plan = dynEngine.getPaperTokens(computePaperStrength(c.warmth, c.paperTone));
          document.documentElement.dataset.mellowPaperInk = "true";
          document.documentElement.style.setProperty("--mellow-paper-bg1", plan.tokens.bg1);
          document.documentElement.style.setProperty("--mellow-paper-fg1", plan.tokens.fg1);
        }
        OVERLAYS.updateOverlays(
          {
            active: true,
            brightness: c.brightness ?? 100,
            warmth: c.warmth ?? 0,
            darkMode: Boolean(c.darkMode),
            contrast: c.contrast ?? 0,
            grayscale: c.grayscale ?? 0,
            paperTone: c.paperTone ?? 0,
            paperGrain: Boolean(c.paperGrain),
            tools: { readingSpotlight: false, paperGrain: false },
          },
          { paperInkActive: paperPreActive }
        );
      }
    }
  } catch (_) {}

  // Fetch canonical state immediately
  try {
    chrome.storage.local.get(STORAGE_KEY, (res) => {
      if (chrome.runtime?.lastError) return;
      applyState(res ? res[STORAGE_KEY] : undefined, true);
    });
  } catch (_) {}

  // Live OS light/dark listener for "Follow System" rhythm mode
  if (colorSchemeQuery) {
    const onSystemThemeChange = (e) => {
      systemDark = Boolean(e.matches);
      if (latestRawState !== undefined) {
        applyState(latestRawState, false);
      }
    };
    if (typeof colorSchemeQuery.addEventListener === "function") {
      colorSchemeQuery.addEventListener("change", onSystemThemeChange);
    } else if (typeof colorSchemeQuery.addListener === "function") {
      colorSchemeQuery.addListener(onSystemThemeChange);
    }
  }

  const onDomLifecycle = () => {
    if (!currentConfig) return;
    if (currentConfig.active) {
      evaluateSurfaceEngine(currentConfig);
      if (dynEngine?.active) {
        dynEngine.rescanSubRoots();
        if (document.body) {
          dynEngine.scanInlineSubtree(document.body);
          dynEngine.flushInlineSheet();
        }
      }
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      onDomLifecycle();
      setTimeout(() => dynEngine?.rescanSubRoots(), 500);
      setTimeout(() => dynEngine?.rescanSubRoots(), 1500);
    }, { once: true });
    window.addEventListener("load", onDomLifecycle, { once: true });
  } else {
    window.addEventListener("load", onDomLifecycle, { once: true });
    setTimeout(() => dynEngine?.rescanSubRoots(), 500);
  }

  // Real-time sync listeners
  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes && Object.prototype.hasOwnProperty.call(changes, STORAGE_KEY)) {
        applyState(changes[STORAGE_KEY].newValue, false);
      }
    });

    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (!msg || typeof msg !== "object") return false;
      if (msg.type === MSG_TYPES.MELLOW_PING) {
        sendResponse({ ok: true, domain: PAGE_DOMAIN });
        return false;
      }
      if (msg.type === MSG_TYPES.MELLOW_GET_PAGE_STATUS) {
        if (currentConfig?.active && currentConfig?.darkMode) {
          lastNativeDarkDetected = detectNativeDark();
        }
        const stats = dynEngine?.getStats ? dynEngine.getStats() : { shadowRoots: 0, iframes: 0 };
        sendResponse({
          ok: true,
          domain: PAGE_DOMAIN,
          nativeDarkDetected: lastNativeDarkDetected,
          forcedNativeDark: Boolean(currentConfig?.forceDarkOnNative),
          paperInkActive: currentPaperInkActive,
          active: Boolean(currentConfig?.active),
          darkMode: Boolean(currentConfig?.darkMode),
          darkEngine: currentConfig?.darkEngine || "smart",
          systemDark,
          shadowRootCount: stats.shadowRoots,
          iframeCount: stats.iframes,
        });
        return false;
      }
      if (msg.type === MSG_TYPES.MELLOW_TOAST) {
        OVERLAYS.showShortcutToast({
          ...(msg.toast || {}),
          language: msg.toast?.language || currentConfig?.language || "auto",
        });
        sendResponse({ ok: true });
        return false;
      }
      if (msg.type === MSG_TYPES.MELLOW_EYE_BREAK) {
        OVERLAYS.showEyeBreakToast(msg.language || currentConfig?.language || "auto");
        sendResponse({ ok: true });
        return false;
      }
      if (msg.type === MSG_TYPES.MELLOW_PREVIEW || msg.type === MSG_TYPES.MELLOW_APPLY) {
        if (msg.state) {
          applyState(msg.state, false);
          sendResponse({ ok: true });
          return false;
        }
        chrome.storage.local.get(STORAGE_KEY, (res) => {
          applyState(res ? res[STORAGE_KEY] : undefined, true);
          sendResponse({ ok: true });
        });
        return true;
      }
      return false;
    });
  } catch (_) {}
})();
