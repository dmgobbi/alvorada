import { todayView } from '@/features/today/todayView';
import { monthGrid, shiftMonth } from '@/lib/calendar';
import { blockVerse, buildBlockingConfig } from '@/features/lock/buildConfig';
import { getVerses } from '@/lib/bible';

const at = (h: number, m = 0) => new Date(2026, 2, 10, h, m, 0);
const entry = { seconds: 300, completedAt: 1 };
const base = {
  history: {}, completedDay: null as string | null, startMinutes: 390, durationMinutes: 5,
  secondsToday: 0, blockingEnabled: true, selectionCount: 2, now: at(9),
};

describe('todayView', () => {
  it('first run: nothing in history', () => {
    const v = todayView(base);
    expect(v.firstRun).toBe(true);
    expect(v.streak).toBe(0);
    expect(v.cta).toBe('start');
  });
  it('locked after the start time with apps selected', () => {
    expect(todayView(base).phase).toBe('locked');
    expect(todayView({ ...base, now: at(5) }).phase).toBe('waiting');
    expect(todayView({ ...base, now: at(5) }).untilLockMinutes).toBe(90);
  });
  it('is disabled when blocking is off or no apps are chosen', () => {
    expect(todayView({ ...base, blockingEnabled: false }).phase).toBe('disabled');
    expect(todayView({ ...base, selectionCount: 0 }).phase).toBe('disabled');
    expect(todayView({ ...base, selectionCount: 0 }).needsSetup).toBe(true);
    expect(todayView(base).needsSetup).toBe(false);
  });
  it('one quiet lock row: off when the lock is wanted but cannot run, fragile after a measured failure', () => {
    expect(todayView(base).lockRow).toBe('none');
    expect(todayView({ ...base, health: 'ok' }).lockRow).toBe('none');
    expect(todayView({ ...base, selectionCount: 0 }).lockRow).toBe('off');
    // permissions skipped in onboarding or revoked later
    expect(todayView({ ...base, health: 'broken' }).lockRow).toBe('off');
    expect(todayView({ ...base, health: 'warn' }).lockRow).toBe('fragile');
    // the user turned the lock off on purpose: the plain lock-state row says so, nothing nags
    expect(todayView({ ...base, blockingEnabled: false, health: 'broken' }).lockRow).toBe('none');
  });
  it('continue once some reading is done, remaining counts down', () => {
    const v = todayView({ ...base, secondsToday: 120 });
    expect(v.cta).toBe('continue');
    expect(v.remainingSeconds).toBe(180);
    expect(v.minutesLeft).toBe(3);
  });
  it('after completion: unlocked, readAgain, streak counts today', () => {
    const v = todayView({ ...base, history: { '2026-03-09': entry, '2026-03-10': entry }, completedDay: '2026-03-10', secondsToday: 300 });
    expect(v.phase).toBe('unlocked');
    expect(v.cta).toBe('readAgain');
    expect(v.streak).toBe(2);
    expect(v.doneToday).toBe(true);
    expect(v.firstRun).toBe(false);
  });
  it('streak is alive but 0 days read today keeps yesterday count', () => {
    const v = todayView({ ...base, history: { '2026-03-08': entry, '2026-03-09': entry } });
    expect(v.streak).toBe(2);
    expect(v.doneToday).toBe(false);
  });
  it('greeting follows the hour', () => {
    expect(todayView({ ...base, now: at(8) }).greeting).toBe('morning');
    expect(todayView({ ...base, now: at(13) }).greeting).toBe('day');
    expect(todayView({ ...base, now: at(20) }).greeting).toBe('evening');
  });
});

describe('monthGrid', () => {
  it('pads to whole weeks starting on Sunday', () => {
    const g = monthGrid(2026, 2); // March 2026 starts on a Sunday
    expect(g[0]).toBe(1);
    expect(g.filter(Boolean)).toHaveLength(31);
    expect(g.length % 7).toBe(0);
  });
  it('leaves leading blanks for a mid-week start', () => {
    const g = monthGrid(2026, 10); // November 2026 starts on a Sunday
    expect(g[0]).toBe(1);
    const feb = monthGrid(2026, 1); // February 2026 starts on a Sunday too; use June 2026 (Monday)
    expect(feb.filter(Boolean)).toHaveLength(28);
    const june = monthGrid(2026, 5);
    expect(june[0]).toBeNull();
    expect(june[1]).toBe(1);
  });
  it('knows leap years', () => expect(monthGrid(2028, 1).filter(Boolean)).toHaveLength(29));
  it('shifts across year boundaries', () => {
    expect(shiftMonth({ y: 2026, m: 11 }, 1)).toEqual({ y: 2027, m: 0 });
    expect(shiftMonth({ y: 2026, m: 0 }, -1)).toEqual({ y: 2025, m: 11 });
  });
});

describe('buildBlockingConfig', () => {
  const t = (k: string, o?: Record<string, unknown>) => (o?.count ? `${k}:${o.count}` : k);
  it('translates the strings and carries the lock state', () => {
    const c = buildBlockingConfig({ blockingEnabled: true, startMinutes: 390, durationMinutes: 7, completedDay: '2026-03-10', selection: { ids: ['a'], count: 1 }, lang: 'pt', planId: 'starter', cursor: 0 }, t);
    expect(c).toEqual({
      enabled: true, startMinutes: 390, durationMinutes: 7, completedDay: '2026-03-10', selection: { ids: ['a'], count: 1 },
      strings: {
        title: 'blocking.overlay.title', body: 'blocking.overlay.body:7', readLabel: 'blocking.overlay.read', homeLabel: 'blocking.overlay.home',
        notifTitle: 'blocking.watchdog.title', notifBody: 'blocking.watchdog.body', canWait: 'blocking.overlay.canWait',
        verse: getVerses('pt', 'jhn', 1)[0].text, verseRef: 'João 1:1',
      },
    });
  });
  it('the verse follows today\'s chapter and language, with the morning fallback for long openings', () => {
    expect(blockVerse('en', 'starter', 0).ref).toBe('John 1:1');
    // Genesis 1 if one of its first six verses is short enough, otherwise the Lamentations 3:23 fallback
    const long = blockVerse('pt', 'wholeBible', 0);
    expect(long.text.length).toBeLessThanOrEqual(88);
    expect(long.ref).toMatch(/^(Gênesis 1:\d+|Lamentações 3:23)$/);
  });
});

describe('todayView with streak pauses', () => {
  const hist = { '2026-03-08': entry };
  it('keeps the streak across a paused day and says so once, on that day', () => {
    const v = todayView({ ...base, history: hist, frozen: ['2026-03-09'], freezeNotice: { day: '2026-03-10', left: 1 } });
    expect(v.streak).toBe(1);
    expect(v.pauseNotice).toBe(1);
    expect(todayView({ ...base, history: hist, frozen: ['2026-03-09'], freezeNotice: { day: '2026-03-09', left: 1 } }).pauseNotice).toBeNull();
    expect(todayView({ ...base, history: hist }).streak).toBe(0);
  });
});
