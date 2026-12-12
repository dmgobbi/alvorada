import { DAILY_VERSES, dailyVerseRef, widgetLock, widgetStreak, widgetVerses } from '@/lib/widget';
import { verseRange } from '@/lib/bible';
import { addDays } from '@/lib/dates';
import { widgetPayload } from '@/features/widget/widgetPayload';
import { INITIAL_FREEZES } from '@/lib/streak';
import { i18n } from '@/i18n';
import { LANGUAGES } from '@/i18n/languages';

describe('daily verse', () => {
  it.each([...LANGUAGES])('every widget verse exists and is short in %s', (lang) => {
    for (const r of DAILY_VERSES) {
      const text = verseRange(lang, r).join(' ');
      expect(text.length).toBeGreaterThan(10);
      expect(text.length).toBeLessThan(260);
    }
  });
  it('is the same for everyone on a day and rotates daily', () => {
    expect(dailyVerseRef('2026-11-12')).toBe(dailyVerseRef('2026-11-12'));
    expect(dailyVerseRef('2026-11-12')).not.toBe(dailyVerseRef('2026-11-13'));
    expect(dailyVerseRef('2025-06-01')).toBeDefined(); // before the epoch still resolves
  });
  it('ships a week ahead with references in the reader language', () => {
    const v = widgetVerses('pt', '2026-11-12');
    expect(v).toHaveLength(7);
    expect(v[6].day).toBe(addDays('2026-11-12', 6));
    expect(v[0].ref).toMatch(/\d+:\d+$/);
  });
});

describe('widget state rules (mirrored in WidgetState.kt)', () => {
  it('shows the stored streak while it can still be alive', () => {
    expect(widgetStreak(5, '2026-03-10', 0, '2026-03-10')).toBe(5);
    expect(widgetStreak(5, '2026-03-10', 0, '2026-03-11')).toBe(5);
    expect(widgetStreak(5, '2026-03-10', 0, '2026-03-12')).toBe(0);
    expect(widgetStreak(5, '2026-03-10', 2, '2026-03-13')).toBe(5); // two pauses can still cover it
    expect(widgetStreak(5, '2026-03-10', 2, '2026-03-14')).toBe(0);
    expect(widgetStreak(0, null, 2, '2026-03-14')).toBe(0);
  });
  it('words the lock: done today, waiting before the start time, otherwise read', () => {
    const at = (h: number) => new Date(2026, 2, 10, h);
    expect(widgetLock('2026-03-10', 390, at(5), '2026-03-10')).toBe('done');
    expect(widgetLock('2026-03-09', 390, at(5), '2026-03-10')).toBe('waiting');
    expect(widgetLock(null, 390, at(7), '2026-03-10')).toBe('read');
  });
});

describe('widget payload', () => {
  it('carries streak, last day, pauses and localized words', () => {
    const t = (k: string, p?: Record<string, unknown>) => i18n.t(k, { locale: 'pt', ...p });
    const history = { '2026-03-09': { seconds: 300, completedAt: 1 }, '2026-03-10': { seconds: 300, completedAt: 2 } };
    const p = widgetPayload({ history, freezes: INITIAL_FREEZES, lang: 'pt', now: new Date(2026, 2, 10, 9), t });
    expect(p).toMatchObject({ streak: 2, lastReadDay: '2026-03-10', bank: 2, labels: { read: 'Ler', done: 'Feito', at: 'Às %s', dayOne: 'dia', dayOther: 'dias' } });
    expect(p.verses[0].day).toBe('2026-03-10');
  });
});
