import {
  ALARM_EYE_BREAK,
  ALARM_RHYTHM,
  DEFAULT_STATE,
  MSG_TYPES,
  SCENE_PRESETS,
  STORAGE_KEY,
} from "../shared/constants.js";
import { isRhythmNightActive, sanitizeState } from "../shared/engine_math.js";
import { broadcastStateToTabs, loadState, saveState } from "../shared/storage.js";

const SCENE_CYCLE = ["paper", "dusk", "midnight", "focus", "original"];
let lastRhythmNight = null;

// Read-only LRU cache for cross-origin CSS stylesheets (used by Dynamic Dark Engine)
const CSS_CACHE_MAX = 60;
const CSS_MAX_BYTES = 2 * 1024 * 1024;
const cssCache = new Map();

async function fetchExternalStylesheet(rawUrl) {
  if (typeof rawUrl !== "string" || !/^https?:\/\//i.test(rawUrl)) {
    return { ok: false };
  }
  if (cssCache.has(rawUrl)) {
    const hit = cssCache.get(rawUrl);
    cssCache.delete(rawUrl);
    cssCache.set(rawUrl, hit);
    return { ok: true, css: hit };
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6000);
  try {
    const resp = await fetch(rawUrl, {
      method: "GET",
      credentials: "omit",
      signal: ctrl.signal,
    });
    if (!resp.ok) return { ok: false };
    const text = await resp.text();
    if (!text || text.length > CSS_MAX_BYTES) return { ok: false };
    if (cssCache.size >= CSS_CACHE_MAX) {
      const oldest = cssCache.keys().next().value;
      if (oldest) cssCache.delete(oldest);
    }
    cssCache.set(rawUrl, text);
    return { ok: true, css: text };
  } catch {
    return { ok: false };
  } finally {
    clearTimeout(timer);
  }
}

async function updateBadge(state) {
  if (!chrome?.action?.setBadgeText) return;
  try {
    if (!state.enabled) {
      await chrome.action.setBadgeText({ text: "OFF" });
      await chrome.action.setBadgeBackgroundColor?.({ color: "#4E4640" });
      await chrome.action.setBadgeTextColor?.({ color: "#F3EBE2" });
    } else {
      await chrome.action.setBadgeText({ text: "" });
    }
  } catch {
    // Ignore transient badge errors
  }
}

async function syncAlarms(state) {
  if (!chrome?.alarms) return;
  try {
    const needsTimeAlarm = state.rhythm.enabled && state.rhythm.mode !== "system";
    if (needsTimeAlarm) {
      const existing = await chrome.alarms.get(ALARM_RHYTHM);
      if (!existing) {
        await chrome.alarms.create(ALARM_RHYTHM, { periodInMinutes: 1 });
      }
    } else {
      await chrome.alarms.clear(ALARM_RHYTHM);
    }

    if (state.enabled && state.tools.eyeBreakReminder) {
      const period = Math.max(5, Math.min(60, state.tools.eyeBreakIntervalMin || 20));
      const existingBreak = await chrome.alarms.get(ALARM_EYE_BREAK);
      if (!existingBreak || existingBreak.periodInMinutes !== period) {
        await chrome.alarms.clear(ALARM_EYE_BREAK);
        await chrome.alarms.create(ALARM_EYE_BREAK, { periodInMinutes: period });
      }
    } else {
      await chrome.alarms.clear(ALARM_EYE_BREAK);
    }
  } catch {
    // Ignore alarm lifecycle errors
  }
}

async function evaluateAndSync({ forceBroadcast = false } = {}) {
  try {
    const state = await loadState();
    await syncAlarms(state);
    await updateBadge(state);

    const timeRhythm = state.rhythm.enabled && state.rhythm.mode !== "system";
    const isNight = timeRhythm ? isRhythmNightActive(state.rhythm, new Date()) : null;
    const changed = timeRhythm && (lastRhythmNight === null || lastRhythmNight !== isNight);
    lastRhythmNight = isNight;

    if (forceBroadcast || changed) {
      await broadcastStateToTabs(state, MSG_TYPES.MELLOW_APPLY);
    }
  } catch {
    // Resilient service worker
  }
}

async function sendToActiveHttpTab(payload) {
  try {
    const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    const tab = tabs?.[0];
    if (tab?.id && /^https?:\/\//i.test(tab.url || "")) {
      await chrome.tabs.sendMessage(tab.id, payload).catch(() => {});
    }
  } catch {
    // Ignore when no active HTTP tab
  }
}

async function triggerEyeBreak() {
  try {
    const state = await loadState();
    if (!state.enabled) return;
    await sendToActiveHttpTab({
      type: MSG_TYPES.MELLOW_EYE_BREAK,
      language: state.options.language,
    });
  } catch {
    // Ignore
  }
}

async function handleCommand(command) {
  try {
    const state = await loadState();
    if (command === "toggle-mellow") {
      state.enabled = !state.enabled;
    } else if (command === "cycle-scene") {
      state.enabled = true;
      state.rhythm.enabled = false;
      const curIdx = SCENE_CYCLE.indexOf(state.profile.scene);
      const nextName = SCENE_CYCLE[(curIdx + 1) % SCENE_CYCLE.length];
      const keepTheme = state.profile.darkTheme || "charcoal";
      const keepEngine = state.profile.darkEngine || "smart";
      const keepForce = Boolean(state.profile.forceDarkOnNative);
      state.profile = {
        ...SCENE_PRESETS[nextName],
        darkTheme: keepTheme,
        darkEngine: keepEngine,
        forceDarkOnNative: keepForce,
      };
    } else if (command === "toggle-midnight") {
      state.enabled = true;
      state.rhythm.enabled = false;
      const keepTheme = state.profile.darkTheme || "charcoal";
      const keepEngine = state.profile.darkEngine || "smart";
      const keepForce = Boolean(state.profile.forceDarkOnNative);
      const next = state.profile.darkMode ? SCENE_PRESETS.paper : SCENE_PRESETS.midnight;
      state.profile = {
        ...next,
        darkTheme: keepTheme,
        darkEngine: keepEngine,
        forceDarkOnNative: keepForce,
      };
    } else if (command === "toggle-spotlight") {
      state.enabled = true;
      state.tools.readingSpotlight = !state.tools.readingSpotlight;
    } else {
      return;
    }
    const saved = await saveState(state);
    await updateBadge(saved);
    await sendToActiveHttpTab({
      type: MSG_TYPES.MELLOW_TOAST,
      toast: {
        kind: command,
        enabled: saved.enabled,
        scene: saved.profile.scene,
        darkMode: saved.profile.darkMode,
        darkTheme: saved.profile.darkTheme,
        spotlight: saved.tools.readingSpotlight,
        language: saved.options.language,
      },
    });
  } catch {
    // Resilient command handler
  }
}

async function onInstalledInit() {
  try {
    const existing = await chrome.storage.local.get(STORAGE_KEY);
    if (!existing?.[STORAGE_KEY]) {
      await saveState(DEFAULT_STATE);
    } else {
      await saveState(sanitizeState(existing[STORAGE_KEY]));
    }
  } catch {
    // Fallback
  }
  await evaluateAndSync({ forceBroadcast: true });
}

if (typeof chrome !== "undefined" && chrome.runtime) {
  chrome.runtime.onInstalled?.addListener(() => {
    onInstalledInit();
  });

  chrome.runtime.onStartup?.addListener(() => {
    evaluateAndSync({ forceBroadcast: true });
  });

  chrome.commands?.onCommand?.addListener((command) => {
    handleCommand(command);
  });

  chrome.alarms?.onAlarm?.addListener((alarm) => {
    if (!alarm) return;
    if (alarm.name === ALARM_RHYTHM) {
      evaluateAndSync({ forceBroadcast: false });
    } else if (alarm.name === ALARM_EYE_BREAK) {
      triggerEyeBreak();
    }
  });

  // Note: content scripts listen to chrome.storage.onChanged directly, so no redundant broadcastStateToTabs here.
  chrome.storage?.onChanged?.addListener((changes, areaName) => {
    if (areaName !== "local" || !changes?.[STORAGE_KEY]) return;
    const next = sanitizeState(changes[STORAGE_KEY].newValue);
    const timeRhythm = next.rhythm.enabled && next.rhythm.mode !== "system";
    lastRhythmNight = timeRhythm ? isRhythmNightActive(next.rhythm, new Date()) : null;
    syncAlarms(next).catch(() => {});
    updateBadge(next).catch(() => {});
  });

  chrome.runtime.onMessage?.addListener((msg, _sender, sendResponse) => {
    if (!msg || typeof msg !== "object") return false;
    if (msg.type === MSG_TYPES.MELLOW_PING) {
      sendResponse({ ok: true });
      return false;
    }
    if (msg.type === MSG_TYPES.MELLOW_FETCH_CSS) {
      fetchExternalStylesheet(msg.url).then((res) => {
        try { sendResponse(res); } catch {}
      });
      return true;
    }
    if (msg.type === MSG_TYPES.MELLOW_EYE_BREAK) {
      triggerEyeBreak().then(() => {
        try { sendResponse({ ok: true }); } catch {}
      });
      return true;
    }
    if (msg.type === MSG_TYPES.MELLOW_STATE_UPDATED || msg.type === MSG_TYPES.MELLOW_APPLY) {
      evaluateAndSync({ forceBroadcast: true }).then(() => {
        try { sendResponse({ ok: true }); } catch {}
      });
      return true;
    }
    return false;
  });
}
