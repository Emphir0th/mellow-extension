import { DEFAULT_STATE, MSG_TYPES, SCENE_PRESETS, STORAGE_KEY } from "../shared/constants.js";
import {
  matchSiteRule,
  normalizeDomain,
  sanitizeProfile,
  sanitizeState,
} from "../shared/engine_math.js";
import { t } from "../shared/i18n.js";
import { loadState, saveState } from "../shared/storage.js";
import {
  renderAll as renderAllViews,
  renderHeaderAndContext,
  renderLightView,
  renderMoreView,
} from "./renderers.js";

let state = sanitizeState(DEFAULT_STATE);
let lang = "en";
let activeTabId = null;
let activeTabUrl = "";
let activeHost = "";
let needsTabReload = false;
let pageStatus = null;
let debounceTimer = null;
let pendingSave = false;

const colorSchemeQuery =
  typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-color-scheme: dark)")
    : null;
let systemDark = Boolean(colorSchemeQuery?.matches);

const els = {
  headerStatus: document.getElementById("header-status"),
  siteQuickPauseBtn: document.getElementById("site-quick-pause-btn"),
  langQuickBtn: document.getElementById("lang-quick-btn"),
  masterSwitch: document.getElementById("master-switch"),

  contextBar: document.getElementById("context-bar"),
  contextText: document.getElementById("context-text"),
  contextActionBtn: document.getElementById("context-action-btn"),

  ambientCard: document.getElementById("ambient-card"),
  ambientGlow: document.getElementById("ambient-glow"),
  ambientTitle: document.getElementById("ambient-title"),
  ambientReadout: document.getElementById("ambient-readout"),
  ambientResetBtn: document.getElementById("ambient-reset-btn"),
  ambientPaletteBar: document.getElementById("ambient-palette-bar"),
  quickPaletteBtns: Array.from(document.querySelectorAll("[data-dark-theme]")),

  sceneCards: Array.from(document.querySelectorAll(".scene-card")),
  brightnessSlider: document.getElementById("brightness-slider"),
  brightnessFill: document.getElementById("brightness-fill"),
  brightnessVal: document.getElementById("brightness-val"),
  warmthSlider: document.getElementById("warmth-slider"),
  warmthFill: document.getElementById("warmth-fill"),
  warmthVal: document.getElementById("warmth-val"),

  // Recipes
  recipeOpenFormBtn: document.getElementById("recipe-open-form-btn"),
  recipeInlineForm: document.getElementById("recipe-inline-form"),
  recipeNameInput: document.getElementById("recipe-name-input"),
  recipeCancelBtn: document.getElementById("recipe-cancel-btn"),
  recipesRail: document.getElementById("recipes-rail"),

  // Sites
  siteCurrentHost: document.getElementById("site-current-host"),
  siteCurrentBadge: document.getElementById("site-current-badge"),
  siteModeBtns: Array.from(document.querySelectorAll("[data-site-mode]")),
  siteCustomNote: document.getElementById("site-custom-note"),
  siteOverrideControls: document.getElementById("site-override-controls"),
  siteEngineBtns: Array.from(document.querySelectorAll("[data-site-engine]")),
  siteForceNativeToggle: document.getElementById("site-force-native-toggle"),
  siteNativePill: document.getElementById("site-native-pill"),
  siteAddForm: document.getElementById("site-add-form"),
  siteDomainInput: document.getElementById("site-domain-input"),
  siteModeSelect: document.getElementById("site-mode-select"),
  siteFormError: document.getElementById("site-form-error"),
  siteRuleCount: document.getElementById("site-rule-count"),
  siteRuleList: document.getElementById("site-rule-list"),

  // Rhythm
  rhythmToggle: document.getElementById("rhythm-toggle"),
  rhythmModeBtns: Array.from(document.querySelectorAll("[data-rhythm-mode]")),
  rhythmSolarBox: document.getElementById("rhythm-solar-box"),
  rhythmSolarWindow: document.getElementById("rhythm-solar-window"),
  rhythmSystemBox: document.getElementById("rhythm-system-box"),
  rhythmSystemState: document.getElementById("rhythm-system-state"),
  rhythmCustomTimes: document.getElementById("rhythm-custom-times"),
  rhythmStart: document.getElementById("rhythm-start"),
  rhythmEnd: document.getElementById("rhythm-end"),
  rhythmNightScene: document.getElementById("rhythm-night-scene"),
  rhythmDayScene: document.getElementById("rhythm-day-scene"),
  rhythmStatusBar: document.getElementById("rhythm-status-bar"),

  // More
  contrastSlider: document.getElementById("contrast-slider"),
  contrastVal: document.getElementById("contrast-val"),
  grayscaleSlider: document.getElementById("grayscale-slider"),
  grayscaleVal: document.getElementById("grayscale-val"),
  darkSurfaceToggle: document.getElementById("dark-surface-toggle"),
  morePaletteBtns: Array.from(document.querySelectorAll("[data-dark-theme-more]")),
  darkEngineBtns: Array.from(document.querySelectorAll("[data-dark-engine]")),
  paperInkToggle: document.getElementById("paper-ink-toggle"),
  paperGrainToggle: document.getElementById("paper-grain-toggle"),

  spotlightToggle: document.getElementById("spotlight-toggle"),
  spotlightSubControls: document.getElementById("spotlight-sub-controls"),
  spotlightHeightSlider: document.getElementById("spotlight-height-slider"),
  spotlightHeightVal: document.getElementById("spotlight-height-val"),
  spotlightOpacitySlider: document.getElementById("spotlight-opacity-slider"),
  spotlightOpacityVal: document.getElementById("spotlight-opacity-val"),

  softMediaToggle: document.getElementById("soft-media-toggle"),
  mediaDimSubControls: document.getElementById("media-dim-sub-controls"),
  mediaDimSlider: document.getElementById("media-dim-slider"),
  mediaDimVal: document.getElementById("media-dim-val"),
  hoverRevealToggle: document.getElementById("hover-reveal-toggle"),

  legibilityToggle: document.getElementById("legibility-toggle"),

  eyeBreakToggle: document.getElementById("eye-break-toggle"),
  eyeBreakSubControls: document.getElementById("eye-break-sub-controls"),
  eyeBreakInterval: document.getElementById("eye-break-interval"),
  eyeBreakTestBtn: document.getElementById("eye-break-test-btn"),

  openShortcutsBtn: document.getElementById("open-shortcuts-btn"),
  langSelect: document.getElementById("lang-select"),
  smoothToggle: document.getElementById("smooth-toggle"),
  antiflashToggle: document.getElementById("antiflash-toggle"),
  openOptionsBtn: document.getElementById("open-options-btn"),

  // Support Modals & Dock
  openCoffeeBtn: document.getElementById("open-coffee-btn"),
  openRateBtn: document.getElementById("open-rate-btn"),
  coffeeModal: document.getElementById("coffee-modal"),
  coffeeLinksRow: document.getElementById("coffee-links-row"),
  coffeeKofiLink: document.getElementById("coffee-kofi-link"),
  coffeeAfdianLink: document.getElementById("coffee-afdian-link"),
  coffeePendingNote: document.getElementById("coffee-pending-note"),
  rateModal: document.getElementById("rate-modal"),
  rateStoreLink: document.getElementById("rate-store-link"),
  rateStorePending: document.getElementById("rate-store-pending"),
  dockItems: Array.from(document.querySelectorAll(".dock-item")),
  viewPanels: Array.from(document.querySelectorAll(".view-panel")),
};

function getActiveRule() {
  return activeHost ? matchSiteRule(state.siteRules, activeHost) : null;
}

function getEditableProfile() {
  const exact = activeHost ? state.siteRules[activeHost] : null;
  if (exact && exact.mode === "custom") {
    exact.profile = sanitizeProfile(exact.profile || state.profile);
    return { target: exact.profile, isSiteCustom: true };
  }
  return { target: state.profile, isSiteCustom: false };
}

function ensureSiteCustomProfile() {
  if (!activeHost) return null;
  const exact = state.siteRules[activeHost];
  if (exact && exact.mode === "custom") {
    exact.profile = sanitizeProfile(exact.profile || state.profile);
    exact.updatedAt = Date.now();
    return exact.profile;
  }
  const cloned = sanitizeProfile(state.profile);
  state.siteRules[activeHost] = {
    domain: activeHost,
    mode: "custom",
    profile: cloned,
    updatedAt: Date.now(),
  };
  return cloned;
}

function getRenderCtx() {
  return {
    state,
    lang,
    activeHost,
    activeTabUrl,
    needsTabReload,
    pageStatus,
    systemDark,
    getEditableProfile,
  };
}

function renderAll() {
  lang = renderAllViews(els, getRenderCtx());
}

function sendPreviewToActiveTab() {
  if (activeTabId === null || !chrome?.tabs?.sendMessage) return;
  const clean = sanitizeState(state);
  chrome.tabs.sendMessage(activeTabId, { type: MSG_TYPES.MELLOW_PREVIEW, state: clean }).catch(() => {});
}

async function refreshPageStatus() {
  if (activeTabId === null || !activeHost || !chrome?.tabs?.sendMessage) return;
  try {
    const res = await chrome.tabs.sendMessage(activeTabId, { type: MSG_TYPES.MELLOW_GET_PAGE_STATUS });
    if (res?.ok) {
      pageStatus = res;
      needsTabReload = false;
      renderAll();
    }
  } catch {
    needsTabReload = true;
  }
}

async function flushSave() {
  clearTimeout(debounceTimer);
  debounceTimer = null;
  pendingSave = false;
  state = await saveState(state);
}

function previewAndDebounceSave() {
  pendingSave = true;
  sendPreviewToActiveTab();
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    flushSave().catch(() => {});
  }, 110);
}

function commitImmediate() {
  renderAll();
  flushSave()
    .then(() => {
      if (activeTabId !== null && activeHost) {
        setTimeout(() => refreshPageStatus().catch(() => {}), 80);
      }
    })
    .catch(() => {});
}

function disengageRhythmIfGlobal(isSiteCustom) {
  if (!isSiteCustom && state.rhythm.enabled) {
    state.rhythm.enabled = false;
  }
}

function switchNav(navName) {
  els.dockItems.forEach((btn) => {
    const active = btn.dataset.nav === navName;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", String(active));
  });
  els.viewPanels.forEach((panel) => {
    const active = panel.dataset.viewPanel === navName;
    panel.classList.toggle("is-active", active);
    panel.hidden = !active;
  });
}

function setDarkTheme(theme) {
  const { target } = getEditableProfile();
  target.darkTheme = theme;
  commitImmediate();
}

function bindEvents() {
  els.dockItems.forEach((btn) => {
    btn.addEventListener("click", () => switchNav(btn.dataset.nav));
  });

  els.masterSwitch.addEventListener("change", () => {
    state.enabled = els.masterSwitch.checked;
    commitImmediate();
  });

  els.siteQuickPauseBtn.addEventListener("click", () => {
    if (!activeHost) return;
    const rule = getActiveRule();
    if (rule?.mode === "pause") {
      delete state.siteRules[rule.domain];
    } else {
      state.siteRules[activeHost] = { domain: activeHost, mode: "pause", updatedAt: Date.now() };
    }
    commitImmediate();
  });

  els.langQuickBtn.addEventListener("click", () => {
    state.options.language = lang === "zh-CN" ? "en" : "zh-CN";
    commitImmediate();
  });

  els.contextActionBtn.addEventListener("click", () => {
    const act = els.contextActionBtn.dataset.action;
    if (act === "reload" && activeTabId !== null && chrome?.tabs?.reload) {
      chrome.tabs.reload(activeTabId);
      needsTabReload = false;
      renderHeaderAndContext(els, getRenderCtx());
    } else if (act === "clear-site" && activeHost) {
      const rule = getActiveRule();
      if (rule) delete state.siteRules[rule.domain];
      delete state.siteRules[activeHost];
      commitImmediate();
    } else if (act === "force-native-dark" && activeHost) {
      const prof = ensureSiteCustomProfile();
      if (prof) {
        prof.darkMode = true;
        prof.forceDarkOnNative = true;
      }
      commitImmediate();
    } else if (act === "unforce-native-dark" && activeHost) {
      const { target } = getEditableProfile();
      target.forceDarkOnNative = false;
      commitImmediate();
    }
  });

  // Inline Dark Palette switcher (Light view + More view)
  els.quickPaletteBtns.forEach((btn) => {
    btn.addEventListener("click", () => setDarkTheme(btn.dataset.darkTheme));
  });
  els.morePaletteBtns.forEach((btn) => {
    btn.addEventListener("click", () => setDarkTheme(btn.dataset.darkThemeMore));
  });

  // Dark Engine switcher in More view
  els.darkEngineBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const { target } = getEditableProfile();
      target.darkEngine = btn.dataset.darkEngine === "filter" ? "filter" : "smart";
      commitImmediate();
    });
  });

  // Scene cards (preserve user's chosen darkTheme, darkEngine & forceDarkOnNative)
  els.sceneCards.forEach((card) => {
    card.addEventListener("click", () => {
      const picked = card.dataset.scene;
      if (!SCENE_PRESETS[picked]) return;
      state.enabled = true;
      const { target, isSiteCustom } = getEditableProfile();
      disengageRhythmIfGlobal(isSiteCustom);

      const keep = {
        darkTheme: target.darkTheme || "charcoal",
        darkEngine: target.darkEngine || "smart",
        forceDarkOnNative: Boolean(target.forceDarkOnNative),
        softMedia: target.softMedia ?? null,
        mediaDimLevel: target.mediaDimLevel ?? null,
      };
      const nextPreset = target.scene === picked ? SCENE_PRESETS.original : SCENE_PRESETS[picked];
      Object.assign(target, nextPreset, keep);
      commitImmediate();
    });
  });

  els.ambientResetBtn.addEventListener("click", () => {
    const { target, isSiteCustom } = getEditableProfile();
    disengageRhythmIfGlobal(isSiteCustom);
    const keep = {
      darkTheme: target.darkTheme || "charcoal",
      darkEngine: target.darkEngine || "smart",
      forceDarkOnNative: Boolean(target.forceDarkOnNative),
      softMedia: target.softMedia ?? null,
      mediaDimLevel: target.mediaDimLevel ?? null,
    };
    Object.assign(target, SCENE_PRESETS.original, keep);
    commitImmediate();
  });

  // Pill Sliders
  els.brightnessSlider.addEventListener("input", () => {
    state.enabled = true;
    const { target, isSiteCustom } = getEditableProfile();
    disengageRhythmIfGlobal(isSiteCustom);
    target.brightness = Number(els.brightnessSlider.value);
    target.scene = "custom";
    const ctx = getRenderCtx();
    renderHeaderAndContext(els, ctx);
    renderLightView(els, ctx);
    previewAndDebounceSave();
  });
  els.brightnessSlider.addEventListener("change", () => flushSave().catch(() => {}));

  els.warmthSlider.addEventListener("input", () => {
    state.enabled = true;
    const { target, isSiteCustom } = getEditableProfile();
    disengageRhythmIfGlobal(isSiteCustom);
    target.warmth = Number(els.warmthSlider.value);
    target.scene = "custom";
    const ctx = getRenderCtx();
    renderHeaderAndContext(els, ctx);
    renderLightView(els, ctx);
    previewAndDebounceSave();
  });
  els.warmthSlider.addEventListener("change", () => flushSave().catch(() => {}));

  // Custom Recipes
  els.recipeOpenFormBtn.addEventListener("click", () => {
    els.recipeInlineForm.hidden = !els.recipeInlineForm.hidden;
    if (!els.recipeInlineForm.hidden) {
      els.recipeNameInput.value = "";
      els.recipeNameInput.focus();
    }
  });

  els.recipeCancelBtn.addEventListener("click", () => {
    els.recipeInlineForm.hidden = true;
  });

  els.recipeInlineForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = els.recipeNameInput.value.trim().slice(0, 22);
    if (!name) return;
    const { target } = getEditableProfile();
    const rec = {
      id: `rec_${Date.now().toString(36)}`,
      name,
      profile: sanitizeProfile(target),
      createdAt: Date.now(),
    };
    state.recipes = [rec, ...(state.recipes || [])].slice(0, 8);
    els.recipeInlineForm.hidden = true;
    els.recipeNameInput.value = "";
    commitImmediate();
  });

  els.recipesRail.addEventListener("click", (e) => {
    const delBtn = e.target.closest("[data-delete-recipe]");
    if (delBtn) {
      const id = delBtn.dataset.deleteRecipe;
      state.recipes = (state.recipes || []).filter((r) => r.id !== id);
      commitImmediate();
      return;
    }
    const applyBtn = e.target.closest("[data-apply-recipe]");
    if (applyBtn) {
      const id = applyBtn.dataset.applyRecipe;
      const found = (state.recipes || []).find((r) => r.id === id);
      if (!found) return;
      state.enabled = true;
      const { target, isSiteCustom } = getEditableProfile();
      disengageRhythmIfGlobal(isSiteCustom);
      Object.assign(target, sanitizeProfile(found.profile));
      commitImmediate();
    }
  });

  // Sites view
  els.siteModeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!activeHost) return;
      const mode = btn.dataset.siteMode;
      if (mode === "global") {
        delete state.siteRules[activeHost];
      } else if (mode === "pause") {
        state.siteRules[activeHost] = { domain: activeHost, mode: "pause", updatedAt: Date.now() };
      } else if (mode === "custom") {
        const prev = state.siteRules[activeHost]?.profile || state.profile;
        state.siteRules[activeHost] = {
          domain: activeHost,
          mode: "custom",
          profile: sanitizeProfile(prev),
          updatedAt: Date.now(),
        };
      }
      commitImmediate();
    });
  });

  // 1-click Per-Site Dark Engine escape hatch
  els.siteEngineBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const prof = ensureSiteCustomProfile();
      if (!prof) return;
      prof.darkEngine = btn.dataset.siteEngine === "filter" ? "filter" : "smart";
      commitImmediate();
    });
  });

  // Per-Site Override Native Dark toggle
  els.siteForceNativeToggle.addEventListener("change", () => {
    const prof = ensureSiteCustomProfile();
    if (!prof) return;
    prof.forceDarkOnNative = els.siteForceNativeToggle.checked;
    commitImmediate();
  });

  els.siteAddForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const dom = normalizeDomain(els.siteDomainInput.value);
    if (!dom) {
      els.siteFormError.textContent = t(lang, "siteErrorInvalid");
      els.siteFormError.hidden = false;
      return;
    }
    els.siteFormError.hidden = true;
    const mode = els.siteModeSelect.value === "custom" ? "custom" : "pause";
    state.siteRules[dom] = {
      domain: dom,
      mode,
      updatedAt: Date.now(),
      ...(mode === "custom" ? { profile: sanitizeProfile(state.profile) } : {}),
    };
    els.siteDomainInput.value = "";
    commitImmediate();
  });

  els.siteDomainInput.addEventListener("input", () => {
    els.siteFormError.hidden = true;
  });

  els.siteRuleList.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-remove-domain]");
    if (!btn) return;
    delete state.siteRules[btn.dataset.removeDomain];
    commitImmediate();
  });

  // Rhythm view
  els.rhythmToggle.addEventListener("change", () => {
    state.rhythm.enabled = els.rhythmToggle.checked;
    commitImmediate();
  });

  els.rhythmModeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const m = btn.dataset.rhythmMode;
      state.rhythm.mode = m === "custom" || m === "system" ? m : "sunset";
      commitImmediate();
    });
  });

  els.rhythmStart.addEventListener("change", () => {
    state.rhythm.startTime = els.rhythmStart.value;
    commitImmediate();
  });

  els.rhythmEnd.addEventListener("change", () => {
    state.rhythm.endTime = els.rhythmEnd.value;
    commitImmediate();
  });

  els.rhythmNightScene.addEventListener("change", () => {
    state.rhythm.nightScene = els.rhythmNightScene.value;
    commitImmediate();
  });

  els.rhythmDayScene.addEventListener("change", () => {
    state.rhythm.dayScene = els.rhythmDayScene.value;
    commitImmediate();
  });

  // More view — Fine tune
  els.contrastSlider.addEventListener("input", () => {
    const { target, isSiteCustom } = getEditableProfile();
    disengageRhythmIfGlobal(isSiteCustom);
    target.contrast = Number(els.contrastSlider.value);
    target.scene = "custom";
    const ctx = getRenderCtx();
    renderMoreView(els, ctx);
    renderLightView(els, ctx);
    previewAndDebounceSave();
  });
  els.contrastSlider.addEventListener("change", () => flushSave().catch(() => {}));

  els.grayscaleSlider.addEventListener("input", () => {
    const { target, isSiteCustom } = getEditableProfile();
    disengageRhythmIfGlobal(isSiteCustom);
    target.grayscale = Number(els.grayscaleSlider.value);
    target.scene = "custom";
    const ctx = getRenderCtx();
    renderMoreView(els, ctx);
    renderLightView(els, ctx);
    previewAndDebounceSave();
  });
  els.grayscaleSlider.addEventListener("change", () => flushSave().catch(() => {}));

  els.darkSurfaceToggle.addEventListener("change", () => {
    state.enabled = true;
    const { target, isSiteCustom } = getEditableProfile();
    disengageRhythmIfGlobal(isSiteCustom);
    target.darkMode = els.darkSurfaceToggle.checked;
    target.scene = target.darkMode ? "midnight" : "custom";
    if (!target.darkMode && target.paperTone === 0 && target.warmth === 0 && target.brightness === 100) {
      target.scene = "original";
    }
    commitImmediate();
  });

  els.paperInkToggle.addEventListener("change", () => {
    state.tools.paperInk = els.paperInkToggle.checked;
    commitImmediate();
  });

  els.paperGrainToggle.addEventListener("change", () => {
    const checked = els.paperGrainToggle.checked;
    const { target, isSiteCustom } = getEditableProfile();
    target.paperGrain = checked;
    if (!isSiteCustom) {
      state.tools.paperGrain = checked;
    }
    commitImmediate();
  });

  // Comfort tools
  els.spotlightToggle.addEventListener("change", () => {
    state.tools.readingSpotlight = els.spotlightToggle.checked;
    commitImmediate();
  });
  els.spotlightHeightSlider.addEventListener("input", () => {
    state.tools.spotlightHeight = Number(els.spotlightHeightSlider.value);
    renderMoreView(els, getRenderCtx());
    previewAndDebounceSave();
  });
  els.spotlightHeightSlider.addEventListener("change", () => flushSave().catch(() => {}));

  els.spotlightOpacitySlider.addEventListener("input", () => {
    state.tools.spotlightOpacity = Number(els.spotlightOpacitySlider.value);
    renderMoreView(els, getRenderCtx());
    previewAndDebounceSave();
  });
  els.spotlightOpacitySlider.addEventListener("change", () => flushSave().catch(() => {}));

  els.softMediaToggle.addEventListener("change", () => {
    const checked = els.softMediaToggle.checked;
    const { target, isSiteCustom } = getEditableProfile();
    if (isSiteCustom) {
      target.softMedia = checked;
    } else {
      state.tools.softMedia = checked;
    }
    commitImmediate();
  });
  els.mediaDimSlider.addEventListener("input", () => {
    const val = Number(els.mediaDimSlider.value);
    const { target, isSiteCustom } = getEditableProfile();
    if (isSiteCustom) {
      target.mediaDimLevel = val;
    } else {
      state.tools.mediaDimLevel = val;
    }
    renderMoreView(els, getRenderCtx());
    previewAndDebounceSave();
  });
  els.mediaDimSlider.addEventListener("change", () => flushSave().catch(() => {}));

  els.hoverRevealToggle.addEventListener("change", () => {
    state.tools.hoverRevealMedia = els.hoverRevealToggle.checked;
    commitImmediate();
  });

  els.legibilityToggle.addEventListener("change", () => {
    state.tools.highLegibility = els.legibilityToggle.checked;
    commitImmediate();
  });

  els.eyeBreakToggle.addEventListener("change", () => {
    state.tools.eyeBreakReminder = els.eyeBreakToggle.checked;
    commitImmediate();
  });
  els.eyeBreakInterval.addEventListener("change", () => {
    state.tools.eyeBreakIntervalMin = Number(els.eyeBreakInterval.value);
    commitImmediate();
  });
  els.eyeBreakTestBtn.addEventListener("click", () => {
    if (activeTabId !== null && chrome?.tabs?.sendMessage) {
      chrome.tabs.sendMessage(activeTabId, {
        type: MSG_TYPES.MELLOW_EYE_BREAK,
        language: state.options.language,
      }).catch(() => {});
    }
  });

  els.openShortcutsBtn.addEventListener("click", () => {
    chrome.tabs?.create?.({ url: "chrome://extensions/shortcuts" });
  });

  // Preferences
  els.langSelect.addEventListener("change", () => {
    state.options.language = els.langSelect.value;
    commitImmediate();
  });
  els.smoothToggle.addEventListener("change", () => {
    state.options.smoothTransitions = els.smoothToggle.checked;
    commitImmediate();
  });
  els.antiflashToggle.addEventListener("change", () => {
    state.options.antiFlashShield = els.antiflashToggle.checked;
    commitImmediate();
  });
  els.openOptionsBtn.addEventListener("click", () => {
    chrome.runtime?.openOptionsPage?.();
  });

  // Support Modals
  els.openCoffeeBtn.addEventListener("click", () => { els.coffeeModal.hidden = false; });
  els.openRateBtn.addEventListener("click", () => { els.rateModal.hidden = false; });
  document.addEventListener("click", (e) => {
    const close = e.target.closest("[data-close-modal]");
    if (close) {
      const target = document.getElementById(close.getAttribute("data-close-modal"));
      if (target) target.hidden = true;
      return;
    }
    if (e.target === els.coffeeModal) els.coffeeModal.hidden = true;
    if (e.target === els.rateModal) els.rateModal.hidden = true;
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      els.coffeeModal.hidden = true;
      els.rateModal.hidden = true;
    }
  });

  if (colorSchemeQuery) {
    const onSchemeChange = (e) => {
      systemDark = Boolean(e.matches);
      renderAll();
    };
    if (typeof colorSchemeQuery.addEventListener === "function") {
      colorSchemeQuery.addEventListener("change", onSchemeChange);
    }
  }

  window.addEventListener("pagehide", () => {
    if (pendingSave) flushSave().catch(() => {});
  });

  chrome.storage?.onChanged?.addListener((changes, area) => {
    if (area !== "local" || !changes?.[STORAGE_KEY] || pendingSave) return;
    state = sanitizeState(changes[STORAGE_KEY].newValue);
    renderAll();
  });
}

async function init() {
  state = await loadState();
  if (chrome?.tabs?.query) {
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const tab = tabs?.[0];
      activeTabId = typeof tab?.id === "number" ? tab.id : null;
      activeTabUrl = tab?.url || "";
      activeHost = normalizeDomain(activeTabUrl);

      if (activeTabId !== null && activeHost) {
        try {
          const res = await chrome.tabs.sendMessage(activeTabId, { type: MSG_TYPES.MELLOW_GET_PAGE_STATUS });
          if (res?.ok) {
            pageStatus = res;
            needsTabReload = false;
          }
        } catch {
          needsTabReload = true;
        }
      }
    } catch {
      activeHost = "";
    }
  }
  renderAll();
  bindEvents();
}

init().catch((err) => console.error("[Mellow Popup]", err));
