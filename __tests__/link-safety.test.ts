/**
 * Deep links, widget and notification taps can only open screens: they never mark the
 * day done, never change the lock, never touch purchases. Checked three ways: the link router, the completion
 * condition, and static guards over the JS call graph, the native sources and the module manifest.
 */
import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { READ_URL, routeForLink } from '@/lib/links';
import { shouldCompleteDay } from '@/lib/progress';

const root = join(__dirname, '..');
const read = (f: string) => readFileSync(join(root, f), 'utf8');
const walk = (dir: string): string[] =>
  readdirSync(join(root, dir)).flatMap((f) => {
    const p = join(dir, f);
    return statSync(join(root, p)).isDirectory() ? walk(p) : [p];
  });
const code = (f: string) => read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const callers = (files: string[], re: RegExp) => files.filter((f) => re.test(code(f)));
const jsFiles = [...walk('app'), ...walk('src')].filter((f) => /\.tsx?$/.test(f));
const kotlinDir = 'modules/bible-blocker/android/src/main/java/expo/modules/bibleblocker';
const kotlin = walk(kotlinDir).filter((f) => f.endsWith('.kt'));

describe('link router', () => {
  it('maps only bibleapp://read to the reader', () => {
    expect(routeForLink(READ_URL)).toBe('/read');
    expect(routeForLink('bibleapp:///read?x=1')).toBe('/read');
    expect(routeForLink('bibleapp://complete')).toBeNull();
    expect(routeForLink('bibleapp://read/../settings')).toBeNull();
    expect(routeForLink('https://evil.example/read')).toBeNull();
    expect(routeForLink(undefined)).toBeNull();
    expect(routeForLink({ url: READ_URL })).toBeNull();
  });
});

describe('finishing a day', () => {
  it('needs the foreground timer to reach the goal, whatever opened the screen', () => {
    const base = { seconds: 300, targetSeconds: 300, alreadyDone: false, done: false };
    expect(shouldCompleteDay(base)).toBe(true);
    expect(shouldCompleteDay({ ...base, seconds: 299 })).toBe(false); // opening the reader alone does nothing
    expect(shouldCompleteDay({ ...base, alreadyDone: true })).toBe(false);
    expect(shouldCompleteDay({ ...base, done: true })).toBe(false);
    expect(shouldCompleteDay({ ...base, targetSeconds: 0, seconds: 0 })).toBe(false);
  });

  it('only the reading screen completes a day, only completeReading lifts the native lock', () => {
    expect(callers(jsFiles, /\bcompleteReading\(/).sort()).toEqual(['app/read.tsx', 'src/features/reading/completeReading.ts']);
    expect(callers(jsFiles, /\.markCompleted\(/).sort()).toEqual(['src/features/reading/completeReading.ts', 'src/services/blocking/android.ts', 'src/services/blocking/ios.ts']);
    expect(callers(jsFiles, /\bapplyCompletion\b/).sort()).toEqual(['app/read.tsx', 'src/store/useAppStore.ts']);
    expect(code('app/read.tsx')).toMatch(/shouldCompleteDay\(/);
  });

  it('link entry points route to screens only', () => {
    expect(code('app/_layout.tsx')).toMatch(/routeForLink\(/);
    expect(code('app/_layout.tsx')).not.toMatch(/markCompleted|applyCompletion|setBlockingEnabled|completeReading/);
  });
});

describe('native entry points', () => {
  it('only the module bridge clears the lock natively', () => {
    expect(callers(kotlin, /\bmarkCompleted\(/).map((f) => f.split('/').pop()).sort()).toEqual(['BibleBlockerModule.kt', 'BlockState.kt']);
  });

  it('the widget and the read-first screen only open the reader, the launcher or home', () => {
    for (const f of ['AlvoradaWidget.kt', 'BlockActivity.kt', 'BlockView.kt', 'BlockOverlay.kt']) {
      const src = code(`${kotlinDir}/${f}`);
      expect(src).not.toMatch(/markCompleted|BlockState\.save|putString\("completedDay"|putBoolean\("enabled"/);
      const actions = [...src.matchAll(/Intent\(\s*Intent\.(ACTION_[A-Z_]+)/g)].map((m) => m[1]);
      expect(actions.every((a) => a === 'ACTION_VIEW' || a === 'ACTION_MAIN')).toBe(true);
      for (const m of src.matchAll(/Uri\.parse\("([^"]+)"\)/g)) expect(m[1]).toBe(READ_URL);
    }
  });

  it('every PendingIntent is immutable', () => {
    for (const f of kotlin) {
      for (const m of code(f).matchAll(/PendingIntent\.get\w+\(([^\n]*)\)/g)) expect(m[1]).toMatch(/FLAG_IMMUTABLE/);
    }
  });

  it('exports only the boot receiver; the watchdog, alarm, widget and block screen stay private, no accessibility service', () => {
    const manifest = read('modules/bible-blocker/android/src/main/AndroidManifest.xml').replace(/<!--[\s\S]*?-->/g, '');
    const components = [...manifest.matchAll(/<(activity|service|receiver|provider)\b([\s\S]*?)>/g)].map((m) => ({
      kind: m[1], name: /android:name="([^"]+)"/.exec(m[2])?.[1], exported: /android:exported="true"/.test(m[2]), permission: /android:permission="([^"]+)"/.exec(m[2])?.[1],
    }));
    expect(components.filter((c) => c.exported).map((c) => c.name)).toEqual(['.BootReceiver']);
    expect(manifest).not.toMatch(/AccessibilityService|BIND_ACCESSIBILITY_SERVICE/);
    expect(components.find((c) => c.name === '.LockAlarmReceiver')?.exported).toBe(false);
    expect(components.find((c) => c.name === '.Watchdog')?.exported).toBe(false);
    expect(components.find((c) => c.name === '.AlvoradaWidget')?.exported).toBe(false);
    expect(components.find((c) => c.name === '.BlockActivity')?.exported).toBe(false);
    expect(manifest).not.toMatch(/QUERY_ALL_PACKAGES/);
  });

  it('the boot receiver only restarts the watchdog', () => {
    const src = code(`${kotlinDir}/BootReceiver.kt`);
    expect(src).toMatch(/Watchdog\.ensure/);
    expect(src).not.toMatch(/BlockState\.(save|markCompleted|clear)|putString|putBoolean/);
  });

  it('asks for exactly the three toggles (plus service plumbing), never USE_EXACT_ALARM or Accessibility', () => {
    const manifest = read('modules/bible-blocker/android/src/main/AndroidManifest.xml');
    const perms = [...manifest.matchAll(/uses-permission android:name="android\.permission\.(\w+)"/g)].map((m) => m[1]).sort();
    expect(perms).toEqual(['FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_SPECIAL_USE', 'PACKAGE_USAGE_STATS', 'RECEIVE_BOOT_COMPLETED', 'SCHEDULE_EXACT_ALARM', 'SYSTEM_ALERT_WINDOW']);
    expect(kotlin.some((f) => /AccessibilityService/.test(code(f)))).toBe(false);
  });

  it('the boot and alarm receivers only re-arm the watchdog', () => {
    const src = code(`${kotlinDir}/LockAlarm.kt`);
    expect(src).toMatch(/Watchdog\.ensure/);
    expect(src).not.toMatch(/BlockState\.(save|markCompleted|clear)|putString|putBoolean/);
  });
});

describe('no logging in release', () => {
  it('app and native code write nothing to the device log (Swift only behind #if DEBUG)', () => {
    expect(callers(jsFiles, /\bconsole\.\w+\(/)).toEqual([]);
    expect(callers(kotlin, /\b(Log\.[vdiwe]|println)\(/)).toEqual([]);
    const swift = [...walk('modules/bible-blocker/ios'), ...walk('targets')].filter((f) => f.endsWith('.swift'));
    for (const f of swift) {
      const src = read(f);
      for (const m of src.matchAll(/\b(NSLog|print|os_log)\(/g)) {
        const before = src.slice(0, m.index);
        expect((before.match(/#if DEBUG/g) ?? []).length).toBeGreaterThan((before.match(/#endif/g) ?? []).length);
      }
    }
  });
});

describe('reduced motion and dynamic type', () => {
  it('entrance motion follows the OS setting and confetti is skipped', () => {
    expect(read('src/components/ui.tsx')).toMatch(/reduceMotion\(ReduceMotion\.System\)/);
    expect(read('src/components/Celebration.tsx')).toMatch(/useReducedMotion\(\)[\s\S]*if \(reduce\) return null/);
  });
  it('no animation opts out of the OS setting', () => {
    expect(callers(jsFiles, /ReduceMotion\.Never/)).toEqual([]);
  });
  it('only display text is capped, at 1.3x; nothing disables font scaling except the tab labels', () => {
    expect(read('src/components/ui.tsx')).toMatch(/DISPLAY_MAX_SCALE = 1\.3/);
    expect(callers(jsFiles, /allowFontScaling=\{false\}/)).toEqual([]);
    expect(callers(jsFiles, /tabBarAllowFontScaling: false/)).toEqual(['app/(tabs)/_layout.tsx']);
  });
});
