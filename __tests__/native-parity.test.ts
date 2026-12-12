/**
 * The lock rule and its clock guard live in TS (tested), Kotlin and Swift. Neither native language can be run by jest
 * (and Swift cannot even be compiled here), so these guards keep the native copies in step with lib/clockGuard.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { ROLLBACK_TOLERANCE_MS } from '@/lib/clockGuard';

const read = (f: string) => readFileSync(join(__dirname, '..', f), 'utf8');
const shared = 'modules/bible-blocker/ios/ScreenTimeShared.swift';
const kotlin = read('modules/bible-blocker/android/src/main/java/expo/modules/bibleblocker/BlockClock.kt');
const swift = read(shared);

describe('clock guard parity', () => {
  it('the Swift shared file is copied verbatim into both Screen Time extensions', () => {
    expect(read('targets/screentime-monitor/ScreenTimeShared.swift')).toBe(swift);
    expect(read('targets/screentime-shield/ScreenTimeShared.swift')).toBe(swift);
  });

  it('uses the same tolerance in all three languages', () => {
    expect(ROLLBACK_TOLERANCE_MS).toBe(10 * 60 * 1000);
    expect(kotlin).toMatch(/TOLERANCE_MS = 10 \* 60 \* 1000L/);
    expect(swift).toMatch(/toleranceSeconds: Double = 10 \* 60/);
  });

  it('projects from a monotonic clock that survives sleep and checks the boot', () => {
    expect(kotlin).toMatch(/SystemClock\.elapsedRealtime\(\)/);
    expect(kotlin).toMatch(/BOOT_COUNT/);
    expect(swift).toMatch(/clock_gettime_nsec_np\(CLOCK_MONOTONIC\)/);
    expect(swift).toMatch(/kern\.bootsessionuuid/);
  });

  it('every iOS decision reads the guarded clock and completes only today', () => {
    expect(swift).toMatch(/static func shouldBlock\(_ now: Date = ScreenTimeShared\.effectiveNow\(\)\)/);
    const module = read('modules/bible-blocker/ios/BibleBlockerModule.swift');
    expect(module).toMatch(/completionDay\(reported: day\)/);
    expect(module.match(/completionDay\(reported:/g)).toHaveLength(2); // markCompleted and configure
    expect(module).toMatch(/ScreenTimeShared\.clockKeys/); // reset() forgets the checkpoint
    expect(read('targets/screentime-monitor/MonitorExtension.swift')).toMatch(/completedToday\(\)/);
    expect(read('targets/screentime-monitor/MonitorExtension.swift')).not.toMatch(/todayKey\(\)/);
  });
});
