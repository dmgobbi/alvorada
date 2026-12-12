/**
 * Secrets hygiene: nothing tracked in git may contain a secret key, token or private key,
 * and the config refuses a secret key passed where a public RevenueCat SDK key is expected.
 */
import { execSync } from 'child_process';
import { readFileSync } from 'fs';
import { join } from 'path';
import { assertPublicSdkKey } from '../plugins/publicKeys';

const root = join(__dirname, '..');
const patterns: [string, RegExp][] = [
  ['RevenueCat secret key', /\bsk_[A-Za-z0-9]{20,}\b/],
  ['private key block', /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
  ['service-account JSON', /"type"\s*:\s*"service_account"/],
  ['GitHub token', /\bgh[pousr]_[A-Za-z0-9]{30,}\b/],
  ['Google API key', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['committed RevenueCat public key', /\b(?:appl|goog)_[A-Za-z0-9]{20,}\b/],
];

describe('secrets', () => {
  it('no tracked file contains a credential', () => {
    const files = execSync('git ls-files', { cwd: root, encoding: 'utf8' }).split('\n')
      .filter((f) => f && !f.startsWith('src/data/') && !/\.(png|jpg|ttf|apk)$/.test(f) && f !== '__tests__/secrets.test.ts');
    const hits = files.flatMap((f) => {
      const text = readFileSync(join(root, f), 'latin1');
      return patterns.filter(([, re]) => re.test(text)).map(([name]) => `${f}: ${name}`);
    });
    expect(hits).toEqual([]);
  });

  it('accepts only public RevenueCat SDK keys for EXPO_PUBLIC_RC_*', () => {
    expect(assertPublicSdkKey('EXPO_PUBLIC_RC_IOS_KEY', '')).toBe('');
    expect(assertPublicSdkKey('EXPO_PUBLIC_RC_IOS_KEY', 'appl_abcDEF123')).toBe('appl_abcDEF123');
    expect(assertPublicSdkKey('EXPO_PUBLIC_RC_ANDROID_KEY', 'goog_abcDEF123')).toBe('goog_abcDEF123');
    expect(() => assertPublicSdkKey('EXPO_PUBLIC_RC_IOS_KEY', 'sk_live_abc')).toThrow(/secret/);
    expect(() => assertPublicSdkKey('EXPO_PUBLIC_RC_ANDROID_KEY', 'appl_wrongplatform')).toThrow();
  });
});
