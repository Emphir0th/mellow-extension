import { DEFAULT_STATE, STORAGE_KEY } from "../shared/constants.js";
import { sanitizeState } from "../shared/engine_math.js";
import { resolveLanguage, t } from "../shared/i18n.js";
import { loadState, saveState } from "../shared/storage.js";

let state = sanitizeState(DEFAULT_STATE);
let lang = "en";
let toastTimer = null;

const els = {
  toast: document.getElementById("opt-toast"),
  lang: document.getElementById("opt-lang"),
  smooth: document.getElementById("opt-smooth"),
  antiflash: document.getElementById("opt-antiflash"),
  exportBtn: document.getElementById("opt-export"),
  importBtn: document.getElementById("opt-import"),
  resetBtn: document.getElementById("opt-reset"),
  fileInput: document.getElementById("opt-file-input"),
};

function showToast(key) {
  els.toast.textContent = t(lang, key);
  els.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { els.toast.hidden = true; }, 2200);
}

function render() {
  lang = resolveLanguage(state.options.language);
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach((n) => {
    const k = n.getAttribute("data-i18n");
    if (k) n.textContent = t(lang, k);
  });
  els.lang.value = state.options.language;
  els.smooth.checked = Boolean(state.options.smoothTransitions);
  els.antiflash.checked = Boolean(state.options.antiFlashShield);
}

async function persist(toastKey = "optionsSavedToast") {
  state = await saveState(state);
  render();
  showToast(toastKey);
}

async function init() {
  state = await loadState();
  render();

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes[STORAGE_KEY]) return;
    state = sanitizeState(changes[STORAGE_KEY].newValue);
    render();
  });

  for (const [input, key] of [
    [els.lang, "language"],
    [els.smooth, "smoothTransitions"],
    [els.antiflash, "antiFlashShield"],
  ]) {
    input.addEventListener("change", async () => {
      const value = input === els.lang ? input.value : input.checked;
      try {
        await navigator.locks.request(STORAGE_KEY, async () => {
          const record = await chrome.storage.local.get(STORAGE_KEY);
          const latest = sanitizeState(record[STORAGE_KEY]);
          latest.options[key] = value;
          await saveState(latest);
        });
        showToast("optionsSavedToast");
      } catch {
        render();
        showToast("optionsSaveError");
      }
    });
  }

  els.exportBtn.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "mellow-settings-backup.json";
    a.click();
    URL.revokeObjectURL(url);
    showToast("optionsExportedToast");
  });

  els.importBtn.addEventListener("click", () => els.fileInput.click());
  els.fileInput.addEventListener("change", async () => {
    const file = els.fileInput.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      state = sanitizeState(parsed);
      await persist("optionsImportedToast");
    } catch {
      showToast("optionsImportErrToast");
    } finally {
      els.fileInput.value = "";
    }
  });

  els.resetBtn.addEventListener("click", async () => {
    state = sanitizeState(DEFAULT_STATE);
    await persist("optionsResetToast");
  });
}

init();
