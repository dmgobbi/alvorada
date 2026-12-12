/**
 * Imagery rules: no emoji, no glyph characters standing in for icons, no face or clip-art
 * components, and Lucide icons at one stroke weight. Scripture (src/data) is never scanned or touched.
 */
import fs from 'fs';
import path from 'path';

const root = path.join(__dirname, '..');
const walk = (d: string, ext: RegExp): string[] =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? (e.name === 'data' || e.name === 'build' ? [] : walk(path.join(d, e.name), ext)) : ext.test(e.name) ? [path.join(d, e.name)] : []);

const code = [...walk(path.join(root, 'app'), /\.tsx?$/), ...walk(path.join(root, 'src'), /\.tsx?$/)];
const native = walk(path.join(root, 'modules'), /\.(kt|swift|xml|ts)$/);
const rel = (f: string) => path.relative(root, f);

describe('imagery', () => {
  it('no emoji code point in app/, src/ or modules/', () => {
    const emoji = /[\p{Emoji_Presentation}\u{FE0F}]/u;
    const hits = [...code, ...native].filter((f) => emoji.test(fs.readFileSync(f, 'utf8'))).map(rel);
    expect(hits).toEqual([]);
  });

  it('Art.tsx has no emoji and no face or clip-art component', () => {
    const art = fs.readFileSync(path.join(root, 'src/components/Art.tsx'), 'utf8');
    expect(art).not.toMatch(/[\p{Emoji_Presentation}\u{FE0F}]/u);
    expect(art).not.toMatch(/FaceMark|OpenBook|Ellipse/);
  });

  it('no glyph characters used as icons (check, star, bullet, arrow) outside translated copy and comments', () => {
    const glyph = /[✓✔★☆•●←→−]/u;
    const strip = (f: string) => fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
    const hits = [...code, ...native].filter((f) => !/[\\/]i18n[\\/]/.test(f) && glyph.test(strip(f))).map(rel);
    expect(hits).toEqual([]);
  });

  it('every Lucide icon is drawn at stroke 1.75', () => {
    const bad: string[] = [];
    for (const f of code) {
      const src = fs.readFileSync(f, 'utf8');
      const m = src.match(/import \{([^}]*)\} from 'lucide-react-native'/);
      if (!m) continue;
      const names = m[1].split(',').map((n) => n.trim()).filter(Boolean).concat('status.Icon', 'Icon');
      const tag = new RegExp(`<(?:${names.map((n) => n.replace('.', '\\.')).join('|')})\\b[^>]*?/>`, 'g');
      for (const t of src.match(tag) ?? []) if (!t.includes('strokeWidth={1.75}')) bad.push(`${rel(f)}: ${t}`);
    }
    expect(bad).toEqual([]);
  });
});
