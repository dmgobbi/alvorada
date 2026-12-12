/**
 * Architecture fitness tests: cheap guards for the layering rules between app, features, services and lib.
 *   src/lib       pure TypeScript: no React, React Native, Expo, store or services at runtime (type-only imports are fine)
 *   src/services  adapters to the outside world (native module, SDKs, OS APIs): never import screens, features or components
 *   app/          screens may use anything, but must not import native modules directly
 */
import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';

const root = join(__dirname, '..');
const files = (dir: string): string[] =>
  readdirSync(join(root, dir)).flatMap((f) => {
    const p = join(dir, f);
    return statSync(join(root, p)).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(f) ? [p] : [];
  });
const runtimeImports = (file: string) =>
  [...readFileSync(join(root, file), 'utf8').matchAll(/^import\s+(?!type\b)[^;]*?from\s+'([^']+)'/gm)].map((m) => m[1]);

describe('layering', () => {
  it('src/lib is pure', () => {
    const offenders = files('src/lib').flatMap((f) =>
      runtimeImports(f)
        .filter((m) => /^(react|react-native|expo-|@react-native|@\/store|@\/services|@\/features|@\/components)/.test(m))
        .map((m) => `${relative(root, join(root, f))} -> ${m}`),
    );
    expect(offenders).toEqual([]);
  });

  it('only the blocking service touches the native module', () => {
    const offenders = [...files('app'), ...files('src')]
      .filter((f) => !f.startsWith(join('src', 'services', 'blocking')))
      .filter((f) => runtimeImports(f).some((m) => m.includes('modules/bible-blocker')));
    expect(offenders).toEqual([]);
  });

  it('services never import screens, features or components', () => {
    const offenders = files('src/services').flatMap((f) =>
      runtimeImports(f).filter((m) => /^@\/(features|components)|^\.\.\/\.\.\/app|expo-router/.test(m)).map((m) => `${f} -> ${m}`),
    );
    expect(offenders).toEqual([]);
  });

  it('screens do not reach into native modules or data files directly', () => {
    const offenders = files('app').flatMap((f) =>
      runtimeImports(f).filter((m) => /modules\/bible-blocker|@\/data\//.test(m)).map((m) => `${f} -> ${m}`),
    );
    expect(offenders).toEqual([]);
  });
});
