import { FALLBACK_VERSE, MAX_LABEL, MAX_VERSE_CHARS, REASSERT_MS, canWaitLine, pickBlockVerse, shouldReassert } from '@/lib/blockScreen';
import { getVerses } from '@/lib/bible';

describe('"can wait" line', () => {
  it('names the blocked app in each language template', () => {
    expect(canWaitLine('%s pode esperar.', 'Instagram')).toBe('Instagram pode esperar.');
    expect(canWaitLine('%s can wait.', '  TikTok ')).toBe('TikTok can wait.');
    expect(canWaitLine('%s puede esperar.', 'YouTube\nMusic')).toBe('YouTube Music puede esperar.');
  });
  it('falls back (null) without a usable label', () => {
    expect(canWaitLine('%s pode esperar.', null)).toBeNull();
    expect(canWaitLine('%s pode esperar.', '   ')).toBeNull();
    expect(canWaitLine('%s pode esperar.', 'com.instagram.android')).toBeNull();
    expect(canWaitLine('pode esperar.', 'Instagram')).toBeNull();
  });
  it('cuts long labels to one line', () => {
    const line = canWaitLine('%s can wait.', 'A Very Long Social Network Name Indeed')!;
    expect([...line.replace(' can wait.', '')].length).toBe(MAX_LABEL);
    expect(line).toMatch(/… can wait\.$/);
  });
});

describe('verse under the body', () => {
  it('takes the first short verse of today\'s chapter, keeping its real number', () => {
    const v = pickBlockVerse([{ n: 1, text: 'x'.repeat(200) }, { n: 2, text: 'Curto.' }]);
    expect(v).toEqual({ n: 2, text: 'Curto.' });
  });
  it('returns null when the opening verses are all long, so the fallback is used', () => {
    expect(pickBlockVerse(Array.from({ length: 8 }, (_, i) => ({ n: i + 1, text: 'x'.repeat(MAX_VERSE_CHARS + 1) })))).toBeNull();
    expect(pickBlockVerse([])).toBeNull();
  });
  it('the fallback morning verse exists and is short in every bundled translation', () => {
    for (const lang of ['pt', 'en', 'es'] as const) {
      const v = getVerses(lang, FALLBACK_VERSE.book, FALLBACK_VERSE.chapter).find((x) => x.n === FALLBACK_VERSE.n);
      expect(v?.text.length).toBeGreaterThan(0);
      expect(v!.text.length).toBeLessThanOrEqual(MAX_VERSE_CHARS);
    }
  });
});

describe('re-assert debounce', () => {
  const base = { foreground: 'com.instagram.android', blocked: 'com.instagram.android', lockActive: true, lastAt: 0, now: 10_000 };
  it('raises the shield again when the blocked app is back in front', () => {
    expect(shouldReassert(base)).toBe(true);
  });
  it('not while debounced, and never for another app, after reading, or without a blocked app', () => {
    expect(shouldReassert({ ...base, lastAt: base.now - REASSERT_MS + 1 })).toBe(false);
    expect(shouldReassert({ ...base, lastAt: base.now - REASSERT_MS })).toBe(true);
    expect(shouldReassert({ ...base, foreground: 'expo.alvorada' })).toBe(false);
    expect(shouldReassert({ ...base, lockActive: false })).toBe(false);
    expect(shouldReassert({ ...base, blocked: null })).toBe(false);
  });
  it('a clock that ran backwards does not freeze it', () => {
    expect(shouldReassert({ ...base, lastAt: base.now + 60_000 })).toBe(true);
  });
});

describe('Kotlin mirror (BlockCopy.kt, Detector.kt)', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { readFileSync } = require('fs') as typeof import('fs');
  const dir = `${__dirname}/../modules/bible-blocker/android/src/main/java/expo/modules/bibleblocker`;
  it('uses the same label limit and re-assert debounce', () => {
    expect(readFileSync(`${dir}/BlockCopy.kt`, 'utf8')).toMatch(new RegExp(`MAX_LABEL = ${MAX_LABEL}\\b`));
    expect(readFileSync(`${dir}/Detector.kt`, 'utf8')).toMatch(new RegExp(`REASSERT_MS = ${REASSERT_MS}L`));
  });
  it('the shield builds its copy through BlockCopy and re-asserts through the detector', () => {
    expect(readFileSync(`${dir}/BlockView.kt`, 'utf8')).toMatch(/BlockCopy\.canWait\(/);
    expect(readFileSync(`${dir}/BlockActivity.kt`, 'utf8')).toMatch(/Detector\.shouldReassert\(/);
    expect(readFileSync(`${dir}/BlockActivity.kt`, 'utf8')).toMatch(/OnBackPressedCallback/);
    expect(readFileSync(`${dir}/BlockActivity.kt`, 'utf8')).not.toMatch(/override fun onBackPressed/);
  });
});
