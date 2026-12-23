/* Mellow v1.5.6 — Dynamic CSS Perceptual Surface Engine (Dark Mode + True-Color Paper Ink)
 * - Dark mode: Perceptual HSL remapping with RGB chroma neutral guard (Charcoal/Graphite/OLED/Slate)
 * - Paper Ink mode: Remaps glaring white surfaces to archival warm paper & boosts faint gray text to WCAG AA
 *   while leaving photos, videos, charts, and brand colors 100% crisp and un-yellowed
 * - Modern CSS colors: hex, rgb/rgba, hsl/hsla, oklch, oklab, color-mix(), named colors
 * - Preserves url(...) inside background shorthands while remapping fallback colors
 * - Supports Document, Open Shadow DOM (recursive), and lightweight Same-Origin <iframe>
 * - 100% CSP-safe via Constructable CSSStyleSheet & adoptedStyleSheets (0ms zero-residue disable)
 */
(function () {
  "use strict";

  const PALETTES = {
    charcoal: {
      bgBase: [30, 0.05, 0.098],
      bgMax: 0.22,
      bgLiftDark: 0.145,
      fgPrimary: [34, 0.16, 0.89],
      fgMinL: 0.56,
      borderMin: 0.175,
      borderMax: 0.255,
      tintH: 32,
      tintS: 0.07,
      tokens: {
        bg1: "#1a1918",
        bg2: "#22201e",
        bg3: "#2c2926",
        fg1: "#e8e3dc",
        fg2: "#a39b91",
        border: "#2e2b28",
        link: "#6cb4ee",
        linkV: "#b999df",
      },
    },
    graphite: {
      bgBase: [204, 0.06, 0.10],
      bgMax: 0.22,
      bgLiftDark: 0.145,
      fgPrimary: [36, 0.08, 0.885],
      fgMinL: 0.56,
      borderMin: 0.175,
      borderMax: 0.255,
      tintH: 206,
      tintS: 0.06,
      tokens: {
        bg1: "#181a1b",
        bg2: "#202325",
        bg3: "#2a2e31",
        fg1: "#e4e2df",
        fg2: "#9c9a97",
        border: "#2c3034",
        link: "#56a8f5",
        linkV: "#b494dc",
      },
    },
    oled: {
      bgBase: [240, 0.08, 0.038],
      bgMax: 0.17,
      bgLiftDark: 0.115,
      fgPrimary: [36, 0.1, 0.90],
      fgMinL: 0.55,
      borderMin: 0.145,
      borderMax: 0.22,
      tintH: 240,
      tintS: 0.05,
      tokens: {
        bg1: "#09090b",
        bg2: "#131316",
        bg3: "#1e1e22",
        fg1: "#eceae6",
        fg2: "#9c9993",
        border: "#242429",
        link: "#6cb4ee",
        linkV: "#b999df",
      },
    },
    slate: {
      bgBase: [218, 0.26, 0.105],
      bgMax: 0.235,
      bgLiftDark: 0.155,
      fgPrimary: [214, 0.32, 0.90],
      fgMinL: 0.58,
      borderMin: 0.195,
      borderMax: 0.28,
      tintH: 218,
      tintS: 0.22,
      tokens: {
        bg1: "#141922",
        bg2: "#1c2330",
        bg3: "#252f40",
        fg1: "#e5ecf5",
        fg2: "#97a5ba",
        border: "#2b3547",
        link: "#78b7f5",
        linkV: "#c2a5e0",
      },
    },
  };

  const NAMED_COLORS = {
    black: [0, 0, 0, 1],
    white: [255, 255, 255, 1],
    snow: [255, 250, 250, 1],
    ghostwhite: [248, 248, 255, 1],
    whitesmoke: [245, 245, 245, 1],
    gainsboro: [220, 220, 220, 1],
    lightgray: [211, 211, 211, 1],
    lightgrey: [211, 211, 211, 1],
    silver: [192, 192, 192, 1],
    darkgray: [169, 169, 169, 1],
    darkgrey: [169, 169, 169, 1],
    gray: [128, 128, 128, 1],
    grey: [128, 128, 128, 1],
    dimgray: [105, 105, 105, 1],
    dimgrey: [105, 105, 105, 1],
    slategray: [112, 128, 144, 1],
    lightslategray: [119, 136, 153, 1],
    darkslategray: [47, 79, 79, 1],
    ivory: [255, 255, 240, 1],
    beige: [245, 245, 220, 1],
    linen: [250, 240, 230, 1],
    aliceblue: [240, 248, 255, 1],
    azure: [240, 255, 255, 1],
    mintcream: [245, 255, 250, 1],
    seashell: [255, 245, 238, 1],
    oldlace: [253, 245, 230, 1],
    floralwhite: [255, 250, 240, 1],
    cornsilk: [255, 248, 220, 1],
    lavender: [230, 230, 250, 1],
    antiquewhite: [250, 235, 215, 1],
    honeydew: [240, 255, 240, 1],
    red: [255, 0, 0, 1],
    blue: [0, 0, 255, 1],
    navy: [0, 0, 128, 1],
    darkblue: [0, 0, 139, 1],
    green: [0, 128, 0, 1],
    darkgreen: [0, 100, 0, 1],
    purple: [128, 0, 128, 1],
    maroon: [128, 0, 0, 1],
    teal: [0, 128, 128, 1],
  };

  const COLOR_TOKEN_RE =
    /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})\b|rgba?\([^)]+\)|hsla?\([^)]+\)|oklch\([^)]+\)|oklab\([^)]+\)|\b(?:black|white|snow|ghostwhite|whitesmoke|gainsboro|lightgr[ae]y|silver|darkgr[ae]y|gr[ae]y|dimgr[ae]y|slategray|lightslategray|darkslategray|ivory|beige|linen|aliceblue|azure|mintcream|seashell|oldlace|floralwhite|cornsilk|lavender|antiquewhite|honeydew|red|blue|navy|darkblue|green|darkgreen|purple|maroon|teal)\b/gi;

  const URL_TOKEN_RE = /url\(\s*(?:"(?:\\.|[^"])*"|'(?:\\.|[^'])*'|[^)]*)\s*\)/gi;

  const BG_PROPS = new Set(["background", "background-color", "background-image"]);
  const FG_PROPS = new Set(["color", "caret-color", "-webkit-text-fill-color", "text-decoration-color", "fill", "stroke"]);
  const BORDER_PROPS = new Set([
    "border",
    "border-color",
    "border-top",
    "border-right",
    "border-bottom",
    "border-left",
    "border-top-color",
    "border-right-color",
    "border-bottom-color",
    "border-left-color",
    "border-inline",
    "border-inline-color",
    "border-inline-start",
    "border-inline-end",
    "border-inline-start-color",
    "border-inline-end-color",
    "border-block",
    "border-block-color",
    "border-block-start",
    "border-block-end",
    "border-block-start-color",
    "border-block-end-color",
    "outline",
    "outline-color",
    "column-rule-color",
  ]);
  const SHADOW_PROPS = new Set(["box-shadow", "text-shadow"]);
  const SKIP_WALK_TAGS = new Set(["SCRIPT", "STYLE", "LINK", "META", "IMG", "VIDEO", "AUDIO", "PATH", "CIRCLE", "RECT", "LINE", "POLYGON", "G", "BR", "HR"]);

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function rgbToHsl(r, g, b) {
    const rn = r / 255;
    const gn = g / 255;
    const bn = b / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    const l = (max + min) / 2;
    let h = 0;
    let s = 0;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
      else if (max === gn) h = (bn - rn) / d + 2;
      else h = (rn - gn) / d + 4;
      h *= 60;
    }
    return [h, s, l];
  }

  function hslToRgb(h, s, l) {
    const hn = ((h % 360) + 360) % 360;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
    const m = l - c / 2;
    let r = 0;
    let g = 0;
    let b = 0;
    if (hn < 60) [r, g, b] = [c, x, 0];
    else if (hn < 120) [r, g, b] = [x, c, 0];
    else if (hn < 180) [r, g, b] = [0, c, x];
    else if (hn < 240) [r, g, b] = [0, x, c];
    else if (hn < 300) [r, g, b] = [x, 0, c];
    else [r, g, b] = [c, 0, x];
    return [
      Math.round(clamp((r + m) * 255, 0, 255)),
      Math.round(clamp((g + m) * 255, 0, 255)),
      Math.round(clamp((b + m) * 255, 0, 255)),
    ];
  }

  function linearToSrgbByte(c) {
    const clamped = clamp(c, 0, 1);
    const s = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
    return Math.round(clamp(s * 255, 0, 255));
  }

  function oklabToRgb(L, a, b) {
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.2914855480 * b;

    const l = l_ * l_ * l_;
    const m = m_ * m_ * m_;
    const s = s_ * s_ * s_;

    const rLin = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
    const gLin = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
    const bLin = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;

    return [linearToSrgbByte(rLin), linearToSrgbByte(gLin), linearToSrgbByte(bLin)];
  }

  function parseAlpha(tok) {
    if (tok === undefined || tok === null || tok === "") return 1;
    const s = String(tok).trim();
    if (s === "none") return 0;
    if (s.endsWith("%")) return clamp(parseFloat(s) / 100, 0, 1);
    const n = parseFloat(s);
    return Number.isFinite(n) ? clamp(n, 0, 1) : 1;
  }

  function parseChannel(tok) {
    const s = String(tok).trim();
    if (s === "none") return 0;
    if (s.endsWith("%")) return clamp((parseFloat(s) / 100) * 255, 0, 255);
    return clamp(parseFloat(s), 0, 255);
  }

  function parseAngleDeg(tok) {
    const s = String(tok).trim();
    if (s === "none") return 0;
    let h = parseFloat(s);
    if (!Number.isFinite(h)) return NaN;
    if (s.endsWith("turn")) h *= 360;
    else if (s.endsWith("rad")) h = (h * 180) / Math.PI;
    else if (s.endsWith("grad")) h *= 0.9;
    return h;
  }

  function splitTopLevelCommas(str) {
    const out = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i < str.length; i += 1) {
      const ch = str[i];
      if (ch === "(") depth += 1;
      else if (ch === ")") depth = Math.max(0, depth - 1);
      else if (ch === "," && depth === 0) {
        out.push(str.slice(start, i).trim());
        start = i + 1;
      }
    }
    out.push(str.slice(start).trim());
    return out;
  }

  function parseColorMixArg(argStr) {
    const s = argStr.trim();
    if (!s) return null;
    // Match optional percentage at start or end outside parens
    let pct = null;
    let colorPart = s;
    const endPct = s.match(/^(.*?)\s+([\d.]+)%\s*$/);
    const startPct = s.match(/^([\d.]+)%\s+(.+)$/);
    if (endPct && !endPct[1].endsWith("(")) {
      colorPart = endPct[1].trim();
      pct = parseFloat(endPct[2]);
    } else if (startPct) {
      pct = parseFloat(startPct[1]);
      colorPart = startPct[2].trim();
    }
    const rgba = colorPart.toLowerCase() === "transparent"
      ? { r: 0, g: 0, b: 0, a: 0 }
      : parseColorToken(colorPart);
    if (!rgba) return null;
    return { rgba, pct };
  }

  function parseColorMix(token) {
    const low = token.trim();
    const open = low.indexOf("(");
    const close = low.lastIndexOf(")");
    if (open < 0 || close <= open) return null;
    const inner = low.slice(open + 1, close).trim();
    if (/var\(|calc\(|currentcolor/i.test(inner)) return null;
    const args = splitTopLevelCommas(inner);
    let c1Arg = null;
    let c2Arg = null;
    if (args.length === 3 && /^in\s+/i.test(args[0])) {
      c1Arg = args[1];
      c2Arg = args[2];
    } else if (args.length === 2) {
      // Chromium CSSOM omits default "in oklab," when serializing color-mix()
      c1Arg = args[0];
      c2Arg = args[1];
    } else {
      return null;
    }

    const c1 = parseColorMixArg(c1Arg);
    const c2 = parseColorMixArg(c2Arg);
    if (!c1 || !c2) return null;

    let p1 = c1.pct;
    let p2 = c2.pct;
    if (p1 === null && p2 === null) {
      p1 = 50;
      p2 = 50;
    } else if (p1 === null) {
      p1 = 100 - p2;
    } else if (p2 === null) {
      p2 = 100 - p1;
    }
    const sum = p1 + p2;
    if (sum <= 0) return null;
    let alphaMult = 1;
    let w1 = p1 / sum;
    let w2 = p2 / sum;
    if (sum < 100) {
      alphaMult = sum / 100;
    }

    const a1 = c1.rgba.a * w1;
    const a2 = c2.rgba.a * w2;
    const outA = clamp((a1 + a2) * alphaMult, 0, 1);
    if (outA < 0.005) return { r: 0, g: 0, b: 0, a: 0 };
    const denom = a1 + a2;
    const r = Math.round(clamp((c1.rgba.r * a1 + c2.rgba.r * a2) / denom, 0, 255));
    const g = Math.round(clamp((c1.rgba.g * a1 + c2.rgba.g * a2) / denom, 0, 255));
    const b = Math.round(clamp((c1.rgba.b * a1 + c2.rgba.b * a2) / denom, 0, 255));
    return { r, g, b, a: outA };
  }

  function parseColorToken(token) {
    if (!token) return null;
    const low = token.trim().toLowerCase();
    if (NAMED_COLORS[low]) {
      const c = NAMED_COLORS[low];
      return { r: c[0], g: c[1], b: c[2], a: c[3] };
    }
    if (low.startsWith("color-mix(")) {
      return parseColorMix(low);
    }
    if (low[0] === "#") {
      const hex = low.slice(1);
      if (hex.length === 3 || hex.length === 4) {
        const r = parseInt(hex[0] + hex[0], 16);
        const g = parseInt(hex[1] + hex[1], 16);
        const b = parseInt(hex[2] + hex[2], 16);
        const a = hex.length === 4 ? parseInt(hex[3] + hex[3], 16) / 255 : 1;
        return { r, g, b, a };
      }
      if (hex.length === 6 || hex.length === 8) {
        const r = parseInt(hex.slice(0, 2), 16);
        const g = parseInt(hex.slice(2, 4), 16);
        const b = parseInt(hex.slice(4, 6), 16);
        const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
        return { r, g, b, a };
      }
      return null;
    }
    if (low.startsWith("rgb")) {
      const inner = low.slice(low.indexOf("(") + 1, low.lastIndexOf(")")).trim();
      if (inner.includes("var(") || inner.includes("calc(")) return null;
      const parts = inner.includes(",")
        ? inner.split(",").map((p) => p.trim())
        : inner.replace(/\s*\/\s*/, " ").split(/\s+/);
      if (parts.length < 3) return null;
      const r = parseChannel(parts[0]);
      const g = parseChannel(parts[1]);
      const b = parseChannel(parts[2]);
      const a = parts.length >= 4 ? parseAlpha(parts[3]) : 1;
      if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) return null;
      return { r, g, b, a };
    }
    if (low.startsWith("hsl")) {
      const inner = low.slice(low.indexOf("(") + 1, low.lastIndexOf(")")).trim();
      if (inner.includes("var(") || inner.includes("calc(")) return null;
      const parts = inner.includes(",")
        ? inner.split(",").map((p) => p.trim())
        : inner.replace(/\s*\/\s*/, " ").split(/\s+/);
      if (parts.length < 3) return null;
      const h = parseAngleDeg(parts[0]);
      const s = parts[1] === "none" ? 0 : clamp(parseFloat(parts[1]) / 100, 0, 1);
      const l = parts[2] === "none" ? 0 : clamp(parseFloat(parts[2]) / 100, 0, 1);
      const a = parts.length >= 4 ? parseAlpha(parts[3]) : 1;
      if (!Number.isFinite(h) || !Number.isFinite(s) || !Number.isFinite(l)) return null;
      const [r, g, b] = hslToRgb(h, s, l);
      return { r, g, b, a };
    }
    if (low.startsWith("oklab(")) {
      const inner = low.slice(low.indexOf("(") + 1, low.lastIndexOf(")")).trim();
      if (inner.includes("var(") || inner.includes("calc(") || inner.startsWith("from ")) return null;
      const parts = inner.replace(/\s*\/\s*/, " ").split(/\s+/);
      if (parts.length < 3) return null;
      const L = parts[0] === "none" ? 0 : parts[0].endsWith("%") ? clamp(parseFloat(parts[0]) / 100, 0, 1) : clamp(parseFloat(parts[0]), 0, 1);
      const aVal = parts[1] === "none" ? 0 : parts[1].endsWith("%") ? (parseFloat(parts[1]) / 100) * 0.4 : parseFloat(parts[1]);
      const bVal = parts[2] === "none" ? 0 : parts[2].endsWith("%") ? (parseFloat(parts[2]) / 100) * 0.4 : parseFloat(parts[2]);
      const alpha = parts.length >= 4 ? parseAlpha(parts[3]) : 1;
      if (!Number.isFinite(L) || !Number.isFinite(aVal) || !Number.isFinite(bVal)) return null;
      const [r, g, b] = oklabToRgb(L, aVal, bVal);
      return { r, g, b, a: alpha };
    }
    if (low.startsWith("oklch(")) {
      const inner = low.slice(low.indexOf("(") + 1, low.lastIndexOf(")")).trim();
      if (inner.includes("var(") || inner.includes("calc(") || inner.startsWith("from ")) return null;
      const parts = inner.replace(/\s*\/\s*/, " ").split(/\s+/);
      if (parts.length < 3) return null;
      const L = parts[0] === "none" ? 0 : parts[0].endsWith("%") ? clamp(parseFloat(parts[0]) / 100, 0, 1) : clamp(parseFloat(parts[0]), 0, 1);
      const C = parts[1] === "none" ? 0 : parts[1].endsWith("%") ? (parseFloat(parts[1]) / 100) * 0.4 : parseFloat(parts[1]);
      const Hdeg = parseAngleDeg(parts[2]);
      const alpha = parts.length >= 4 ? parseAlpha(parts[3]) : 1;
      if (!Number.isFinite(L) || !Number.isFinite(C) || !Number.isFinite(Hdeg)) return null;
      const hRad = (Hdeg * Math.PI) / 180;
      const [r, g, b] = oklabToRgb(L, C * Math.cos(hRad), C * Math.sin(hRad));
      return { r, g, b, a: alpha };
    }
    return null;
  }

  function formatRgb(r, g, b, a) {
    if (a >= 0.995) return `rgb(${r}, ${g}, ${b})`;
    return `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(3))})`;
  }

  const paperPaletteCache = new Map();

  function parsePaperSpec(paletteName) {
    if (typeof paletteName !== "string" || !paletteName.startsWith("paper:")) return null;
    const rawLevel = Number(paletteName.slice(6));
    if (!Number.isFinite(rawLevel) || rawLevel <= 0) return null;
    const level = clamp(Math.round(rawLevel), 1, 20);
    if (paperPaletteCache.has(level)) return paperPaletteCache.get(level);
    const strength = level / 20;
    const h = 38 - strength * 4;
    const s = clamp(0.38 + strength * 0.34, 0.36, 0.72);
    const bgL = clamp(0.952 - strength * 0.085, 0.845, 0.952);
    const [r1, g1, b1] = hslToRgb(h, s, bgL);
    const [r2, g2, b2] = hslToRgb(h, s * 0.86, clamp(bgL - 0.028, 0.80, 0.93));
    const [rb, gb, bb] = hslToRgb(h, s * 0.68, clamp(bgL - 0.11, 0.70, 0.84));
    const pal = {
      level,
      strength,
      h,
      s,
      bgL,
      tokens: {
        bg1: formatRgb(r1, g1, b1, 1),
        bg2: formatRgb(r2, g2, b2, 1),
        fg1: "rgb(42, 38, 34)",
        fg2: "rgb(104, 96, 88)",
        border: formatRgb(rb, gb, bb, 1),
      },
    };
    paperPaletteCache.set(level, pal);
    return pal;
  }

  function transformRgbaPaper(rgba, role, paperPal) {
    const [h, s, l] = rgbToHsl(rgba.r, rgba.g, rgba.b);
    const chroma = Math.max(rgba.r, rgba.g, rgba.b) - Math.min(rgba.r, rgba.g, rgba.b);
    const isNeutral = chroma < 38 || s < 0.2;
    const isNeutralBorder = chroma < 44 || s < 0.25;

    if (role === "bg") {
      if (isNeutral) {
        if (l < 0.76) return null; // Preserve dark headers, black CTA buttons, code blocks
        let outL = paperPal.bgL;
        let outS = paperPal.s;
        if (l < 0.985) {
          const depth = clamp((0.985 - l) / 0.225, 0, 1);
          outL = clamp(paperPal.bgL - 0.015 - depth * 0.068, 0.76, paperPal.bgL - 0.012);
          outS = paperPal.s * 0.86;
        }
        const [r, g, b] = hslToRgb(paperPal.h, outS, outL);
        return formatRgb(r, g, b, rgba.a);
      }
      // Gently soften ultra-bright pale tinted surfaces (e.g. pale ice-blue cards) without destroying hue
      if (l >= 0.93) {
        const outL = clamp(Math.min(l - 0.032, paperPal.bgL + 0.005), 0.84, 0.93);
        const outS = clamp(s * 0.78, 0.08, 0.48);
        const [r, g, b] = hslToRgb(h, outS, outL);
        return formatRgb(r, g, b, rgba.a);
      }
      return null; // Keep colored brand surfaces & buttons 100% intact
    }

    if (role === "fg") {
      if (!isNeutral) return null; // Keep brand/link/syntax colors 100% intact
      if (l > 0.68) return null; // Never darken white text inside dark/colored buttons
      if (l <= 0.14) {
        // Soft deep charcoal ink (13:1+ contrast, removes stark pure-black glare)
        return formatRgb(42, 38, 34, rgba.a);
      }
      // Warm-shift neutral secondary text and boost washed-out grays to WCAG AA >= 4.5:1
      const outL = clamp(Math.min(l, 0.40), 0.16, 0.40);
      const [r, g, b] = hslToRgb(32, 0.09, outL);
      return formatRgb(r, g, b, rgba.a);
    }

    if (role === "border") {
      if (isNeutralBorder && l >= 0.72) {
        const outL = clamp(l - 0.075, 0.68, paperPal.bgL - 0.06);
        const [r, g, b] = hslToRgb(paperPal.h, paperPal.s * 0.68, outL);
        return formatRgb(r, g, b, rgba.a);
      }
      return null;
    }

    return null; // Preserve box-shadows untouched in daytime paper mode
  }

  function transformRgba(rgba, role, paletteName) {
    if (!rgba || rgba.a < 0.015) return null;
    const paperPal = parsePaperSpec(paletteName);
    if (paperPal) {
      return transformRgbaPaper(rgba, role, paperPal);
    }
    const pal = PALETTES[paletteName] || PALETTES.charcoal;
    const [h, s, l] = rgbToHsl(rgba.r, rgba.g, rgba.b);
    const chroma = Math.max(rgba.r, rgba.g, rgba.b) - Math.min(rgba.r, rgba.g, rgba.b);
    const isNeutral = chroma < 38 || s < 0.2;
    const isNeutralBorder = chroma < 44 || s < 0.25;
    const baseL = pal.bgBase[2];

    let outH = h;
    let outS = s;
    let outL = l;

    if (role === "bg") {
      if (isNeutral) {
        outH = pal.tintH;
        outS = pal.tintS;
        if (l >= 0.48) {
          const t = clamp((1 - l) / 0.52, 0, 1);
          outL = baseL + Math.pow(t, 0.72) * (pal.bgMax - baseL);
        } else if (l >= 0.14) {
          outL = clamp(baseL + 0.06 + ((l - 0.14) / 0.34) * (pal.bgMax - baseL - 0.04), baseL + 0.05, pal.bgMax + 0.03);
        } else {
          outL = pal.bgLiftDark;
        }
      } else {
        if (l > 0.76) {
          outL = baseL + (1 - l) * 0.34 + 0.03;
          outS = Math.min(s, 0.45);
        } else if (l > 0.48) {
          outL = clamp(l * 0.72, 0.24, 0.46);
          outS = clamp(s, 0.32, 0.8);
        } else {
          outL = clamp(l, baseL + 0.04, 0.46);
        }
      }
    } else if (role === "fg") {
      if (isNeutral) {
        outH = pal.fgPrimary[0];
        outS = pal.fgPrimary[1];
        if (l <= 0.56) {
          const t = clamp(l / 0.56, 0, 1);
          outL = pal.fgPrimary[2] - Math.pow(t, 0.85) * (pal.fgPrimary[2] - pal.fgMinL);
        } else {
          outL = clamp(l, pal.fgMinL, pal.fgPrimary[2]);
        }
      } else {
        outS = clamp(s, 0.35, 0.86);
        if (l < 0.58) {
          outL = clamp(0.58 + (l / 0.58) * 0.14, 0.58, 0.73);
        } else {
          outL = clamp(l, 0.58, 0.78);
        }
      }
    } else if (role === "border") {
      if (isNeutralBorder) {
        outH = pal.tintH;
        outS = pal.tintS;
        if (l >= 0.42) {
          const t = clamp((1 - l) / 0.58, 0, 1);
          outL = pal.borderMin + Math.pow(t, 0.7) * (pal.borderMax - pal.borderMin);
        } else {
          outL = clamp(l, pal.borderMin, pal.borderMax);
        }
      } else {
        outL = clamp(l, 0.46, 0.62);
        outS = clamp(s, 0.35, 0.84);
      }
    } else if (role === "shadow") {
      if (isNeutralBorder && l > 0.52) {
        outH = pal.tintH;
        outS = pal.tintS;
        outL = pal.borderMin + 0.02;
      } else {
        return null;
      }
    }

    const [r, g, b] = hslToRgb(outH, outS, outL);
    return formatRgb(r, g, b, rgba.a);
  }

  function inferVarRole(varName, rgba) {
    const low = varName.toLowerCase();
    if (/border|divider|outline|stroke|line|ring|separator/.test(low)) return "border";
    if (/bg|background|surface|canvas|card|fill|backdrop|panel|modal|popover/.test(low)) return "bg";
    if (/text|fg|foreground|ink|font|heading|label|link|icon|placeholder|muted/.test(low)) return "fg";
    const [, , l] = rgbToHsl(rgba.r, rgba.g, rgba.b);
    if (l >= 0.82) return "bg";
    if (l <= 0.35) return "fg";
    return "border";
  }

  function replaceBalancedColorMix(input, role, paletteName) {
    const lower = input.toLowerCase();
    if (!lower.includes("color-mix(")) return { text: input, changed: false };
    let out = "";
    let idx = 0;
    let changed = false;
    while (idx < input.length) {
      const pos = lower.indexOf("color-mix(", idx);
      if (pos < 0) {
        out += input.slice(idx);
        break;
      }
      out += input.slice(idx, pos);
      let depth = 0;
      let end = pos;
      for (let i = pos; i < input.length; i += 1) {
        if (input[i] === "(") depth += 1;
        else if (input[i] === ")") {
          depth -= 1;
          if (depth === 0) {
            end = i + 1;
            break;
          }
        }
      }
      if (end <= pos) {
        out += input.slice(pos);
        break;
      }
      const expr = input.slice(pos, end);
      const parsed = parseColorMix(expr);
      const next = parsed ? transformRgba(parsed, role, paletteName) : null;
      if (next && next !== expr) {
        out += next;
        changed = true;
      } else {
        out += expr;
      }
      idx = end;
    }
    return { text: out, changed };
  }

  function transformCssValue(prop, rawValue, paletteName) {
    if (!rawValue || typeof rawValue !== "string") return null;
    if (prop === "background-image" && /url\(/i.test(rawValue) && !/gradient\(/i.test(rawValue)) {
      return null;
    }

    let role = null;
    if (prop.startsWith("--")) {
      const trimmed = rawValue.trim();
      const parsed = parseColorToken(trimmed);
      if (!parsed) return null;
      const inferred = inferVarRole(prop, parsed);
      return transformRgba(parsed, inferred, paletteName);
    } else if (BG_PROPS.has(prop)) {
      role = "bg";
    } else if (FG_PROPS.has(prop)) {
      role = "fg";
    } else if (BORDER_PROPS.has(prop)) {
      role = "border";
    } else if (SHADOW_PROPS.has(prop)) {
      role = "shadow";
    } else {
      return null;
    }

    // Preserve url(...) substrings untouched while remapping surrounding colors (e.g. background: #fff url(...) no-repeat)
    const maskedUrls = [];
    let working = rawValue;
    if (/url\(/i.test(working)) {
      working = working.replace(URL_TOKEN_RE, (m) => {
        const idx = maskedUrls.length;
        maskedUrls.push(m);
        return `\uE000${idx}\uE001`;
      });
    }

    let changed = false;
    const mixRes = replaceBalancedColorMix(working, role, paletteName);
    working = mixRes.text;
    if (mixRes.changed) changed = true;

    const replaced = working.replace(COLOR_TOKEN_RE, (match) => {
      const parsed = parseColorToken(match);
      if (!parsed) return match;
      const next = transformRgba(parsed, role, paletteName);
      if (next && next !== match) {
        changed = true;
        return next;
      }
      return match;
    });

    if (!changed) return null;
    if (maskedUrls.length === 0) return replaced;
    return replaced.replace(/\uE000(\d+)\uE001/g, (_m, i) => maskedUrls[Number(i)] || "");
  }

  function transformStyleDeclaration(styleDecl, paletteName, forceImportant) {
    if (!styleDecl || !styleDecl.length) return "";
    const out = [];
    for (let i = 0; i < styleDecl.length; i += 1) {
      const prop = styleDecl[i];
      if (!prop || prop.startsWith("--mellow-")) continue;
      if (
        !prop.startsWith("--") &&
        !BG_PROPS.has(prop) &&
        !FG_PROPS.has(prop) &&
        !BORDER_PROPS.has(prop) &&
        !SHADOW_PROPS.has(prop)
      ) {
        continue;
      }
      const val = styleDecl.getPropertyValue(prop);
      if (!val || val === "none" || val === "transparent" || val === "inherit" || val === "initial" || val === "currentcolor" || val === "unset") {
        continue;
      }
      const nextVal = transformCssValue(prop, val, paletteName);
      if (nextVal) {
        const prio = forceImportant || styleDecl.getPropertyPriority(prop) === "important" ? " !important" : "";
        out.push(`${prop}:${nextVal}${prio}`);
      }
    }
    return out.join(";");
  }

  function processRuleList(cssRules, paletteName, outChunks, startIndex = 0) {
    if (!cssRules) return;
    const len = cssRules.length;
    for (let i = startIndex; i < len; i += 1) {
      const rule = cssRules[i];
      if (!rule) continue;
      const type = rule.type;
      if (type === 1) {
        const sel = rule.selectorText;
        if (!sel || sel.includes("data-mellow-")) continue;
        const decl = transformStyleDeclaration(rule.style, paletteName, false);
        if (decl) {
          outChunks.push(`${sel}{${decl}}`);
        }
      } else if (type === 4 && rule.cssRules) {
        const mediaText = rule.conditionText || rule.media?.mediaText || "";
        if (/print/i.test(mediaText) && !/screen|all/i.test(mediaText)) continue;
        const inner = [];
        processRuleList(rule.cssRules, paletteName, inner, 0);
        if (inner.length) outChunks.push(`@media ${mediaText}{${inner.join("")}}`);
      } else if (type === 12 && rule.cssRules) {
        const inner = [];
        processRuleList(rule.cssRules, paletteName, inner, 0);
        if (inner.length) outChunks.push(`@supports ${rule.conditionText}{${inner.join("")}}`);
      } else if (rule.cssRules && rule.cssRules.length) {
        const inner = [];
        processRuleList(rule.cssRules, paletteName, inner, 0);
        if (inner.length) outChunks.push(inner.join(""));
      }
    }
  }

  function buildScopedBaselineCss(paletteName, kind) {
    const paperPal = parsePaperSpec(paletteName);
    if (paperPal) {
      const t = paperPal.tokens;
      if (kind === "iframe") {
        return `:root{background-color:${t.bg1};color:${t.fg1}}:where(body){background-color:${t.bg1};color:${t.fg1}}`;
      }
      return `:host{color:${t.fg1}}`;
    }
    const t = (PALETTES[paletteName] || PALETTES.charcoal).tokens;
    const common =
      `:where(svg):not([data-mellow-owned]){fill:currentColor}` +
      `:where(a){color:${t.link}}` +
      `:where(a:visited){color:${t.linkV}}` +
      `:where(table,pre,code,blockquote){background-color:${t.bg2};color:${t.fg1};border-color:${t.border}}` +
      `:where(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="image"]),textarea,select){background-color:${t.bg2};color:${t.fg1};border-color:${t.border}}` +
      `:where(input::placeholder,textarea::placeholder){color:${t.fg2};opacity:0.88}` +
      `:where(button,input[type="button"],input[type="submit"]){background-color:${t.bg3};color:${t.fg1};border-color:${t.border}}`;
    if (kind === "iframe") {
      return (
        `:root{color-scheme:dark;background-color:${t.bg1};color:${t.fg1}}` +
        `:where(body){background-color:${t.bg1};color:${t.fg1}}` +
        common
      );
    }
    return `:host{color-scheme:dark;color:${t.fg1}}${common}`;
  }

  class RootStyleScope {
    constructor(rootTarget, kind, engine) {
      this.root = rootTarget; // Document or ShadowRoot
      this.kind = kind; // "main" | "shadow" | "iframe"
      this.engine = engine;
      this.baseSheet = null;
      this.dynamicSheet = null;
      this.inlineSheet = null;
      this.sheetCache = new WeakMap();
      this.dynamicChunks = [];
      this.inlineMap = new Map();
      this.inlineRules = [];
      this.dirtyInline = false;
      this.observer = null;
      this.pendingNodes = new Set();
      this.rafScheduled = false;
    }

    getStyleSheetCtor() {
      if (this.kind === "iframe") {
        return this.root?.defaultView?.CSSStyleSheet || null;
      }
      return typeof CSSStyleSheet !== "undefined" ? CSSStyleSheet : null;
    }

    ensureSheets() {
      if (!this.root || !("adoptedStyleSheets" in this.root)) return false;
      const Ctor = this.getStyleSheetCtor();
      if (!Ctor) return false;
      try {
        if (this.kind !== "main" && !this.baseSheet) this.baseSheet = new Ctor();
        if (!this.dynamicSheet) this.dynamicSheet = new Ctor();
        if (!this.inlineSheet) this.inlineSheet = new Ctor();
        return true;
      } catch (_) {
        return false;
      }
    }

    attach() {
      if (!this.ensureSheets()) return;
      try {
        const cur = Array.from(this.root.adoptedStyleSheets || []);
        const own = [this.baseSheet, this.dynamicSheet, this.inlineSheet].filter(Boolean);
        let changed = false;
        for (let i = 0; i < own.length; i += 1) {
          if (!cur.includes(own[i])) {
            cur.push(own[i]);
            changed = true;
          }
        }
        if (changed) {
          this.root.adoptedStyleSheets = cur;
        }
      } catch (_) {}
    }

    detach() {
      if (!this.root || !("adoptedStyleSheets" in this.root)) return;
      const own = new Set([this.baseSheet, this.dynamicSheet, this.inlineSheet].filter(Boolean));
      if (!own.size) return;
      try {
        const cur = Array.from(this.root.adoptedStyleSheets || []);
        const filtered = cur.filter((s) => !own.has(s));
        if (filtered.length !== cur.length) {
          this.root.adoptedStyleSheets = filtered;
        }
      } catch (_) {}
    }

    isOwnSheet(sheet) {
      if (!sheet) return true;
      if (sheet === this.baseSheet || sheet === this.dynamicSheet || sheet === this.inlineSheet) return true;
      const href = sheet.href || "";
      if (href.startsWith("chrome-extension://") || href.startsWith("moz-extension://")) return true;
      const owner = sheet.ownerNode;
      if (owner && owner.hasAttribute && owner.hasAttribute("data-mellow-owned")) return true;
      return false;
    }

    reset(paletteName) {
      this.sheetCache = new WeakMap();
      this.dynamicChunks = [];
      this.inlineMap.clear();
      this.inlineRules = [];
      this.dirtyInline = false;
      if (this.baseSheet) {
        try {
          this.baseSheet.replaceSync(paletteName ? buildScopedBaselineCss(paletteName, this.kind) : "");
        } catch (_) {}
      }
      if (this.dynamicSheet) {
        try { this.dynamicSheet.replaceSync(""); } catch (_) {}
      }
      if (this.inlineSheet) {
        try { this.inlineSheet.replaceSync(""); } catch (_) {}
      }
    }

    clearInlineAttrs() {
      try {
        const nodes = this.root?.querySelectorAll?.("[data-mellow-inl]");
        if (!nodes) return;
        for (let i = 0; i < nodes.length; i += 1) {
          nodes[i].removeAttribute("data-mellow-inl");
        }
      } catch (_) {}
    }

    transformSheet(sheet, paletteName) {
      let rules;
      try {
        rules = sheet.cssRules;
      } catch {
        const href = sheet.href;
        if (!href) return null;
        const raw = this.engine.externalCache.get(href);
        if (!raw) {
          this.engine.fetchExternalCss(href, this);
          return null;
        }
        const cached = this.sheetCache.get(sheet);
        if (cached?.href === href) return cached;
        try {
          const Ctor = this.getStyleSheetCtor();
          const temp = new Ctor();
          temp.replaceSync(raw.replace(/@import\s+[^;]+;/gi, ""));
          const chunks = [];
          processRuleList(temp.cssRules, paletteName, chunks, 0);
          return { href, css: chunks.join("") };
        } catch {
          return null;
        }
      }
      if (!rules) return null;
      const cached = this.sheetCache.get(sheet);
      if (cached?.count === rules.length) return cached;
      const chunks = [];
      processRuleList(rules, paletteName, chunks, 0);
      return { count: rules.length, css: chunks.join("") };
    }

    syncStylesheets(fullRebuild, paletteName) {
      if (!this.engine.active || !this.ensureSheets()) return;
      if (fullRebuild) {
        this.sheetCache = new WeakMap();
        if (this.baseSheet) {
          try { this.baseSheet.replaceSync(buildScopedBaselineCss(paletteName, this.kind)); } catch (_) {}
        }
      }
      // Reconcile in source order. Removed sheets must disappear even if no rules were added.
      const next = [];
      for (const sheet of [...this.root.styleSheets, ...this.root.adoptedStyleSheets]) {
        if (this.isOwnSheet(sheet) || sheet.disabled) continue;
        const entry = this.transformSheet(sheet, paletteName);
        if (!entry) continue;
        this.sheetCache.set(sheet, entry);
        if (entry.css) next.push(entry.css);
      }
      if (fullRebuild || next.length !== this.dynamicChunks.length ||
          next.some((css, i) => css !== this.dynamicChunks[i])) {
        this.dynamicChunks = next;
        this.flushDynamicSheet();
      }
    }

    flushDynamicSheet() {
      if (!this.dynamicSheet || !this.engine.active) return;
      try {
        this.dynamicSheet.replaceSync(this.dynamicChunks.join("\n"));
      } catch (_) {}
    }

    registerInlineDecl(el, decl) {
      if (!decl) {
        if (el.hasAttribute("data-mellow-inl")) el.removeAttribute("data-mellow-inl");
        return;
      }
      let id = this.inlineMap.get(decl);
      if (!id) {
        id = `m${this.inlineMap.size + 1}`;
        this.inlineMap.set(decl, id);
        this.inlineRules.push(`[data-mellow-inl="${id}"]{${decl}}`);
        this.dirtyInline = true;
      }
      if (el.getAttribute("data-mellow-inl") !== id) {
        el.setAttribute("data-mellow-inl", id);
      }
    }

    scanInlineElement(el, paletteName) {
      if (!el || el.nodeType !== 1 || el.hasAttribute("data-mellow-owned")) return;
      const tag = el.tagName;
      if (tag === "SCRIPT" || tag === "STYLE" || tag === "LINK" || tag === "META" || tag === "IMG" || tag === "VIDEO") return;

      const declParts = [];

      if (el.hasAttribute("style") && el.style && el.style.length > 0) {
        const transformed = transformStyleDeclaration(el.style, paletteName, true);
        if (transformed) declParts.push(transformed);
      }

      if (!parsePaperSpec(paletteName) && el.namespaceURI === "http://www.w3.org/2000/svg") {
        const fillAttr = el.getAttribute("fill");
        if (fillAttr && fillAttr !== "none" && fillAttr !== "currentColor" && !fillAttr.startsWith("url(")) {
          const parsed = parseColorToken(fillAttr);
          if (parsed) {
            const [, s, l] = rgbToHsl(parsed.r, parsed.g, parsed.b);
            const chroma = Math.max(parsed.r, parsed.g, parsed.b) - Math.min(parsed.r, parsed.g, parsed.b);
            if ((chroma < 38 || s < 0.22) && l < 0.45) {
              const next = transformRgba(parsed, "fg", paletteName);
              if (next) declParts.push(`fill:${next} !important`);
            }
          }
        }
        const strokeAttr = el.getAttribute("stroke");
        if (strokeAttr && strokeAttr !== "none" && strokeAttr !== "currentColor" && !strokeAttr.startsWith("url(")) {
          const parsed = parseColorToken(strokeAttr);
          if (parsed) {
            const [, s, l] = rgbToHsl(parsed.r, parsed.g, parsed.b);
            const chroma = Math.max(parsed.r, parsed.g, parsed.b) - Math.min(parsed.r, parsed.g, parsed.b);
            if ((chroma < 38 || s < 0.22) && l < 0.45) {
              const next = transformRgba(parsed, "fg", paletteName);
              if (next) declParts.push(`stroke:${next} !important`);
            }
          }
        }
      }

      if (declParts.length) {
        this.registerInlineDecl(el, declParts.join(";"));
      } else if (el.hasAttribute("data-mellow-inl")) {
        el.removeAttribute("data-mellow-inl");
      }
    }

    scanInlineSubtree(rootNode, paletteName) {
      if (!this.engine.active || !rootNode) return;
      if (rootNode.nodeType === 1) this.scanInlineElement(rootNode, paletteName);
      if (!rootNode.querySelectorAll) return;
      try {
        const targets = rootNode.querySelectorAll("[style], svg [fill], svg [stroke], svg[fill], svg[stroke]");
        for (let i = 0; i < targets.length; i += 1) {
          this.scanInlineElement(targets[i], paletteName);
        }
      } catch (_) {}
    }

    flushInlineSheet() {
      if (!this.inlineSheet || !this.engine.active || !this.dirtyInline) return;
      this.dirtyInline = false;
      try {
        this.inlineSheet.replaceSync(this.inlineRules.join("\n"));
      } catch (_) {}
    }

    invalidateStyleMutation(m) {
      const el = m.type === "characterData" ? m.target.parentElement : m.target;
      if (el?.tagName === "STYLE" || el?.tagName === "LINK") {
        if (el.sheet) this.sheetCache.delete(el.sheet);
        return true;
      }
      if (m.type !== "childList") return false;
      for (const node of m.removedNodes) {
        if (node.nodeType === 1 && (node.matches("style,link") || node.querySelector("style,link"))) return true;
      }
      return false;
    }

    observeSubRoot() {
      if (this.kind === "main" || this.observer) return;
      const target = this.kind === "iframe" ? this.root?.documentElement : this.root;
      if (!target || typeof MutationObserver === "undefined") return;
      this.observer = new MutationObserver((mutations) => {
        if (!this.engine.active) return;
        let work = false;
        for (let i = 0; i < mutations.length; i += 1) {
          const m = mutations[i];
          if (this.invalidateStyleMutation(m)) work = true;
          if (m.type === "attributes") {
            if (m.attributeName?.startsWith("data-mellow-")) continue;
            if (m.target?.nodeType === 1) {
              this.pendingNodes.add(m.target);
              work = true;
            }
          } else if (m.type === "childList") {
            for (const add of m.addedNodes) {
              if (add?.nodeType === 1 && !add.hasAttribute("data-mellow-owned")) {
                this.pendingNodes.add(add);
                work = true;
              }
            }
          }
        }
        if (work && !this.rafScheduled) {
          this.rafScheduled = true;
          window.requestAnimationFrame(() => {
            this.rafScheduled = false;
            if (!this.engine.active) {
              this.pendingNodes.clear();
              return;
            }
            const batch = Array.from(this.pendingNodes);
            this.pendingNodes.clear();
            this.syncStylesheets(false, this.engine.palette);
            for (let i = 0; i < batch.length; i += 1) {
              if (batch[i]?.isConnected) {
                this.scanInlineSubtree(batch[i], this.engine.palette);
                this.engine.discoverNestedRoots(batch[i], 0, 1200);
              }
            }
            this.flushInlineSheet();
          });
        }
      });
      try {
        this.observer.observe(target, {
          childList: true,
          characterData: true,
          subtree: true,
          attributes: true,
          attributeFilter: ["style", "fill", "stroke"],
        });
      } catch (_) {
        this.observer = null;
      }
    }

    disconnectObserver() {
      if (this.observer) {
        this.observer.disconnect();
        this.observer = null;
      }
      this.pendingNodes.clear();
      this.rafScheduled = false;
    }

    destroy() {
      this.disconnectObserver();
      this.detach();
      this.clearInlineAttrs();
      this.reset(null);
    }
  }

  class MellowDynamicDarkEngine {
    constructor() {
      this.active = false;
      this.palette = "charcoal";
      this.mainScope = new RootStyleScope(document, "main", this);
      this.shadowScopes = new Map(); // ShadowRoot -> RootStyleScope
      this.iframeScopes = new Map(); // Document -> { scope, iframeEl }
      this.boundIframes = new WeakSet();
      this.externalCache = new Map(); // href -> rawCssText
      this.fetchingUrls = new Map(); // href -> Set<RootStyleScope>
    }

    attachSheets() {
      this.mainScope.attach();
      for (const scope of this.shadowScopes.values()) scope.attach();
      for (const entry of this.iframeScopes.values()) entry.scope.attach();
    }

    detachSheets() {
      this.mainScope.detach();
      for (const scope of this.shadowScopes.values()) scope.detach();
      for (const entry of this.iframeScopes.values()) entry.scope.detach();
    }

    getStats() {
      return {
        shadowRoots: this.shadowScopes.size,
        iframes: this.iframeScopes.size,
      };
    }

    getPaperTokens(strength) {
      const level = clamp(Math.round(clamp(Number(strength) || 0, 0, 1) * 20), 1, 20);
      const spec = `paper:${level}`;
      const pal = parsePaperSpec(spec);
      return { spec, tokens: pal.tokens };
    }

    enable(paletteName) {
      const nextPal = parsePaperSpec(paletteName)
        ? `paper:${parsePaperSpec(paletteName).level}`
        : PALETTES[paletteName]
          ? paletteName
          : "charcoal";
      const paletteChanged = this.palette !== nextPal;
      this.palette = nextPal;

      if (!this.active || paletteChanged) {
        this.active = true;
        this.mainScope.reset(nextPal);
        this.mainScope.attach();
        this.mainScope.syncStylesheets(true, nextPal);

        for (const scope of this.shadowScopes.values()) {
          scope.reset(nextPal);
          scope.attach();
          scope.syncStylesheets(true, nextPal);
          scope.scanInlineSubtree(scope.root, nextPal);
          scope.flushInlineSheet();
        }
        for (const entry of this.iframeScopes.values()) {
          entry.scope.reset(nextPal);
          entry.scope.attach();
          entry.scope.syncStylesheets(true, nextPal);
          if (entry.scope.root?.documentElement) {
            entry.scope.scanInlineSubtree(entry.scope.root.documentElement, nextPal);
            entry.scope.flushInlineSheet();
          }
        }

        if (document.documentElement) {
          this.mainScope.scanInlineSubtree(document.documentElement, nextPal);
          this.mainScope.flushInlineSheet();
          this.discoverNestedRoots(document.documentElement, 0, 8000);
        }
      } else {
        this.attachSheets();
        this.syncAllStylesheets(false);
      }
    }

    disable() {
      if (!this.active) return;
      this.active = false;
      this.mainScope.detach();
      this.mainScope.clearInlineAttrs();
      this.mainScope.reset(null);

      for (const scope of this.shadowScopes.values()) {
        scope.destroy();
      }
      this.shadowScopes.clear();

      for (const entry of this.iframeScopes.values()) {
        entry.scope.destroy();
      }
      this.iframeScopes.clear();
    }

    pruneDisconnectedSubRoots() {
      for (const [sr, scope] of this.shadowScopes.entries()) {
        if (!sr.host || !sr.host.isConnected) {
          scope.destroy();
          this.shadowScopes.delete(sr);
        }
      }
      for (const [doc, entry] of this.iframeScopes.entries()) {
        if (!entry.iframeEl || !entry.iframeEl.isConnected || entry.iframeEl.contentDocument !== doc) {
          entry.scope.destroy();
          this.iframeScopes.delete(doc);
        }
      }
    }

    registerShadowRoot(sr, depth) {
      if (!this.active || !sr || this.shadowScopes.has(sr)) return;
      const scope = new RootStyleScope(sr, "shadow", this);
      this.shadowScopes.set(sr, scope);
      scope.reset(this.palette);
      scope.attach();
      scope.syncStylesheets(true, this.palette);
      scope.scanInlineSubtree(sr, this.palette);
      scope.flushInlineSheet();
      scope.observeSubRoot();
      if (depth < 6) {
        this.discoverNestedRoots(sr, depth + 1, 2000);
      }
    }

    registerSameOriginIframe(iframeEl) {
      if (!this.active || !iframeEl || iframeEl.hasAttribute("data-mellow-owned")) return;
      if (!this.boundIframes.has(iframeEl)) {
        this.boundIframes.add(iframeEl);
        iframeEl.addEventListener("load", () => {
          if (this.active) this.registerSameOriginIframe(iframeEl);
        });
      }
      let doc = null;
      try {
        doc = iframeEl.contentDocument;
        if (!doc || !doc.documentElement || !doc.defaultView?.CSSStyleSheet) return;
      } catch (_) {
        return; // Cross-origin iframe -> safely ignore
      }
      if (this.iframeScopes.has(doc)) {
        const entry = this.iframeScopes.get(doc);
        entry.scope.syncStylesheets(false, this.palette);
        return;
      }
      const scope = new RootStyleScope(doc, "iframe", this);
      this.iframeScopes.set(doc, { scope, iframeEl });
      scope.reset(this.palette);
      scope.attach();
      scope.syncStylesheets(true, this.palette);
      scope.scanInlineSubtree(doc.documentElement, this.palette);
      scope.flushInlineSheet();
      scope.observeSubRoot();
    }

    discoverNestedRoots(startNode, depth = 0, maxNodes = 2500) {
      if (!this.active || !startNode || depth > 6) return;
      const stack = [startNode];
      let visited = 0;
      while (stack.length && visited < maxNodes) {
        const node = stack.pop();
        if (!node) continue;
        visited += 1;

        if (node.nodeType === 1) {
          if (node.hasAttribute("data-mellow-owned")) continue;
          if (node.shadowRoot) {
            this.registerShadowRoot(node.shadowRoot, depth);
          }
          if (node.tagName === "IFRAME") {
            this.registerSameOriginIframe(node);
            continue;
          }
          if (SKIP_WALK_TAGS.has(node.tagName)) continue;
        }

        const children = node.children;
        if (children && children.length) {
          for (let i = children.length - 1; i >= 0; i -= 1) {
            stack.push(children[i]);
          }
        }
      }
    }

    fetchExternalCss(href, targetScope) {
      if (!href || this.externalCache.has(href)) return;
      if (this.fetchingUrls.has(href)) {
        this.fetchingUrls.get(href).add(targetScope);
        return;
      }
      if (typeof chrome === "undefined" || !chrome.runtime?.sendMessage) return;
      const waiters = new Set([targetScope]);
      this.fetchingUrls.set(href, waiters);
      try {
        chrome.runtime.sendMessage({ type: "MELLOW_FETCH_CSS", url: href }, (res) => {
          const targets = this.fetchingUrls.get(href) || waiters;
          this.fetchingUrls.delete(href);
          if (chrome.runtime?.lastError || !res?.ok || typeof res.css !== "string") return;
          this.externalCache.set(href, res.css);
          if (this.active) {
            for (const sc of targets) {
              if (sc === this.mainScope || sc.observer) sc.syncStylesheets(false, this.palette);
            }
          }
        });
      } catch (_) {
        this.fetchingUrls.delete(href);
      }
    }

    syncAllStylesheets(fullRebuild) {
      if (!this.active) return;
      this.pruneDisconnectedSubRoots();
      this.mainScope.syncStylesheets(fullRebuild, this.palette);
      for (const scope of this.shadowScopes.values()) {
        scope.syncStylesheets(fullRebuild, this.palette);
      }
      for (const entry of this.iframeScopes.values()) {
        entry.scope.syncStylesheets(fullRebuild, this.palette);
      }
    }

    scanInlineSubtree(rootNode) {
      if (!this.active || !rootNode) return;
      this.mainScope.scanInlineSubtree(rootNode, this.palette);
      this.discoverNestedRoots(rootNode, 0, 3000);
    }

    rescanSubRoots() {
      if (!this.active || !document.documentElement) return;
      this.syncAllStylesheets(false);
      this.discoverNestedRoots(document.documentElement, 0, 5000);
    }

    flushInlineSheet() {
      this.mainScope.flushInlineSheet();
    }

    invalidateStyleMutation(m) {
      return this.active && this.mainScope.invalidateStyleMutation(m);
    }

    onDomUpdate(nodes) {
      if (!this.active) return;
      this.syncAllStylesheets(false);
      if (nodes && nodes.length) {
        for (let i = 0; i < nodes.length; i += 1) {
          const n = nodes[i];
          if (n && n.isConnected) {
            this.mainScope.scanInlineSubtree(n, this.palette);
            this.discoverNestedRoots(n, 0, 1500);
          }
        }
        this.mainScope.flushInlineSheet();
      }
    }
  }

  window.__mellowDynamicEngine = new MellowDynamicDarkEngine();
})();
