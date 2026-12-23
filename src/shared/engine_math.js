import {
  DARK_ENGINES,
  DARK_THEMES,
  DEFAULT_OPTIONS,
  DEFAULT_PROFILE,
  DEFAULT_RHYTHM,
  DEFAULT_STATE,
  DEFAULT_TOOLS,
  SCENE_PRESETS,
  SCHEMA_VERSION,
} from "./constants.js";

const TIME_HHMM_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const SCHEME_PREFIX_RE = /^([a-z][a-z0-9+.-]*):/;
const VALID_HOST_RE = /^[a-z0-9-]+(?:\.[a-z0-9-]+)*$/;
const VALID_SCENES = new Set(["original", "paper", "dusk", "midnight", "focus", "custom"]);
const VALID_DAY_SCENES = new Set(["original", "paper"]);
const VALID_NIGHT_SCENES = new Set(["paper", "dusk", "midnight", "focus"]);
const VALID_RHYTHM_MODES = new Set(["sunset", "custom", "system"]);
const VALID_SITE_MODES = new Set(["pause", "custom"]);
const VALID_LANGS = new Set(["auto", "en", "zh-CN"]);
const VALID_DARK_THEMES = new Set(DARK_THEMES);
const VALID_DARK_ENGINES = new Set(DARK_ENGINES);

export function clamp(val, min, max) {
  const num = Number(val);
  if (!Number.isFinite(num)) return min;
  if (num < min) return min;
  if (num > max) return max;
  return num;
}

function coerceBool(value, fallback) {
  if (typeof value === "boolean") return value;
  if (value === undefined || value === null) return fallback;
  return Boolean(value);
}

function coerceNullableBool(value) {
  if (value === undefined || value === null) return null;
  return Boolean(value);
}

function coerceInt(value, min, max, fallback) {
  if (value === undefined || value === null || value === "") return fallback;
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return clamp(Math.round(num), min, max);
}

function coerceNullableInt(value, min, max) {
  if (value === undefined || value === null || value === "") return null;
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  return clamp(Math.round(num), min, max);
}

function coerceFloat(value, min, max, fallback) {
  if (value === undefined || value === null || value === "") return fallback;
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Number(clamp(num, min, max).toFixed(2));
}

export function normalizeDomain(input) {
  if (typeof input !== "string") return "";
  let host = input.trim().toLowerCase();
  if (!host) return "";

  const schemeMatch = host.match(SCHEME_PREFIX_RE);
  if (schemeMatch) {
    const scheme = schemeMatch[1];
    if (scheme !== "http" && scheme !== "https") return "";
    host = host.replace(/^https?:\/\//, "");
    if (!host) return "";
  }

  host = host.replace(/^\/+/, "");
  host = host.replace(/[/?#].*$/, "");
  host = host.replace(/^[^@]+@/, "");
  host = host.replace(/:\d+$/, "");
  host = host.replace(/\.+$/, "");

  const isWildcard = host.startsWith("*.");
  if (isWildcard) host = host.slice(2);
  host = host.replace(/^www\./, "").replace(/\.+$/, "");

  if (!host || !VALID_HOST_RE.test(host) || !/[a-z0-9]/.test(host)) return "";
  return isWildcard ? `*.${host}` : host;
}

export function matchSiteRule(siteRules, hostname) {
  if (!siteRules || typeof siteRules !== "object") return null;
  const norm = normalizeDomain(hostname);
  if (!norm) return null;
  if (Object.prototype.hasOwnProperty.call(siteRules, norm)) {
    return siteRules[norm] || null;
  }
  if (norm.startsWith("*.")) return null;
  const parts = norm.split(".");
  for (let i = 1; i < parts.length; i += 1) {
    const parent = parts.slice(i).join(".");
    if (Object.prototype.hasOwnProperty.call(siteRules, parent)) {
      return siteRules[parent] || null;
    }
    const wild = `*.${parent}`;
    if (Object.prototype.hasOwnProperty.call(siteRules, wild)) {
      return siteRules[wild] || null;
    }
  }
  return null;
}

export function formatMinutesToHHMM(totalMinutes) {
  const mins = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = String(Math.floor(mins / 60)).padStart(2, "0");
  const m = String(mins % 60).padStart(2, "0");
  return `${h}:${m}`;
}

export function parseTimeToMinutes(hhmm, fallback = 0) {
  if (typeof hhmm !== "string") return fallback;
  const match = hhmm.trim().match(TIME_HHMM_RE);
  if (!match) return fallback;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function computeSunsetWindow(nowDate = new Date()) {
  const date = nowDate instanceof Date && !Number.isNaN(nowDate.getTime()) ? nowDate : new Date();
  const startOfYear = new Date(date.getFullYear(), 0, 0);
  const dstMs = (startOfYear.getTimezoneOffset() - date.getTimezoneOffset()) * 60000;
  const doy = clamp(Math.floor((date.getTime() - startOfYear.getTime() + dstMs) / 86400000), 1, 366);
  const rad = ((2 * Math.PI) / 365) * (doy - 80);
  const shift = Math.round(90 * Math.sin(rad));
  const sunsetMin = 18 * 60 + shift;
  const sunriseMin = 6 * 60 - shift;
  return {
    sunsetMin,
    sunriseMin,
    startTime: formatMinutesToHHMM(sunsetMin),
    endTime: formatMinutesToHHMM(sunriseMin),
  };
}

function getRhythmMinuteBounds(rhythm, nowDate = new Date()) {
  const date = nowDate instanceof Date && !Number.isNaN(nowDate.getTime()) ? nowDate : new Date();
  if (rhythm?.mode === "sunset") {
    const win = computeSunsetWindow(date);
    return { startMin: win.sunsetMin, endMin: win.sunriseMin };
  }
  return {
    startMin: parseTimeToMinutes(rhythm?.startTime, 19 * 60 + 30),
    endMin: parseTimeToMinutes(rhythm?.endTime, 7 * 60),
  };
}

export function isRhythmNightActive(rhythm, nowDate = new Date(), systemDark = false) {
  if (rhythm?.mode === "system") return Boolean(systemDark);
  const date = nowDate instanceof Date && !Number.isNaN(nowDate.getTime()) ? nowDate : new Date();
  const nowMin = date.getHours() * 60 + date.getMinutes();
  const { startMin, endMin } = getRhythmMinuteBounds(rhythm, date);
  if (startMin === endMin) return false;
  if (startMin < endMin) return nowMin >= startMin && nowMin < endMin;
  return nowMin >= startMin || nowMin < endMin;
}

export function getRhythmBounds(rhythm, nowDate = new Date()) {
  if (rhythm?.mode === "sunset") {
    const win = computeSunsetWindow(nowDate);
    return { startTime: win.startTime, endTime: win.endTime };
  }
  return {
    startTime: TIME_HHMM_RE.test(rhythm?.startTime || "") ? rhythm.startTime : DEFAULT_RHYTHM.startTime,
    endTime: TIME_HHMM_RE.test(rhythm?.endTime || "") ? rhythm.endTime : DEFAULT_RHYTHM.endTime,
  };
}

export function sanitizeProfile(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const scene = VALID_SCENES.has(src.scene) ? src.scene : DEFAULT_PROFILE.scene;
  return {
    scene,
    brightness: coerceInt(src.brightness, 45, 115, DEFAULT_PROFILE.brightness),
    warmth: coerceInt(src.warmth, 0, 100, DEFAULT_PROFILE.warmth),
    darkMode: coerceBool(src.darkMode, DEFAULT_PROFILE.darkMode),
    darkTheme: VALID_DARK_THEMES.has(src.darkTheme) ? src.darkTheme : DEFAULT_PROFILE.darkTheme,
    darkEngine: VALID_DARK_ENGINES.has(src.darkEngine) ? src.darkEngine : DEFAULT_PROFILE.darkEngine,
    forceDarkOnNative: coerceBool(src.forceDarkOnNative, false),
    contrast: coerceInt(src.contrast, -25, 25, DEFAULT_PROFILE.contrast),
    grayscale: coerceInt(src.grayscale, 0, 100, DEFAULT_PROFILE.grayscale),
    paperTone: coerceFloat(src.paperTone, 0, 1, DEFAULT_PROFILE.paperTone),
    paperGrain: coerceBool(src.paperGrain, DEFAULT_PROFILE.paperGrain),
    softMedia: coerceNullableBool(src.softMedia),
    mediaDimLevel: coerceNullableInt(src.mediaDimLevel, 70, 100),
  };
}

export function sanitizeRecipes(rawRecipes) {
  if (!Array.isArray(rawRecipes)) return [];
  const seen = new Set();
  const out = [];
  for (let i = 0; i < rawRecipes.length && out.length < 8; i += 1) {
    const item = rawRecipes[i];
    if (!item || typeof item !== "object") continue;
    const id = typeof item.id === "string" && item.id.trim() ? item.id.trim().slice(0, 40) : `rec_${i + 1}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const name = typeof item.name === "string" ? item.name.trim().slice(0, 24) : "";
    if (!name) continue;
    out.push({
      id,
      name,
      profile: sanitizeProfile(item.profile),
      createdAt: Number.isFinite(Number(item.createdAt)) ? Math.floor(Number(item.createdAt)) : 0,
    });
  }
  return out;
}

export function sanitizeRhythm(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  return {
    enabled: coerceBool(src.enabled, DEFAULT_RHYTHM.enabled),
    mode: VALID_RHYTHM_MODES.has(src.mode) ? src.mode : DEFAULT_RHYTHM.mode,
    startTime: TIME_HHMM_RE.test(src.startTime || "") ? src.startTime : DEFAULT_RHYTHM.startTime,
    endTime: TIME_HHMM_RE.test(src.endTime || "") ? src.endTime : DEFAULT_RHYTHM.endTime,
    dayScene: VALID_DAY_SCENES.has(src.dayScene) ? src.dayScene : DEFAULT_RHYTHM.dayScene,
    nightScene: VALID_NIGHT_SCENES.has(src.nightScene) ? src.nightScene : DEFAULT_RHYTHM.nightScene,
  };
}

export function sanitizeTools(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  return {
    paperInk: coerceBool(src.paperInk, DEFAULT_TOOLS.paperInk),
    softMedia: coerceBool(src.softMedia, DEFAULT_TOOLS.softMedia),
    mediaDimLevel: coerceInt(src.mediaDimLevel, 70, 100, DEFAULT_TOOLS.mediaDimLevel),
    hoverRevealMedia: coerceBool(src.hoverRevealMedia, DEFAULT_TOOLS.hoverRevealMedia),
    readingSpotlight: coerceBool(src.readingSpotlight, DEFAULT_TOOLS.readingSpotlight),
    spotlightHeight: coerceInt(src.spotlightHeight, 120, 420, DEFAULT_TOOLS.spotlightHeight),
    spotlightOpacity: coerceInt(src.spotlightOpacity, 25, 78, DEFAULT_TOOLS.spotlightOpacity),
    crispType: coerceBool(src.crispType, DEFAULT_TOOLS.crispType),
    highLegibility: coerceBool(src.highLegibility, DEFAULT_TOOLS.highLegibility),
    paperGrain: coerceBool(src.paperGrain, DEFAULT_TOOLS.paperGrain),
    eyeBreakReminder: coerceBool(src.eyeBreakReminder, DEFAULT_TOOLS.eyeBreakReminder),
    eyeBreakIntervalMin: coerceInt(src.eyeBreakIntervalMin, 5, 60, DEFAULT_TOOLS.eyeBreakIntervalMin),
  };
}

export function sanitizeOptions(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  return {
    language: VALID_LANGS.has(src.language) ? src.language : DEFAULT_OPTIONS.language,
    smoothTransitions: coerceBool(src.smoothTransitions, DEFAULT_OPTIONS.smoothTransitions),
    antiFlashShield: coerceBool(src.antiFlashShield, DEFAULT_OPTIONS.antiFlashShield),
  };
}

export function sanitizeSiteRules(rawRules) {
  const clean = {};
  if (!rawRules || typeof rawRules !== "object" || Array.isArray(rawRules)) return clean;
  for (const [key, rule] of Object.entries(rawRules)) {
    if (!rule || typeof rule !== "object") continue;
    const domain = normalizeDomain(typeof rule.domain === "string" && rule.domain.trim() ? rule.domain : key);
    if (!domain) continue;
    const mode = VALID_SITE_MODES.has(rule.mode) ? rule.mode : null;
    if (!mode) continue;
    const next = {
      domain,
      mode,
      updatedAt: Number.isFinite(Number(rule.updatedAt)) ? Math.floor(Number(rule.updatedAt)) : 0,
    };
    if (mode === "custom") {
      next.profile = sanitizeProfile(rule.profile);
    }
    clean[domain] = next;
  }
  return clean;
}

export function sanitizeState(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  return {
    schemaVersion: SCHEMA_VERSION,
    enabled: coerceBool(src.enabled, DEFAULT_STATE.enabled),
    profile: sanitizeProfile(src.profile),
    recipes: sanitizeRecipes(src.recipes),
    siteRules: sanitizeSiteRules(src.siteRules),
    rhythm: sanitizeRhythm(src.rhythm),
    tools: sanitizeTools(src.tools),
    options: sanitizeOptions(src.options),
  };
}

export function warmthToKelvin(warmth = 0) {
  const w = clamp(Number(warmth) || 0, 0, 100);
  return Math.round((6500 - (w / 100) * 4300) / 50) * 50; // 6500K -> 2200K in 50K optical steps
}

/**
 * Computes crisp Planckian warm white-point channel gains (1.0, gGain, bGain)
 * tuned for clean Kindle parchment at moderate warmth and cozy amber at high warmth.
 */
export function computeWarmChannelGains(warmth = 0, paperTone = 0, darkMode = false) {
  const w = clamp(Number(warmth) || 0, 0, 100) / 100;
  const p = clamp(Number(paperTone) || 0, 0, 1);
  if (w <= 0.001 && p <= 0.001) {
    return { r: 1, g: 1, b: 1, active: false };
  }
  const scale = darkMode ? 0.65 : 1.0;
  const eff = Math.min(1, w + p * 0.14);
  const r = 1.0;
  const g = clamp(1.0 - (eff * 0.175 + eff * eff * 0.09) * scale, 0.68, 1.0);
  const b = clamp(1.0 - (eff * 0.42 + eff * eff * 0.16) * scale, 0.34, 1.0);
  return {
    r: Number(r.toFixed(4)),
    g: Number(g.toFixed(4)),
    b: Number(b.toFixed(4)),
    active: g < 0.998 || b < 0.998,
  };
}

export function computePaperStrength(warmth = 0, paperTone = 0) {
  const w = clamp(Number(warmth) || 0, 0, 100) / 100;
  const p = clamp(Number(paperTone) || 0, 0, 1);
  if (w <= 0.001 && p <= 0.001) return 0;
  return Number(clamp(w + p * 0.14, 0, 1).toFixed(3));
}

/**
 * C1-smooth nonlinear Highlight Guard tone-mapping table for SVG <feComponentTransfer>.
 * Preserves shadows & midtones (0..0.45) 1:1 while softly rolling off blinding white highlights
 * to `ceilingPct` (70..100%), taming white screenshots on dark feeds without dulling photos.
 */
export function computeHighlightGuardTable(ceilingPct = 82) {
  const c = clamp(Number(ceilingPct) || 82, 70, 100) / 100;
  const steps = 16;
  const knee = 0.45;
  const out = [];
  for (let i = 0; i <= steps; i += 1) {
    const x = i / steps;
    let y = x;
    if (c < 0.999 && x > knee) {
      const u = (x - knee) / (1 - knee);
      const r = Math.max(0.15, (c - knee) / (1 - knee));
      y = knee + (c - knee) * (u / (r + (1 - r) * u));
    }
    out.push(clamp(y, 0, 1).toFixed(4));
  }
  return out.join(" ");
}

/**
 * Unified single-pass optical plan — NEVER stacks backdrop-filter under mix-blend-mode:multiply.
 * - When `paperInkActive` is true, warm paper tone is handled semantically by the CSS surface engine
 *   so the viewport overlay omits yellow tinting (keeping photos & charts 100% true-color) and only
 *   handles pure neutral brightness / contrast / grayscale if needed.
 */
export function computeUnifiedOptical(profile, opts = null) {
  const b = clamp(Math.round(Number(profile?.brightness) || 100), 45, 115);
  const c = clamp(Math.round(Number(profile?.contrast) || 0), -25, 25);
  const g = clamp(Math.round(Number(profile?.grayscale) || 0), 0, 100);
  const paperInkActive = Boolean(opts?.paperInkActive);
  const w = paperInkActive ? 0 : clamp(Number(profile?.warmth) || 0, 0, 100);
  const p = paperInkActive ? 0 : clamp(Number(profile?.paperTone) || 0, 0, 1);
  const darkMode = Boolean(profile?.darkMode);

  const gains = computeWarmChannelGains(w, p, darkMode);
  const bRatio = b / 100;
  const needsMatrix = b > 100 || c !== 0 || g > 0;
  const active = b !== 100 || c !== 0 || g !== 0 || gains.active;

  if (!active) {
    return { mode: "none", active: false, multiplyRgb: "rgb(255, 255, 255)", matrixValues: "" };
  }

  if (!needsMatrix) {
    const rByte = Math.round(clamp(255 * bRatio * gains.r, 0, 255));
    const gByte = Math.round(clamp(255 * bRatio * gains.g, 0, 255));
    const bByte = Math.round(clamp(255 * bRatio * gains.b, 0, 255));
    return {
      mode: "multiply",
      active: true,
      multiplyRgb: `rgb(${rByte}, ${gByte}, ${bByte})`,
      matrixValues: "",
    };
  }

  // Build unified 4x5 sRGB <feColorMatrix> = Warmth * Brightness * Contrast * Saturation(1 - grayscale)
  const sat = 1 - g / 100;
  const invSat = 1 - sat;
  const lr = 0.2126;
  const lg = 0.7152;
  const lb = 0.0722;

  const s00 = sat + invSat * lr;
  const s01 = invSat * lg;
  const s02 = invSat * lb;
  const s10 = invSat * lr;
  const s11 = sat + invSat * lg;
  const s12 = invSat * lb;
  const s20 = invSat * lr;
  const s21 = invSat * lg;
  const s22 = sat + invSat * lb;

  const cFactor = (100 + c) / 100;
  const cOffset = 0.5 * (1 - cFactor);

  const kr = bRatio * gains.r;
  const kg = bRatio * gains.g;
  const kb = bRatio * gains.b;

  const vals = [
    kr * cFactor * s00, kr * cFactor * s01, kr * cFactor * s02, 0, kr * cOffset,
    kg * cFactor * s10, kg * cFactor * s11, kg * cFactor * s12, 0, kg * cOffset,
    kb * cFactor * s20, kb * cFactor * s21, kb * cFactor * s22, 0, kb * cOffset,
    0, 0, 0, 1, 0,
  ].map((n) => Number(n.toFixed(4)));

  return {
    mode: "matrix",
    active: true,
    multiplyRgb: "rgb(255, 255, 255)",
    matrixValues: vals.join(" "),
  };
}

export function resolveEffectiveConfig(rawState, hostname, nowDate = new Date(), env = null) {
  const state = sanitizeState(rawState);
  const normHost = normalizeDomain(hostname);
  const systemDark = Boolean(env?.systemDark);

  const inactiveBase = {
    active: false,
    domain: normHost,
    ruleMode: null,
    rhythmActive: false,
    rhythmIsNight: false,
    ...SCENE_PRESETS.original,
    tools: { ...state.tools },
    smoothTransitions: state.options.smoothTransitions,
    antiFlashShield: state.options.antiFlashShield,
    language: state.options.language,
  };

  if (!normHost || normHost.startsWith("*.")) {
    return { ...inactiveBase, reason: "restricted", domain: "" };
  }

  const rule = matchSiteRule(state.siteRules, normHost);
  if (rule && rule.mode === "pause") {
    return { ...inactiveBase, reason: "site_paused", ruleMode: "pause" };
  }

  if (!state.enabled) {
    return { ...inactiveBase, reason: "master_off", ruleMode: rule ? rule.mode : null };
  }

  if (rule && rule.mode === "custom") {
    const profile = sanitizeProfile(rule.profile);
    const mergedTools = {
      ...state.tools,
      softMedia: profile.softMedia !== null ? profile.softMedia : state.tools.softMedia,
      mediaDimLevel: profile.mediaDimLevel !== null ? profile.mediaDimLevel : state.tools.mediaDimLevel,
    };
    return {
      active: true,
      reason: "site_custom",
      domain: normHost,
      ruleMode: "custom",
      rhythmActive: false,
      rhythmIsNight: false,
      ...profile,
      tools: mergedTools,
      smoothTransitions: state.options.smoothTransitions,
      antiFlashShield: state.options.antiFlashShield,
      language: state.options.language,
    };
  }

  let effectiveProfile = { ...state.profile };
  let rhythmActive = false;
  let rhythmIsNight = false;

  if (state.rhythm.enabled) {
    rhythmActive = true;
    rhythmIsNight = isRhythmNightActive(state.rhythm, nowDate, systemDark);
    const chosenPreset = rhythmIsNight
      ? SCENE_PRESETS[state.rhythm.nightScene] || SCENE_PRESETS.dusk
      : SCENE_PRESETS[state.rhythm.dayScene] || SCENE_PRESETS.original;
    effectiveProfile = {
      ...chosenPreset,
      darkTheme: state.profile.darkTheme || "charcoal",
      darkEngine: state.profile.darkEngine || "smart",
      forceDarkOnNative: Boolean(state.profile.forceDarkOnNative),
    };
  }

  return {
    active: true,
    reason: "active",
    domain: normHost,
    ruleMode: "global",
    rhythmActive,
    rhythmIsNight,
    ...effectiveProfile,
    tools: { ...state.tools },
    smoothTransitions: state.options.smoothTransitions,
    antiFlashShield: state.options.antiFlashShield,
    language: state.options.language,
  };
}
