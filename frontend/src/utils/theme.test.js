import test from 'node:test';
import assert from 'node:assert/strict';
import { contrastRatio, createThemeTokens, DEFAULT_THEME_COLOR, normalizeHexColor, primaryForeground, THEME_PRESETS } from './theme.js';

const STATUS_PAIRS = [
  ['#eef4ee', '#346b3e'], // success / running
  ['#f8eeee', '#b04848'], // error
  ['#f7f0e4', '#85550a'], // warning
];

test('accepts full and short hexadecimal colors and rejects malformed input', () => {
  assert.equal(normalizeHexColor(' #AbC '), '#aabbcc');
  assert.equal(normalizeHexColor('3568B0'), '#3568b0');
  for (const invalid of ['', '#12', '#12345', '#12345678', '#gggggg', 'red', null, {}, 'url(test)']) assert.equal(normalizeHexColor(invalid), null);
});

test('contrast calculation matches black and white reference colors', () => {
  assert.equal(contrastRatio('#000000', '#ffffff'), 21);
  assert.equal(contrastRatio('#ffffff', '#ffffff'), 1);
});

test('primary buttons avoid black text on brown and keep WCAG AA contrast across presets and extremes', () => {
  const defaultTokens = createThemeTokens(DEFAULT_THEME_COLOR);
  assert.equal(defaultTokens['--button-primary-text'], '#ffffff');
  assert.equal(primaryForeground(DEFAULT_THEME_COLOR), '#ffffff');
  assert.equal(defaultTokens['--text-inverse'], '#fffdf9');

  for (const color of [...THEME_PRESETS.map((preset) => preset.color), '#ffffff', '#000000', '#ffff00', '#00ff00', '#ff0000', '#777777', '#abcdef']) {
    const tokens = createThemeTokens(color);
    assert.equal(tokens['--accent-color'], color);
    assert.ok(contrastRatio(tokens['--button-primary-bg'], tokens['--button-primary-text']) >= 4.5, `${color}: primary button`);
    assert.ok(contrastRatio(tokens['--button-primary-hover'], tokens['--button-primary-text']) >= 4.5, `${color}: primary button hover`);
    assert.ok(contrastRatio(tokens['--button-disabled-bg'], tokens['--button-disabled-text']) >= 4.5, `${color}: primary button disabled`);
    assert.ok(contrastRatio(tokens['--accent-color'], tokens['--accent-on-color']) >= 4.5, `${color}: accent surface`);
    assert.ok(contrastRatio(tokens['--accent-hover'], tokens['--accent-on-hover']) >= 4.5, `${color}: hover text`);
    assert.ok(contrastRatio(tokens['--accent-soft'], tokens['--accent-on-soft']) >= 4.5, `${color}: soft accent`);
    assert.ok(contrastRatio(tokens['--accent-text'], tokens['--bg-panel']) >= 4.8, `${color}: text on panel`);
    assert.ok(contrastRatio(tokens['--accent-text'], tokens['--sidebar-active-bg']) >= 4.5, `${color}: text on sidebar active`);
    assert.ok(contrastRatio(tokens['--accent-text'], tokens['--accent-soft']) >= 4.5, `${color}: text on accent soft`);
    assert.ok(contrastRatio(tokens['--accent-border'], tokens['--sidebar-bg']) >= 3, `${color}: focus border on sidebar`);
    assert.ok(contrastRatio(tokens['--accent-border'], tokens['--bg-panel']) >= 3, `${color}: focus border on panel`);
    assert.ok(contrastRatio(tokens['--ink-700'], tokens['--ink-100']) >= 4.5, `${color}: selected label`);
    assert.ok(contrastRatio(tokens['--text-primary'], tokens['--sidebar-bg']) >= 7, `${color}: primary text on sidebar`);
    assert.ok(contrastRatio(tokens['--text-secondary'], tokens['--sidebar-bg']) >= 4.5, `${color}: secondary text on sidebar`);
    assert.ok(contrastRatio(tokens['--text-tertiary'], tokens['--sidebar-bg']) >= 4.5, `${color}: tertiary text on sidebar`);
  }
});

test('theme tokens do not replace status colors and keep inverse text readable on status tones', () => {
  const tokens = createThemeTokens(DEFAULT_THEME_COLOR);
  assert.equal(Object.keys(tokens).some((key) => key.startsWith('--status-')), false);
  assert.throws(() => createThemeTokens('invalid'), TypeError);

  for (const [bg, text] of STATUS_PAIRS) {
    assert.ok(contrastRatio(bg, text) >= 4.5, `${text} on ${bg}`);
    assert.ok(contrastRatio(text, tokens['--text-inverse']) >= 4.5, `inverse on ${text}`);
  }
  assert.ok(contrastRatio(tokens['--text-secondary'], tokens['--text-inverse']) >= 4.5, 'inverse on neutral toast');
});

test('changing theme color shifts overall atmosphere tokens across surfaces', () => {
  const warm = createThemeTokens(DEFAULT_THEME_COLOR);
  const indigo = createThemeTokens('#3568b0');
  const sage = createThemeTokens('#2b5140');
  const wisteria = createThemeTokens('#7655a4');

  for (const key of ['--bg-app', '--bg-panel', '--bg-panel-sunken', '--sidebar-bg', '--sidebar-active-bg', '--workspace-side', '--tab-track-bg', '--paper-100', '--border-subtle', '--editor-glow']) {
    assert.notEqual(warm[key], indigo[key], `${key} should differ between warm and indigo`);
    assert.notEqual(indigo[key], sage[key], `${key} should differ between indigo and sage`);
    assert.notEqual(sage[key], wisteria[key], `${key} should differ between sage and wisteria`);
  }
});

test('custom colors across the RGB range remain readable in rest, hover, soft, and sidebar states', () => {
  for (let red = 0; red <= 255; red += 51) for (let green = 0; green <= 255; green += 51) for (let blue = 0; blue <= 255; blue += 51) {
    const color = `#${[red, green, blue].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
    const tokens = createThemeTokens(color);
    assert.ok(contrastRatio(tokens['--button-primary-bg'], tokens['--button-primary-text']) >= 4.5, `${color}: button`);
    assert.ok(contrastRatio(tokens['--button-primary-hover'], tokens['--button-primary-text']) >= 4.5, `${color}: button hover`);
    assert.ok(contrastRatio(tokens['--button-disabled-bg'], tokens['--button-disabled-text']) >= 4.5, `${color}: button disabled`);
    assert.ok(contrastRatio(tokens['--accent-on-color'], color) >= 4.5, `${color}: accent`);
    assert.ok(contrastRatio(tokens['--accent-on-hover'], tokens['--accent-hover']) >= 4.5, `${color}: hover`);
    assert.ok(contrastRatio(tokens['--ink-700'], tokens['--ink-100']) >= 4.5, `${color}: selected item`);
    assert.ok(contrastRatio(tokens['--accent-text'], tokens['--sidebar-active-bg']) >= 4.5, `${color}: sidebar active`);
    assert.ok(contrastRatio(tokens['--text-tertiary'], tokens['--sidebar-bg']) >= 4.5, `${color}: sidebar muted text`);
  }
});
