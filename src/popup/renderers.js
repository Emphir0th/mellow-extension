import { SUPPORT_LINKS } from "../shared/constants.js";
import {
  getRhythmBounds,
  isRhythmNightActive,
  matchSiteRule,
  resolveEffectiveConfig,
  warmthToKelvin,
} from "../shared/engine_math.js";
import { resolveLanguage, t } from "../shared/i18n.js";

function sceneLabel(lang, sceneName) {
  const map = {
    original: "sceneOriginalName",
    paper: "scenePaperName",
    dusk: "sceneDuskName",
    midnight: "sceneMidnightName",
    focus: "sceneFocusName",
  };
  return map[sceneName] ? t(lang, map[sceneName]) : sceneName;
}

function ambientTitleFor(lang, sceneName) {
  const map = {
    original: "ambientTitleOriginal",
    paper: "ambientTitlePaper",
    dusk: "ambientTitleDusk",
    midnight: "ambientTitleMidnight",
    focus: "ambientTitleFocus",
    custom: "ambientTitleCustom",
  };
  return t(lang, map[sceneName] || "ambientTitleCustom");
}

function computeAmbientGradient(profile, enabled) {
  if (!enabled) {
    return "linear-gradient(135deg, rgba(60, 54, 50, 0.25) 0%, rgba(27, 24, 22, 0.15) 100%)";
  }
  const bRatio = (profile.brightness - 45) / 70;
  const wRatio = profile.warmth / 100;

  if (profile.darkMode) {
    if (profile.darkTheme === "oled") {
      return `radial-gradient(circle at 82% 20%, rgba(217, 119, 87, ${(0.08 + wRatio * 0.18).toFixed(2)}), transparent 56%), linear-gradient(135deg, #16161A 0%, #09090B 100%)`;
    }
    if (profile.darkTheme === "graphite") {
      return `radial-gradient(circle at 82% 20%, rgba(130, 155, 175, 0.2), transparent 58%), linear-gradient(135deg, #22262A 0%, #181A1B 100%)`;
    }
    if (profile.darkTheme === "slate") {
      return `radial-gradient(circle at 82% 20%, rgba(140, 184, 240, 0.22), transparent 58%), linear-gradient(135deg, #1E2738 0%, #131720 100%)`;
    }
    const warmMix = 0.08 + wRatio * 0.2;
    return `radial-gradient(circle at 82% 20%, rgba(217, 119, 87, ${warmMix.toFixed(2)}), transparent 56%), linear-gradient(135deg, #282421 0%, #1B1816 100%)`;
  }
  if (profile.scene === "original" && profile.brightness === 100 && profile.warmth === 0) {
    return "linear-gradient(135deg, rgba(243, 235, 226, 0.14) 0%, rgba(160, 175, 190, 0.1) 100%)";
  }
  if (profile.scene === "focus") {
    return `radial-gradient(circle at 85% 15%, rgba(139, 163, 146, 0.28), transparent 55%), linear-gradient(135deg, rgba(239, 227, 206, ${(0.08 + bRatio * 0.1).toFixed(2)}) 0%, rgba(37, 33, 30, 0.9) 100%)`;
  }
  const r = 242;
  const g = Math.round(224 - wRatio * 84);
  const b = Math.round(196 - wRatio * 140);
  const alpha1 = (0.18 + bRatio * 0.16).toFixed(2);
  const alpha2 = (0.1 + wRatio * 0.22).toFixed(2);
  return `radial-gradient(circle at 86% 18%, rgba(${r}, ${g}, ${b}, ${alpha1}), transparent 62%), linear-gradient(135deg, rgba(${r}, ${g}, ${b}, ${alpha2}) 0%, rgba(37, 33, 30, 0.85) 100%)`;
}

function updatePillFills(els, brightness, warmth) {
  const bPct = ((brightness - 45) / (115 - 45)) * 100;
  const wPct = warmth;
  els.brightnessFill.style.width = `${Math.max(6, Math.min(100, bPct)).toFixed(1)}%`;
  els.warmthFill.style.width = `${Math.max(4, Math.min(100, wPct)).toFixed(1)}%`;
}

export function applyTranslations(els, state) {
  const lang = resolveLanguage(state.options.language);
  document.documentElement.lang = lang;
  els.langQuickBtn.textContent = lang === "zh-CN" ? "中" : "EN";
  els.siteDomainInput.placeholder = t(lang, "siteAddPlaceholder");
  els.recipeNameInput.placeholder = t(lang, "recipePlaceholder");

  document.querySelectorAll("[data-i18n]").forEach((node) => {
    const key = node.getAttribute("data-i18n");
    if (key) node.textContent = t(lang, key);
  });
  return lang;
}

export function renderHeaderAndContext(els, ctx) {
  const { state, lang, activeHost, activeTabUrl, needsTabReload, pageStatus, systemDark } = ctx;
  els.masterSwitch.checked = Boolean(state.enabled);
  const rule = activeHost ? matchSiteRule(state.siteRules, activeHost) : null;
  const effective = activeHost
    ? resolveEffectiveConfig(state, activeTabUrl, new Date(), { systemDark })
    : { active: state.enabled, ...state.profile, ruleMode: "global", rhythmActive: false, rhythmIsNight: false };

  if (activeHost) {
    els.siteQuickPauseBtn.hidden = false;
    const isPaused = rule?.mode === "pause";
    els.siteQuickPauseBtn.classList.toggle("is-paused", isPaused);
    els.siteQuickPauseBtn.title = t(lang, isPaused ? "quickResumeTitle" : "quickPauseTitle");
    els.siteQuickPauseBtn.setAttribute("aria-pressed", String(isPaused));
  } else {
    els.siteQuickPauseBtn.hidden = true;
  }

  let status = state.enabled ? t(lang, "statusActive") : t(lang, "statusPaused");
  let accent = state.enabled;

  if (!activeHost) {
    status = t(lang, "statusRestricted");
    accent = false;
  } else if (rule?.mode === "pause") {
    status = t(lang, "statusSitePaused", { host: activeHost });
    accent = false;
  } else if (state.enabled && rule?.mode === "custom") {
    status = t(lang, "statusSiteCustom", { host: activeHost });
  } else if (state.enabled && effective.rhythmActive) {
    if (state.rhythm.mode === "system") {
      status = t(lang, "statusSystemSync", { scene: sceneLabel(lang, effective.scene) });
    } else {
      status = t(lang, "statusRhythmActive", { scene: sceneLabel(lang, effective.scene) });
    }
  } else if (state.enabled && effective.scene === "original") {
    status = t(lang, "statusOriginal");
    accent = false;
  }

  els.headerStatus.textContent = status;
  els.headerStatus.classList.toggle("is-accent", accent);

  const showNativeNotice = Boolean(
    activeHost &&
    !needsTabReload &&
    state.enabled &&
    effective.active &&
    effective.darkMode &&
    pageStatus?.nativeDarkDetected
  );

  if (needsTabReload && activeHost) {
    els.contextBar.hidden = false;
    els.contextText.textContent = t(lang, "reloadBannerText");
    els.contextActionBtn.textContent = t(lang, "reloadBannerBtn");
    els.contextActionBtn.dataset.action = "reload";
  } else if (showNativeNotice && !effective.forceDarkOnNative) {
    els.contextBar.hidden = false;
    els.contextText.textContent = t(lang, "statusNativeDarkSkipped", { host: activeHost });
    els.contextActionBtn.textContent = t(lang, "forceNativeDarkBtn");
    els.contextActionBtn.dataset.action = "force-native-dark";
  } else if (showNativeNotice && effective.forceDarkOnNative) {
    els.contextBar.hidden = false;
    els.contextText.textContent = t(lang, "statusNativeDarkForced", { host: activeHost });
    els.contextActionBtn.textContent = t(lang, "respectNativeDarkBtn");
    els.contextActionBtn.dataset.action = "unforce-native-dark";
  } else if (activeHost && rule?.mode === "pause") {
    els.contextBar.hidden = false;
    els.contextText.textContent = t(lang, "statusSitePaused", { host: activeHost });
    els.contextActionBtn.textContent = t(lang, "useGlobalBtn");
    els.contextActionBtn.dataset.action = "clear-site";
  } else if (activeHost && rule?.mode === "custom") {
    els.contextBar.hidden = false;
    els.contextText.textContent = t(lang, "statusSiteCustom", { host: activeHost });
    els.contextActionBtn.textContent = t(lang, "useGlobalBtn");
    els.contextActionBtn.dataset.action = "clear-site";
  } else {
    els.contextBar.hidden = true;
  }
}

export function renderRecipesRail(els, ctx) {
  const { state, lang } = ctx;
  els.recipesRail.innerHTML = "";
  const list = state.recipes || [];
  if (list.length === 0) {
    const hint = document.createElement("div");
    hint.className = "recipe-empty";
    hint.textContent = t(lang, "recipeEmptyHint");
    els.recipesRail.appendChild(hint);
    return;
  }

  list.forEach((rec) => {
    const chip = document.createElement("div");
    chip.className = "recipe-chip";

    const applyBtn = document.createElement("button");
    applyBtn.type = "button";
    applyBtn.className = "recipe-chip-apply";
    applyBtn.dataset.applyRecipe = rec.id;

    const dot = document.createElement("span");
    dot.className = "recipe-chip-dot";
    dot.style.background = rec.profile.darkMode
      ? rec.profile.darkTheme === "slate"
        ? "#8CB8F0"
        : rec.profile.darkTheme === "oled"
          ? "#8A8A94"
          : "#D97757"
      : "#EFE3CE";

    const label = document.createElement("span");
    label.textContent = rec.name;

    applyBtn.appendChild(dot);
    applyBtn.appendChild(label);

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "recipe-chip-del";
    delBtn.textContent = "×";
    delBtn.dataset.deleteRecipe = rec.id;
    delBtn.setAttribute("aria-label", `Delete ${rec.name}`);

    chip.appendChild(applyBtn);
    chip.appendChild(delBtn);
    els.recipesRail.appendChild(chip);
  });
}

export function renderLightView(els, ctx) {
  const { state, lang, activeHost, systemDark, getEditableProfile } = ctx;
  const { target, isSiteCustom } = getEditableProfile();
  const effective =
    !isSiteCustom && state.rhythm.enabled
      ? resolveEffectiveConfig(state, activeHost || "example.com", new Date(), { systemDark })
      : target;

  const isNeutral =
    effective.scene === "original" &&
    effective.brightness === 100 &&
    effective.warmth === 0 &&
    !effective.darkMode &&
    effective.contrast === 0 &&
    effective.grayscale === 0;

  els.ambientGlow.style.background = computeAmbientGradient(effective, state.enabled);
  els.ambientTitle.textContent = state.enabled ? ambientTitleFor(lang, effective.scene) : t(lang, "ambientOff");

  const kelvin = warmthToKelvin(effective.warmth);
  const darkThemeKey =
    effective.darkTheme === "oled"
      ? "darkThemeOled"
      : effective.darkTheme === "graphite"
        ? "darkThemeGraphite"
        : effective.darkTheme === "slate"
          ? "darkThemeSlate"
          : "darkThemeCharcoal";
  const darkLabel = effective.darkMode ? ` · ${t(lang, darkThemeKey)}` : "";
  els.ambientReadout.textContent = `${effective.brightness}% · ${kelvin}K${darkLabel}`;
  els.ambientResetBtn.hidden = !state.enabled || isNeutral;

  els.ambientPaletteBar.hidden = !state.enabled || !effective.darkMode;
  els.quickPaletteBtns.forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.darkTheme === (effective.darkTheme || "charcoal"));
  });

  els.sceneCards.forEach((card) => {
    const s = card.dataset.scene;
    card.classList.toggle("is-selected", state.enabled && effective.scene === s);
  });

  els.brightnessSlider.value = String(effective.brightness);
  els.brightnessVal.textContent = `${effective.brightness}%`;
  els.warmthSlider.value = String(effective.warmth);
  els.warmthVal.textContent = `${kelvin}K`;
  updatePillFills(els, effective.brightness, effective.warmth);

  renderRecipesRail(els, ctx);
}

export function renderSitesView(els, ctx) {
  const { state, lang, activeHost, activeTabUrl, pageStatus, getEditableProfile } = ctx;
  if (activeHost) {
    els.siteCurrentHost.textContent = activeHost;
    els.siteCurrentHost.title = activeHost;
  } else {
    els.siteCurrentHost.textContent = t(lang, "statusRestricted");
    els.siteCurrentHost.title = activeTabUrl || "";
  }

  const exact = activeHost ? state.siteRules[activeHost] : null;
  const activeMode = exact ? exact.mode : "global";

  els.siteCurrentBadge.className = `status-pill pill-${activeHost ? activeMode : "global"}`;
  els.siteCurrentBadge.textContent = activeHost
    ? t(lang, activeMode === "pause" ? "siteBadgePause" : activeMode === "custom" ? "siteBadgeCustom" : "siteBadgeGlobal")
    : t(lang, "siteBadgeProtected");

  els.siteModeBtns.forEach((btn) => {
    btn.disabled = !activeHost;
    btn.classList.toggle("is-active", Boolean(activeHost) && btn.dataset.siteMode === activeMode);
  });

  if (activeHost && activeMode === "custom") {
    els.siteCustomNote.hidden = false;
    els.siteCustomNote.textContent = t(lang, "siteCustomHint", { host: activeHost });
  } else {
    els.siteCustomNote.hidden = true;
  }

  // Per-site dark engine escape hatch & native dark override
  if (activeHost && activeMode !== "pause") {
    const { target } = getEditableProfile();
    els.siteOverrideControls.hidden = false;
    const curEngine = target.darkEngine || "smart";
    els.siteEngineBtns.forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.siteEngine === curEngine);
    });
    els.siteForceNativeToggle.checked = Boolean(target.forceDarkOnNative);
    els.siteNativePill.hidden = !pageStatus?.nativeDarkDetected;
  } else {
    els.siteOverrideControls.hidden = true;
  }

  const entries = Object.values(state.siteRules).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  els.siteRuleCount.textContent = String(entries.length);
  els.siteRuleList.innerHTML = "";

  if (entries.length === 0) {
    const empty = document.createElement("div");
    empty.className = "site-empty";
    empty.textContent = t(lang, "siteListEmpty");
    els.siteRuleList.appendChild(empty);
    return;
  }

  entries.forEach((rule) => {
    const row = document.createElement("div");
    row.className = "site-item";

    const dom = document.createElement("span");
    dom.className = "site-item-domain";
    dom.textContent = rule.domain;
    dom.title = rule.domain;

    const right = document.createElement("div");
    right.className = "site-item-right";

    const badge = document.createElement("span");
    badge.className = `status-pill pill-${rule.mode}`;
    badge.textContent = t(lang, rule.mode === "pause" ? "siteBadgePause" : "siteBadgeCustom");

    const del = document.createElement("button");
    del.type = "button";
    del.className = "icon-remove";
    del.textContent = "×";
    del.dataset.removeDomain = rule.domain;
    del.setAttribute("aria-label", `Remove ${rule.domain}`);

    right.appendChild(badge);
    right.appendChild(del);
    row.appendChild(dom);
    row.appendChild(right);
    els.siteRuleList.appendChild(row);
  });
}

export function renderRhythmView(els, ctx) {
  const { state, lang, systemDark } = ctx;
  const r = state.rhythm;
  els.rhythmToggle.checked = Boolean(r.enabled);
  els.rhythmModeBtns.forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.rhythmMode === r.mode);
  });

  const isSunset = r.mode === "sunset";
  const isCustom = r.mode === "custom";
  const isSystem = r.mode === "system";

  els.rhythmSolarBox.hidden = !isSunset;
  els.rhythmCustomTimes.hidden = !isCustom;
  els.rhythmSystemBox.hidden = !isSystem;

  const bounds = getRhythmBounds(r, new Date());
  els.rhythmSolarWindow.textContent = `${bounds.startTime} – ${bounds.endTime}`;
  els.rhythmSystemState.textContent = t(lang, systemDark ? "rhythmSystemDark" : "rhythmSystemLight");
  els.rhythmStart.value = r.startTime;
  els.rhythmEnd.value = r.endTime;
  els.rhythmNightScene.value = r.nightScene;
  els.rhythmDayScene.value = r.dayScene;

  if (!r.enabled) {
    els.rhythmStatusBar.textContent = t(lang, "rhythmStatusOff");
    els.rhythmStatusBar.classList.remove("is-live");
  } else if (isSystem) {
    els.rhythmStatusBar.classList.toggle("is-live", systemDark);
    const activeSceneName = sceneLabel(lang, systemDark ? r.nightScene : r.dayScene);
    els.rhythmStatusBar.textContent = t(
      lang,
      systemDark ? "rhythmStatusSystemDark" : "rhythmStatusSystemLight",
      { scene: activeSceneName }
    );
  } else {
    const now = new Date();
    const nightNow = isRhythmNightActive(r, now, systemDark);
    els.rhythmStatusBar.classList.toggle("is-live", nightNow);
    els.rhythmStatusBar.textContent = nightNow
      ? t(lang, "rhythmStatusNight", { time: bounds.endTime })
      : t(lang, "rhythmStatusDay", { time: bounds.startTime });
  }
}

export function renderMoreView(els, ctx) {
  const { state, getEditableProfile } = ctx;
  const { target } = getEditableProfile();

  els.contrastSlider.value = String(target.contrast);
  els.contrastVal.textContent = target.contrast > 0 ? `+${target.contrast}` : String(target.contrast);
  els.grayscaleSlider.value = String(target.grayscale);
  els.grayscaleVal.textContent = `${target.grayscale}%`;
  els.darkSurfaceToggle.checked = Boolean(target.darkMode);

  els.morePaletteBtns.forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.darkThemeMore === (target.darkTheme || "charcoal"));
  });
  els.darkEngineBtns.forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.darkEngine === (target.darkEngine || "smart"));
  });

  els.paperInkToggle.checked = state.tools.paperInk !== false;
  els.paperGrainToggle.checked = Boolean(target.paperGrain || state.tools.paperGrain);

  els.spotlightToggle.checked = Boolean(state.tools.readingSpotlight);
  els.spotlightSubControls.hidden = !state.tools.readingSpotlight;
  els.spotlightHeightSlider.value = String(state.tools.spotlightHeight);
  els.spotlightHeightVal.textContent = `${state.tools.spotlightHeight}px`;
  els.spotlightOpacitySlider.value = String(state.tools.spotlightOpacity);
  els.spotlightOpacityVal.textContent = `${state.tools.spotlightOpacity}%`;

  const effectiveSoftMedia = target.softMedia !== null && target.softMedia !== undefined
    ? Boolean(target.softMedia)
    : Boolean(state.tools.softMedia);
  const effectiveMediaDim = target.mediaDimLevel !== null && target.mediaDimLevel !== undefined
    ? target.mediaDimLevel
    : state.tools.mediaDimLevel;

  els.softMediaToggle.checked = effectiveSoftMedia;
  els.mediaDimSubControls.hidden = !effectiveSoftMedia;
  els.mediaDimSlider.value = String(effectiveMediaDim);
  els.mediaDimVal.textContent = `${effectiveMediaDim}%`;
  els.hoverRevealToggle.checked = state.tools.hoverRevealMedia !== false;

  els.legibilityToggle.checked = Boolean(state.tools.highLegibility);

  els.eyeBreakToggle.checked = Boolean(state.tools.eyeBreakReminder);
  els.eyeBreakSubControls.hidden = !state.tools.eyeBreakReminder;
  els.eyeBreakInterval.value = String(state.tools.eyeBreakIntervalMin || 20);

  els.langSelect.value = state.options.language;
  els.smoothToggle.checked = Boolean(state.options.smoothTransitions);
  els.antiflashToggle.checked = Boolean(state.options.antiFlashShield);

  renderSupportLinks(els);
}

export function renderSupportLinks(els) {
  const hasKofi = Boolean(SUPPORT_LINKS.kofi);
  const hasAfdian = Boolean(SUPPORT_LINKS.afdian);
  const hasAnyCoffee = hasKofi || hasAfdian;

  if (hasKofi) {
    els.coffeeKofiLink.href = SUPPORT_LINKS.kofi;
    els.coffeeKofiLink.hidden = false;
  } else {
    els.coffeeKofiLink.removeAttribute("href");
    els.coffeeKofiLink.hidden = true;
  }

  if (hasAfdian) {
    els.coffeeAfdianLink.href = SUPPORT_LINKS.afdian;
    els.coffeeAfdianLink.hidden = false;
  } else {
    els.coffeeAfdianLink.removeAttribute("href");
    els.coffeeAfdianLink.hidden = true;
  }

  els.coffeeLinksRow.hidden = !hasAnyCoffee;
  els.coffeePendingNote.hidden = hasAnyCoffee;

  if (SUPPORT_LINKS.chromeStore) {
    els.rateStoreLink.href = SUPPORT_LINKS.chromeStore;
    els.rateStoreLink.hidden = false;
    els.rateStorePending.hidden = true;
  } else {
    els.rateStoreLink.removeAttribute("href");
    els.rateStoreLink.hidden = true;
    els.rateStorePending.hidden = false;
  }
}

export function renderAll(els, ctx) {
  const lang = applyTranslations(els, ctx.state);
  const fullCtx = { ...ctx, lang };
  renderHeaderAndContext(els, fullCtx);
  renderLightView(els, fullCtx);
  renderSitesView(els, fullCtx);
  renderRhythmView(els, fullCtx);
  renderMoreView(els, fullCtx);
  return lang;
}
