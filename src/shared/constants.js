export const STORAGE_KEY = "mellow_state_v1";
export const SCHEMA_VERSION = 4;
export const ALARM_RHYTHM = "mellow_rhythm_tick";
export const ALARM_EYE_BREAK = "mellow_eye_break";

export const DARK_THEMES = Object.freeze(["charcoal", "graphite", "oled", "slate"]);
export const DARK_ENGINES = Object.freeze(["smart", "filter"]);

// Single configuration point for post-validation release links.
// Leave empty during local testing so no dead links are shown.
export const SUPPORT_LINKS = Object.freeze({
  kofi: "",
  afdian: "",
  chromeStore: "",
});

export const SCENE_PRESETS = Object.freeze({
  original: Object.freeze({
    scene: "original",
    brightness: 100,
    warmth: 0,
    darkMode: false,
    darkTheme: "charcoal",
    darkEngine: "smart",
    forceDarkOnNative: false,
    contrast: 0,
    grayscale: 0,
    paperTone: 0,
    paperGrain: false,
    softMedia: null,
    mediaDimLevel: null,
  }),
  paper: Object.freeze({
    scene: "paper",
    brightness: 98,
    warmth: 24,
    darkMode: false,
    darkTheme: "charcoal",
    darkEngine: "smart",
    forceDarkOnNative: false,
    contrast: 0,
    grayscale: 0,
    paperTone: 0.65,
    paperGrain: false,
    softMedia: null,
    mediaDimLevel: null,
  }),
  dusk: Object.freeze({
    scene: "dusk",
    brightness: 88,
    warmth: 58,
    darkMode: false,
    darkTheme: "charcoal",
    darkEngine: "smart",
    forceDarkOnNative: false,
    contrast: 0,
    grayscale: 0,
    paperTone: 0.7,
    paperGrain: false,
    softMedia: null,
    mediaDimLevel: null,
  }),
  midnight: Object.freeze({
    scene: "midnight",
    brightness: 100,
    warmth: 0,
    darkMode: true,
    darkTheme: "charcoal",
    darkEngine: "smart",
    forceDarkOnNative: false,
    contrast: 0,
    grayscale: 0,
    paperTone: 0,
    paperGrain: false,
    softMedia: null,
    mediaDimLevel: null,
  }),
  focus: Object.freeze({
    scene: "focus",
    brightness: 90,
    warmth: 22,
    darkMode: false,
    darkTheme: "charcoal",
    darkEngine: "smart",
    forceDarkOnNative: false,
    contrast: 2,
    grayscale: 36,
    paperTone: 0.6,
    paperGrain: false,
    softMedia: null,
    mediaDimLevel: null,
  }),
});

export const DEFAULT_PROFILE = Object.freeze({
  ...SCENE_PRESETS.paper,
});

export const DEFAULT_RHYTHM = Object.freeze({
  enabled: false,
  mode: "sunset", // "sunset" | "custom" | "system"
  startTime: "19:30",
  endTime: "07:00",
  dayScene: "original", // "original" | "paper"
  nightScene: "dusk", // "paper" | "dusk" | "midnight" | "focus"
});

export const DEFAULT_TOOLS = Object.freeze({
  paperInk: true, // Semantic true-color warm paper remapping on light pages (keeps photos vivid)
  softMedia: true, // Nonlinear Highlight Guard on dark mode media
  mediaDimLevel: 82, // 70..100% highlight ceiling for photos/videos in dark mode
  hoverRevealMedia: true, // Restore 100% media brightness after 250ms hover
  readingSpotlight: false,
  spotlightHeight: 220, // px height of clear reading band
  spotlightOpacity: 52, // 25..78% periphery dimming
  crispType: true,
  highLegibility: false,
  paperGrain: false, // optional subtle paper micro-texture
  eyeBreakReminder: false, // 20-20-20 gentle reminder
  eyeBreakIntervalMin: 20,
});

export const DEFAULT_OPTIONS = Object.freeze({
  language: "auto", // "auto" | "en" | "zh-CN"
  smoothTransitions: true,
  antiFlashShield: true,
});

export const DEFAULT_STATE = Object.freeze({
  schemaVersion: SCHEMA_VERSION,
  enabled: true,
  profile: DEFAULT_PROFILE,
  recipes: Object.freeze([]),
  siteRules: Object.freeze({}),
  rhythm: DEFAULT_RHYTHM,
  tools: DEFAULT_TOOLS,
  options: DEFAULT_OPTIONS,
});

export const MSG_TYPES = Object.freeze({
  MELLOW_PREVIEW: "MELLOW_PREVIEW",
  MELLOW_APPLY: "MELLOW_APPLY",
  MELLOW_PING: "MELLOW_PING",
  MELLOW_GET_PAGE_STATUS: "MELLOW_GET_PAGE_STATUS",
  MELLOW_TOAST: "MELLOW_TOAST",
  MELLOW_EYE_BREAK: "MELLOW_EYE_BREAK",
  MELLOW_STATE_UPDATED: "MELLOW_STATE_UPDATED",
  MELLOW_FETCH_CSS: "MELLOW_FETCH_CSS",
});
