import { MSG_TYPES, STORAGE_KEY } from "./constants.js";
import { sanitizeState } from "./engine_math.js";

function hasLocal() {
  return typeof chrome !== "undefined" && Boolean(chrome?.storage?.local?.get);
}

export async function loadState() {
  if (!hasLocal()) return sanitizeState(null);
  try {
    const res = await chrome.storage.local.get(STORAGE_KEY);
    return sanitizeState(res?.[STORAGE_KEY]);
  } catch {
    return sanitizeState(null);
  }
}

export async function saveState(nextState) {
  const clean = sanitizeState(nextState);
  if (hasLocal()) {
    await chrome.storage.local.set({ [STORAGE_KEY]: clean });
  }
  return clean;
}

export async function broadcastStateToTabs(state, type = MSG_TYPES.MELLOW_APPLY) {
  if (typeof chrome === "undefined" || !chrome?.tabs?.query) return;
  const clean = sanitizeState(state);
  try {
    const tabs = await chrome.tabs.query({ url: ["http://*/*", "https://*/*"] });
    if (!Array.isArray(tabs)) return;
    await Promise.allSettled(
      tabs.map((tab) => {
        if (typeof tab?.id !== "number") return Promise.resolve();
        return chrome.tabs.sendMessage(tab.id, { type, state: clean }).catch(() => {});
      })
    );
  } catch {
    // Ignore restricted contexts
  }
}
