import { isColor } from './model.js';
export const COLORS = {
  blue: '#006ac2',
  teal: '#007c79',
  violet: '#6740b1',
  magenta: '#a92d6e',
  orange: '#a24c13',
  green: '#367b36',
  gray: '#45454e',
};
export const BACKGROUNDS = ['#09090b', '#141821', '#16201f', '#211821'];
function luminance(color) {
  const rgb = (isColor(color) ? color : '#09090b')
    .slice(1)
    .match(/../g)
    .map((v) => {
      const n = parseInt(v, 16) / 255;
      return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
    });
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
export function contrast(a, b) {
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
export function foreground(color) {
  return luminance(color) > 0.179 ? '#000000' : '#ffffff';
}
export function readableAccent(color, background) {
  return contrast(color, background) >= 4.5 ? color : foreground(background);
}
export function mutedColor(background) {
  const candidate = foreground(background) === '#ffffff' ? '#b8b8c4' : '#50505b';
  return contrast(candidate, background) >= 4.5 ? candidate : foreground(background);
}
export function accentColor(settings) {
  return settings.customAccent || COLORS[settings.accent] || COLORS.blue;
}
export function tileColor(tone, settings) {
  return tone === 'accent'
    ? accentColor(settings)
    : COLORS[tone] || (isColor(tone) ? tone : COLORS.blue);
}
export function resetAppearance(settings) {
  return {
    ...settings,
    accent: 'blue',
    customAccent: '',
    background: '#09090b',
    density: 'comfortable',
    showLabels: true,
    showGreeting: true,
    showClock: true,
    showSearch: true,
    showPriority: true,
    showTasks: true,
    showNotes: true,
  };
}

export function surfaceColor(background, tint = foreground(background), amount = 0.05) {
  const rgb = background
    .slice(1)
    .match(/../g)
    .map((v, i) =>
      Math.round(
        parseInt(v, 16) * (1 - amount) + parseInt(tint.slice(1).match(/../g)[i], 16) * amount,
      ),
    );
  const mixed = '#' + rgb.map((n) => n.toString(16).padStart(2, '0')).join('');
  return contrast(foreground(background), mixed) >= 4.5 &&
    contrast(mutedColor(background), mixed) >= 4.5
    ? mixed
    : background;
}
