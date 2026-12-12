import { isLockActive, lockPhase, minutesUntilLock, clampMinutes, clampDuration, secondsRemaining } from '@/lib/schedule';
import { tick, initialTimer, isDone, MAX_GAP_MS } from '@/lib/timer';

const at = (h: number, m = 0) => new Date(2026, 2, 10, h, m, 0);
const cfg = (over = {}) => ({ enabled: true, startMinutes: 6 * 60 + 30, completedDay: null, ...over });

describe('lock schedule', () => {
  it('is inactive before start', () => expect(isLockActive(cfg(), at(6, 29))).toBe(false));
  it('activates at the start minute', () => expect(isLockActive(cfg(), at(6, 30))).toBe(true));
  it('stays active until midnight', () => expect(isLockActive(cfg(), at(23, 59))).toBe(true));
  it('unlocks for the rest of the day once read', () => {
    expect(isLockActive(cfg({ completedDay: '2026-03-10' }), at(12))).toBe(false);
  });
  it('a completion from yesterday does not unlock today', () => {
    expect(isLockActive(cfg({ completedDay: '2026-03-09' }), at(12))).toBe(true);
  });
  it('disabled never locks', () => expect(isLockActive(cfg({ enabled: false }), at(12))).toBe(false));
  it('phases', () => {
    expect(lockPhase(cfg(), at(5))).toBe('waiting');
    expect(lockPhase(cfg(), at(9))).toBe('locked');
    expect(lockPhase(cfg({ completedDay: '2026-03-10' }), at(9))).toBe('unlocked');
    expect(lockPhase(cfg({ enabled: false }), at(9))).toBe('disabled');
  });
  it('minutes until lock', () => {
    expect(minutesUntilLock(cfg(), at(5, 30))).toBe(60);
    expect(minutesUntilLock(cfg(), at(9))).toBe(0);
    expect(minutesUntilLock(cfg({ completedDay: '2026-03-10' }), at(23, 0))).toBe(60 + 6 * 60 + 30);
  });
  it('clamps', () => {
    expect(clampMinutes(-15)).toBe(1425);
    expect(clampMinutes(1440 + 30)).toBe(30);
    expect(clampDuration(0)).toBe(1);
    expect(clampDuration(99)).toBe(60);
  });
  it('seconds remaining', () => {
    expect(secondsRemaining(5, 100)).toBe(200);
    expect(secondsRemaining(1, 999)).toBe(0);
  });
});

describe('reading timer', () => {
  it('accumulates only while counting', () => {
    let s = initialTimer();
    s = tick(s, 1000, true);
    s = tick(s, 1500, true);
    s = tick(s, 2000, false); // app backgrounded
    s = tick(s, 9000, true); // resume: first tick only arms
    s = tick(s, 9500, true);
    expect(s.elapsedMs).toBe(1000);
  });
  it('discards stalled gaps', () => {
    let s = tick(initialTimer(), 0, true);
    s = tick(s, MAX_GAP_MS + 1, true);
    expect(s.elapsedMs).toBe(0);
  });
  it('resumes from saved progress and detects completion', () => {
    let s = initialTimer(59_000);
    expect(isDone(s, 60)).toBe(false);
    s = tick(tick(s, 0, true), 1000, true);
    expect(isDone(s, 60)).toBe(true);
  });
});
