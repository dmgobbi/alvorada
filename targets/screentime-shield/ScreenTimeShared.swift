import Foundation
import Darwin

// Shared lock state and rule for the app module and the Screen Time extensions. This file is copied verbatim into
// targets/screentime-monitor and targets/screentime-shield (a jest test keeps the copies identical).
// UNCOMPILED in this repo's CI: there is no Mac here. Build with Xcode or EAS before relying on it.
enum ScreenTimeShared {
  static let group = "group.com.example.alvorada"
  static var defaults: UserDefaults { UserDefaults(suiteName: group) ?? .standard }

  static var enabled: Bool { defaults.bool(forKey: "enabled") }
  static var startMinutes: Int { defaults.object(forKey: "start") as? Int ?? 390 }
  static var completedDay: String? { defaults.string(forKey: "completedDay") }
  static var title: String { defaults.string(forKey: "title") ?? "Read first" }
  static var body: String { defaults.string(forKey: "body") ?? "Finish your daily reading to open this app." }

  /// Keys this file writes for the clock guard (removed by the module's reset()).
  static let clockKeys = ["cpLocal", "cpElapsed", "cpBoot"]

  static func todayKey(_ now: Date = Date()) -> String {
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_US_POSIX")
    f.dateFormat = "yyyy-MM-dd"
    return f.string(from: now)
  }

  // MARK: clock-rollback guard (same rule as src/lib/clockGuard.ts and BlockClock.kt)

  /// Backwards corrections smaller than this are taken as they are (ROLLBACK_TOLERANCE_MS).
  static let toleranceSeconds: Double = 10 * 60

  /// Seconds since boot, monotonic and counting through sleep (CLOCK_MONOTONIC on Darwin).
  static func monotonicSeconds() -> Double { Double(clock_gettime_nsec_np(CLOCK_MONOTONIC)) / 1_000_000_000 }

  /// Identifies the current boot, so a projection never spans a reboot.
  static func bootSession() -> String {
    var size = 0
    if sysctlbyname("kern.bootsessionuuid", nil, &size, nil, 0) == 0, size > 0 {
      var buf = [CChar](repeating: 0, count: size)
      if sysctlbyname("kern.bootsessionuuid", &buf, &size, nil, 0) == 0 { return String(cString: buf) }
    }
    var tv = timeval()
    var len = MemoryLayout<timeval>.size
    sysctlbyname("kern.boottime", &tv, &len, nil, 0)
    return String(tv.tv_sec)
  }

  /// The moment the lock rule uses. The lock's "now" never runs backwards: within a boot it is projected from the
  /// monotonic clock, across a reboot it cannot fall behind the last moment seen. iOS exposes no "set time
  /// automatically" flag to apps, so unlike Android the guard is always on (a westward trip keeps the origin's
  /// clock for the lock until the local clock catches up).
  static func effectiveNow() -> Date {
    let wall = Date()
    let offset = Double(TimeZone.current.secondsFromGMT(for: wall))
    let local = wall.timeIntervalSince1970 + offset
    let elapsed = monotonicSeconds()
    let boot = bootSession()
    let d = defaults
    var effective = local
    var sameBoot = false
    var stale = true
    if let cpLocal = d.object(forKey: "cpLocal") as? Double, let cpElapsed = d.object(forKey: "cpElapsed") as? Double {
      sameBoot = d.string(forKey: "cpBoot") == boot && elapsed >= cpElapsed
      let floor = sameBoot ? cpLocal + (elapsed - cpElapsed) : cpLocal
      if local < floor - toleranceSeconds { effective = floor }
      stale = !sameBoot || effective != local || elapsed - cpElapsed > 60
    }
    if stale {
      d.set(effective, forKey: "cpLocal")
      d.set(elapsed, forKey: "cpElapsed")
      d.set(boot, forKey: "cpBoot")
    }
    return Date(timeIntervalSince1970: effective - offset)
  }

  /// Day a "reading completed" report clears (completionDay() in src/lib/clockGuard.ts): today only, mapped to the
  /// lock's effective day; nil for any other day, so a future day can never be banked.
  static func completionDay(reported: String) -> String? {
    let effective = todayKey(effectiveNow())
    return reported == todayKey(Date()) || reported == effective ? effective : nil
  }

  /// True when today (by the guarded clock) is already read.
  static func completedToday() -> Bool { completedDay == todayKey(effectiveNow()) }

  /// Same rule as src/lib/schedule.ts#isLockActive: window = [start, midnight), off once read today.
  static func shouldBlock(_ now: Date = ScreenTimeShared.effectiveNow()) -> Bool {
    guard enabled else { return false }
    if completedDay == todayKey(now) { return false }
    let c = Calendar.current.dateComponents([.hour, .minute], from: now)
    return (c.hour ?? 0) * 60 + (c.minute ?? 0) >= startMinutes
  }
}
