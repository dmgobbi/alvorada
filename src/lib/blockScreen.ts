import type { Verse } from './bible';

/**
 * Copy rules for the native "Leia primeiro" screen (mirrored in modules/bible-blocker/android/.../BlockCopy.kt and
 * Detector.kt; `__tests__/block-screen.test.ts` checks the constants on both sides).
 */

/** App labels longer than this are cut with an ellipsis so the "can wait" line stays one line. */
export const MAX_LABEL = 24;

/**
 * "Instagram pode esperar." from a template with `%s` and the blocked app's label. null when there is no usable label
 * (missing, blank, or a raw package name such as com.instagram.android), so the screen falls back to the generic body.
 */
export function canWaitLine(template: string, label: string | null | undefined): string | null {
  const l = (label ?? '').replace(/\s+/g, ' ').trim();
  if (!l || !template.includes('%s')) return null;
  if (/^[a-z][\w]*(\.[\w]+)+$/i.test(l) && !l.includes(' ')) return null; // a package name, not a label
  const cut = [...l].length > MAX_LABEL ? [...l].slice(0, MAX_LABEL - 1).join('').trimEnd() + '…' : l;
  return template.replace('%s', cut);
}

/** A verse fits the screen (two short lines) when it is at most this many characters. */
export const MAX_VERSE_CHARS = 88;
/** Only the opening verses of today's chapter are considered, so the line still belongs to the reading ahead. */
export const VERSE_SCAN = 6;

/** The morning verse used when today's chapter opens with long verses: Lamentations 3:23. */
export const FALLBACK_VERSE = { book: 'lam', chapter: 3, n: 23 } as const;

/**
 * The verse shown under the body: the first short verse among the opening verses of today's planned chapter, or null
 * (the caller then uses FALLBACK_VERSE from the bundled Bible). Verses keep their real number; never invented.
 */
export function pickBlockVerse(chapter: readonly Verse[]): Verse | null {
  return chapter.slice(0, VERSE_SCAN).find((v) => v.text.trim().length > 0 && v.text.length <= MAX_VERSE_CHARS) ?? null;
}

/** After the shield loses focus or stops, how long before it may be raised again for the same app. */
export const REASSERT_MS = 2000;

/**
 * Should the shield re-assert itself? Only when the lock is still on, the blocked app is the one in front again, and the
 * last re-assert is at least REASSERT_MS ago (a clock that ran backwards never freezes it). Keeps it from looping.
 */
export function shouldReassert(i: { foreground: string | null; blocked: string | null; lockActive: boolean; lastAt: number; now: number }): boolean {
  if (!i.lockActive || !i.blocked || i.foreground !== i.blocked) return false;
  const since = i.now - i.lastAt;
  return since < 0 || since >= REASSERT_MS;
}
