/**
 * Static accessibility guards (round 6): every touchable declares a role, and no accessibility label is a hardcoded
 * string (they must come from i18n so pt/en/es screen readers read their own language).
 */
import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..');
const walk = (dir: string): string[] =>
  readdirSync(join(root, dir)).flatMap((f) => {
    const p = join(dir, f);
    return statSync(join(root, p)).isDirectory() ? walk(p) : /\.tsx$/.test(f) ? [p] : [];
  });
const files = [...walk('app'), ...walk('src')];
/** Opening tags of a JSX element, props included (spans lines; the `>` of an arrow `=>` does not end the tag). */
const tags = (src: string, name: string) => [...src.matchAll(new RegExp(`<${name}\\b([\\s\\S]*?)(?<!=)>`, 'g'))].map((m) => m[1]);

describe('accessibility', () => {
  it('every Pressable declares an accessibility role', () => {
    const missing = files.flatMap((f) => tags(readFileSync(join(root, f), 'utf8'), 'Pressable').filter((p) => !/accessibilityRole=/.test(p)).map(() => f));
    expect(missing).toEqual([]);
  });

  it('no accessibility label is a hardcoded literal', () => {
    const literal = files.flatMap((f) => [...readFileSync(join(root, f), 'utf8').matchAll(/accessibility(?:Label|Hint)=(?:"([^"]+)"|\{'([^']+)'\})/g)].map((m) => `${f}: ${m[1] ?? m[2]}`));
    expect(literal).toEqual([]);
  });
});
