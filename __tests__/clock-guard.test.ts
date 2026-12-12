import { ROLLBACK_TOLERANCE_MS, completionDay, effectiveLocal, localParts, nextCheckpoint } from '@/lib/clockGuard';

const H = 3600_000;
const at = (h: number, day = 10) => Date.UTC(2026, 2, day, h); // local millis
const cp = { local: at(7), elapsed: 1_000 * H, boot: 5 };

describe('clock guard (mirrored in BlockClock.kt)', () => {
  it('trusts the wall clock when time and zone are automatic', () => {
    expect(effectiveLocal(cp, { local: at(5), elapsed: 1_000 * H + 60_000, boot: 5, trusted: true })).toBe(at(5));
  });
  it('ignores a manual rollback to before the lock time within a boot', () => {
    // at 07:00 the lock was open; one minute later the user sets the clock to 05:00
    const eff = effectiveLocal(cp, { local: at(5), elapsed: 1_000 * H + 60_000, boot: 5, trusted: false });
    expect(eff).toBe(at(7) + 60_000);
    expect(localParts(eff)).toEqual({ day: '2026-03-10', minutes: 421 });
  });
  it('ignores a rollback to yesterday (already read) and a westward zone change', () => {
    const eff = effectiveLocal(cp, { local: at(9, 9), elapsed: 1_000 * H + 2 * H, boot: 5, trusted: false });
    expect(localParts(eff).day).toBe('2026-03-10');
  });
  it('accepts small corrections and forward jumps as they are', () => {
    expect(effectiveLocal(cp, { local: at(7) + 60_000 - ROLLBACK_TOLERANCE_MS + 1, elapsed: 1_000 * H + 60_000, boot: 5, trusted: false }))
      .toBe(at(7) + 60_000 - ROLLBACK_TOLERANCE_MS + 1);
    expect(effectiveLocal(cp, { local: at(7, 12), elapsed: 1_000 * H + 60_000, boot: 5, trusted: false })).toBe(at(7, 12));
  });
  it('does not let time fall behind the last moment seen across a reboot', () => {
    expect(effectiveLocal(cp, { local: at(5), elapsed: 30_000, boot: 6, trusted: false })).toBe(at(7));
    expect(effectiveLocal(cp, { local: at(8), elapsed: 30_000, boot: 6, trusted: false })).toBe(at(8));
  });
  it('uses the wall clock on first run', () => {
    expect(effectiveLocal(null, { local: at(5), elapsed: 1, boot: 1, trusted: false })).toBe(at(5));
  });
  it('checkpoints the effective time', () => {
    expect(nextCheckpoint({ local: at(5), elapsed: 9, boot: 2, trusted: false }, at(7))).toEqual({ local: at(7), elapsed: 9, boot: 2 });
  });
});

describe('completion day', () => {
  it('clears the effective day for a report of today, and nothing else', () => {
    expect(completionDay('2026-03-10', '2026-03-10', '2026-03-10')).toBe('2026-03-10');
    expect(completionDay('2026-03-09', '2026-03-09', '2026-03-10')).toBe('2026-03-10'); // clock rolled back: still clears the real day
    expect(completionDay('2026-03-11', '2026-03-10', '2026-03-10')).toBeNull(); // no banking a future day
    expect(completionDay('2026-03-01', '2026-03-10', '2026-03-10')).toBeNull();
  });
});
