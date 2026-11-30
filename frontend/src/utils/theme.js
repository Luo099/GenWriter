export const DEFAULT_THEME_COLOR = '#a96e3b';
export const THEME_STORAGE_KEY = 'genwriter-theme-color';
export const THEME_PRESETS = [
  { name: '暖棕', color: DEFAULT_THEME_COLOR },
  { name: '墨绿', color: '#2b5140' },
  { name: '靛蓝', color: '#3568b0' },
  { name: '紫藤', color: '#7655a4' },
  { name: '玫瑰', color: '#ad5365' },
  { name: '石墨', color: '#50545e' },
];

let currentColor = DEFAULT_THEME_COLOR;
const listeners = new Set();

export function normalizeHexColor(value) {
  if (typeof value !== 'string') return null;
  const hex = value.trim().replace(/^#/, '');
  if (/^[\da-f]{3}$/i.test(hex)) return `#${[...hex].map((digit) => digit.repeat(2)).join('').toLowerCase()}`;
  return /^[\da-f]{6}$/i.test(hex) ? `#${hex.toLowerCase()}` : null;
}

const rgb = (hex) => [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16));
const hex = (channels) => `#${channels.map((channel) => Math.max(0, Math.min(255, Math.round(channel))).toString(16).padStart(2, '0')).join('')}`;
const mix = (first, second, amount) => hex(rgb(first).map((channel, index) => channel * (1 - amount) + rgb(second)[index] * amount));
const withAlpha = (color, alpha) => {
  const [r, g, b] = rgb(color);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h * 60, s, l];
}

function hslToHex(h, s, l) {
  const hue = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;
  let rn = 0;
  let gn = 0;
  let bn = 0;
  if (hue < 60) [rn, gn, bn] = [c, x, 0];
  else if (hue < 120) [rn, gn, bn] = [x, c, 0];
  else if (hue < 180) [rn, gn, bn] = [0, c, x];
  else if (hue < 240) [rn, gn, bn] = [0, x, c];
  else if (hue < 300) [rn, gn, bn] = [x, 0, c];
  else [rn, gn, bn] = [c, 0, x];
  return hex([(rn + m) * 255, (gn + m) * 255, (bn + m) * 255]);
}

const luminance = (color) => rgb(color).map((channel) => {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);

export const contrastRatio = (first, second) => {
  const values = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
};

export const contrastingText = (background) => contrastRatio(background, '#ffffff') >= contrastRatio(background, '#000000') ? '#ffffff' : '#000000';

/** Primary buttons/swatches prefer crisp white text down to 4.2:1 before darkening background to >= 4.6:1. */
export const primaryForeground = (background) => (contrastRatio(background, '#ffffff') >= 4.2 ? '#ffffff' : '#000000');

function backgroundForText(background, foreground, minimum = 4.6) {
  if (contrastRatio(background, foreground) >= minimum) return background;
  const direction = foreground === '#ffffff' ? '#000000' : '#ffffff';
  for (let step = 1; step <= 100; step += 1) {
    const candidate = mix(background, direction, step / 100);
    if (contrastRatio(candidate, foreground) >= minimum) return candidate;
  }
  return direction;
}

function readableColor(color, background, minimum) {
  for (let step = 0; step <= 100; step += 1) {
    const candidate = mix(color, '#000000', step / 100);
    if (contrastRatio(candidate, background) >= minimum) return candidate;
  }
  return '#000000';
}

const darkestSurface = (surfaces) => surfaces.reduce((darkest, surface) => (luminance(surface) < luminance(darkest) ? surface : darkest), surfaces[0]);

/** Derive a full atmospheric paper palette and WCAG-verified interactive tokens from a single theme color. */
export function createThemeTokens(value) {
  const color = normalizeHexColor(value);
  if (!color) throw new TypeError('Invalid theme color');

  const [hue, rawSat] = rgbToHsl(...rgb(color));
  const atmoSat = rawSat <= 0.06 ? rawSat * 0.5 : Math.min(Math.max(rawSat * 0.72, 0.14), 0.36);
  const tint = hslToHex(hue, atmoSat, 0.66);
  const tintDeep = hslToHex(hue, atmoSat * 0.7, 0.16);

  // Layered paper & atmospheric surfaces (lighter panel -> sunken workspace side -> sidebar -> hover/track)
  const bgPanel = mix('#ffffff', tint, 0.025);
  const workspacePaper = mix('#ffffff', tint, 0.015);
  const paper50 = mix('#ffffff', tint, 0.03);
  const paper100 = mix('#f7f7f7', tint, 0.075);
  const paper200 = mix('#efefef', tint, 0.125);
  const paper300 = mix('#e2e2e2', tint, 0.16);
  const paper400 = mix('#bdbdbd', tint, 0.16);
  const paper500 = mix('#858585', tintDeep, 0.18);
  const paper600 = mix('#636363', tintDeep, 0.2);
  const paper700 = mix('#474747', tintDeep, 0.22);
  const paper800 = mix('#303030', tintDeep, 0.25);
  const paper900 = mix('#1d1d1d', tintDeep, 0.28);

  const bgPanelSunken = paper100;
  const workspaceSide = paper100;
  const bgApp = mix('#f2f2f2', tint, 0.145);
  const sidebarBg = bgApp;
  const bgHover = mix('#ebebeb', tint, 0.15);
  const sidebarItemHover = mix('#e9e9e9', tint, 0.16);
  const bgUserMessage = mix('#f2f2f2', tint, 0.1);
  const tabTrackBg = mix('#ededed', tint, 0.14);
  const borderSubtle = mix('#e8e8e8', tint, 0.15);
  const borderStrong = mix('#d9d9d9', tint, 0.19);
  const sidebarBorder = borderSubtle;
  const workspaceLine = borderSubtle;

  const accentSoft = mix(bgPanel, tint, 0.2);
  const sidebarActiveBg = mix(sidebarBg, tint, 0.22);
  const minLightSurface = darkestSurface([bgPanel, bgPanelSunken, bgApp, bgHover, accentSoft, sidebarActiveBg]);

  const text = readableColor(color, minLightSurface, 5.5);
  const hover = mix(color, luminance(color) < 0.02 ? '#ffffff' : '#000000', 0.12);
  const focus = readableColor(color, sidebarBg, 3.2);

  const buttonText = primaryForeground(color);
  const buttonBackground = backgroundForText(color, buttonText, 4.8);
  const hoverDirection = buttonText === '#ffffff'
    ? (luminance(buttonBackground) < 0.02 ? '#ffffff' : '#000000')
    : (contrastRatio(buttonBackground, '#000000') < 5.5 ? '#ffffff' : '#000000');
  const buttonHover = backgroundForText(mix(buttonBackground, hoverDirection, 0.14), buttonText, 4.8);

  const buttonDisabledBg = mix(bgHover, tint, 0.12);
  const buttonDisabledText = readableColor(mix('#666666', tintDeep, 0.24), buttonDisabledBg, 4.6);

  const textPrimary = mix('#171717', tintDeep, 0.16);
  const textSecondary = readableColor(mix('#575757', tintDeep, 0.22), sidebarBg, 5.5);
  const textTertiary = readableColor(mix('#6b6b6b', tintDeep, 0.18), sidebarBg, 4.6);

  const ink50 = mix('#ffffff', text, 0.045);
  const ink100 = mix('#ffffff', text, 0.095);
  const inkMinSurface = darkestSurface([ink50, ink100, accentSoft]);

  return {
    '--theme-color': color,
    '--bg-app': bgApp,
    '--bg-panel': bgPanel,
    '--bg-panel-sunken': bgPanelSunken,
    '--bg-hover': bgHover,
    '--bg-input': '#ffffff',
    '--bg-card': '#ffffff',
    '--bg-user-message': bgUserMessage,
    '--bg-assistant-message': '#ffffff',
    '--sidebar-bg': sidebarBg,
    '--sidebar-border': sidebarBorder,
    '--sidebar-active-bg': sidebarActiveBg,
    '--sidebar-item-hover': sidebarItemHover,
    '--workspace-paper': workspacePaper,
    '--workspace-side': workspaceSide,
    '--workspace-line': workspaceLine,
    '--tab-track-bg': tabTrackBg,
    '--border-subtle': borderSubtle,
    '--border-strong': borderStrong,
    '--text-primary': textPrimary,
    '--text-secondary': textSecondary,
    '--text-tertiary': textTertiary,
    '--text-inverse': '#fffdf9',
    '--text-link': text,
    '--paper-50': paper50,
    '--paper-100': paper100,
    '--paper-200': paper200,
    '--paper-300': paper300,
    '--paper-400': paper400,
    '--paper-500': paper500,
    '--paper-600': paper600,
    '--paper-700': paper700,
    '--paper-800': paper800,
    '--paper-900': paper900,
    '--button-primary-bg': buttonBackground,
    '--button-primary-hover': buttonHover,
    '--button-primary-text': buttonText,
    '--button-disabled-bg': buttonDisabledBg,
    '--button-disabled-text': buttonDisabledText,
    '--ink-50': ink50,
    '--ink-100': ink100,
    '--ink-200': mix('#ffffff', text, 0.2),
    '--ink-300': mix('#ffffff', text, 0.35),
    '--ink-400': mix('#ffffff', text, 0.55),
    '--ink-500': readableColor(color, bgPanel, 3.2),
    '--ink-600': text,
    '--ink-700': text,
    '--ink-800': mix(text, '#000000', 0.2),
    '--ink-900': mix(text, '#000000', 0.4),
    '--accent-color': color,
    '--accent-hover': hover,
    '--accent-soft': accentSoft,
    '--accent-on-color': contrastingText(color),
    '--accent-on-soft': readableColor(color, inkMinSurface, 7.2),
    '--ink-on-50': readableColor(color, ink50, 7.2),
    '--ink-on-100': readableColor(color, ink100, 7.2),
    '--accent-text': text,
    '--accent-border': focus,
    '--accent-on-hover': contrastingText(hover),
    '--editor-surface': `linear-gradient(180deg, ${workspacePaper} 0%, ${paper50} 100%)`,
    '--editor-glow': `radial-gradient(circle at top left, ${withAlpha(tint, 0.22)}, transparent 40%)`,
    '--editor-blockquote-bg': withAlpha(tint, 0.14),
    '--editor-code-text': text,
    '--shadow-sm': `0 1px 2px ${withAlpha(tintDeep, 0.06)}`,
    '--shadow-md': `0 4px 16px ${withAlpha(tintDeep, 0.1)}`,
    '--shadow-menu': `0 10px 30px ${withAlpha(tintDeep, 0.14)}, 0 2px 8px ${withAlpha(tintDeep, 0.05)}`,
    '--shadow-dialog': `0 24px 80px ${withAlpha(tintDeep, 0.18)}, 0 4px 12px ${withAlpha(tintDeep, 0.08)}`,
    '--shadow-tab': `0 1px 3px ${withAlpha(tintDeep, 0.14)}`,
    '--overlay-scrim': withAlpha(tintDeep, 0.32),
    '--focus-ring': `0 0 0 3px ${withAlpha(focus, 0.24)}`,
  };
}

function applyTheme(color) {
  const tokens = createThemeTokens(color);
  Object.entries(tokens).forEach(([name, value]) => document.documentElement.style.setProperty(name, value));
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
  const icon = document.querySelector('link[rel="icon"]');
  if (icon) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" fill="none"><rect width="40" height="40" rx="11" fill="${tokens['--button-primary-bg']}"/><path d="M12 28L16 14L28 10L25 23L12 28ZM12 28L21 19M18 30H29" stroke="${tokens['--button-primary-text']}" stroke-width="1.5" stroke-linejoin="round"/><circle cx="22" cy="18" r="2" fill="${tokens['--button-primary-text']}"/></svg>`;
    icon.setAttribute('href', `data:image/svg+xml,${encodeURIComponent(svg)}`);
  }
  currentColor = color;
  listeners.forEach((listener) => listener());
}

function storedColor() {
  try { return normalizeHexColor(window.localStorage.getItem(THEME_STORAGE_KEY)) || DEFAULT_THEME_COLOR; }
  catch { return DEFAULT_THEME_COLOR; }
}

export function setThemeColor(value) {
  const color = normalizeHexColor(value);
  if (!color) return false;
  applyTheme(color);
  try { window.localStorage.setItem(THEME_STORAGE_KEY, color); } catch { /* Keep the current appearance usable without storage. */ }
  return true;
}

export function resetThemeColor() {
  applyTheme(DEFAULT_THEME_COLOR);
  try { window.localStorage.removeItem(THEME_STORAGE_KEY); } catch { /* The current appearance still resets. */ }
}

export const getThemeColor = () => currentColor;
export const subscribeTheme = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };

export function initializeTheme() {
  applyTheme(storedColor());
  const onStorage = (event) => {
    if (event.key === THEME_STORAGE_KEY || event.key === null) applyTheme(storedColor());
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}
