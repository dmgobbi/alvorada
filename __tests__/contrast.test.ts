/**
 * WCAG contrast for the palette: every text token >= 4.5:1, UI component
 * outlines (unselected radios and checkboxes) >= 3:1, on both schemes. inkFaint is the outline colour and the faintest
 * text; gold text under 24 pt uses goldText; line is decoration only.
 */
import { dark, light, type Palette } from '@/theme/tokens';

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

describe.each([['light', light], ['dark', dark]] as [string, Palette][])('%s palette', (_, c) => {
  it('text meets 4.5:1 on background and surface', () => {
    for (const bg of [c.bg, c.surface]) {
      expect(ratio(c.ink, bg)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(c.inkSoft, bg)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('small text tokens meet 4.5:1: inkFaint, goldText, rubric and moss (round 9)', () => {
    for (const bg of [c.bg, c.surface]) {
      for (const fg of [c.inkFaint, c.goldText, c.rubric, c.moss]) expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('control outlines (inkFaint) and the rubric action meet 3:1', () => {
    for (const bg of [c.bg, c.surface]) {
      expect(ratio(c.inkFaint, bg)).toBeGreaterThanOrEqual(3);
      expect(ratio(c.rubric, bg)).toBeGreaterThanOrEqual(3);
    }
    expect(ratio(c.onRubric, c.rubric)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('unselected controls use the outline colour, not the decorative hairline', () => {
  it.each(['src/components/ui.tsx', 'src/features/paywall/Paywall.tsx', 'app/blocking.tsx'])('%s', (f) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const src: string = require('fs').readFileSync(require('path').join(__dirname, '..', f), 'utf8');
    expect(src).not.toMatch(/selected \? c\.rubric : c\.line|on \? c\.rubric : c\.line/);
  });
});

describe('shadow()', () => {
  it('casts nothing in dark mode and an ink shadow at most 0.12 in light mode', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { shadow } = require('@/theme/tokens');
    expect(shadow(true, dark)).toEqual({});
    const s = shadow(false, light);
    expect(s.shadowColor).toBe(light.ink);
    expect(s.shadowOpacity).toBeLessThanOrEqual(0.12);
  });
  it('no screen hand-rolls a coloured shadow', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('fs'); const path = require('path');
    const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e: { name: string; isDirectory(): boolean }) =>
      e.isDirectory() ? walk(path.join(d, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(d, e.name)] : []);
    const root = path.join(__dirname, '..');
    const files = [...walk(path.join(root, 'app')), ...walk(path.join(root, 'src'))].filter((f) => !f.endsWith(path.join('theme', 'tokens.ts')));
    for (const f of files) expect([f, /shadowColor/.test(fs.readFileSync(f, 'utf8'))]).toEqual([f, false]);
  });
});
