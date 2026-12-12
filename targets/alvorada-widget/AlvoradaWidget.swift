import SwiftUI
import WidgetKit

// Home-screen and lock-screen widget: today's verse, the streak numeral and a one-word lock state.
// The app writes JSON (src/lib/widget via BibleBlockerModule.updateWidget) into the shared App Group; the lock word is
// computed here from "completedDay" / "start" with the same rule as src/lib/widget.ts and WidgetState.kt.

private let group = "group.com.example.alvorada"
private var shared: UserDefaults { UserDefaults(suiteName: group) ?? .standard }

struct WidgetVerse: Decodable { let day: String; let text: String; let ref: String }
struct WidgetLabels: Decodable { let read: String; let done: String; let at: String; let dayOne: String; let dayOther: String }
struct WidgetData: Decodable { let verses: [WidgetVerse]; let streak: Int; let lastReadDay: String?; let bank: Int; let labels: WidgetLabels }

enum LockWord { case done, waiting(String), read }

struct AlvoradaEntry: TimelineEntry {
  let date: Date
  let data: WidgetData?
  let verse: WidgetVerse?
  let streak: Int
  let lock: LockWord
}

private func dayKey(_ d: Date) -> String {
  let f = DateFormatter()
  f.calendar = Calendar(identifier: .gregorian)
  f.locale = Locale(identifier: "en_US_POSIX")
  f.dateFormat = "yyyy-MM-dd"
  return f.string(from: d)
}

private func daysBetween(_ a: String, _ b: String) -> Int {
  let f = DateFormatter()
  f.locale = Locale(identifier: "en_US_POSIX")
  f.dateFormat = "yyyy-MM-dd"
  guard let da = f.date(from: a), let db = f.date(from: b) else { return Int.max }
  return Calendar.current.dateComponents([.day], from: da, to: db).day ?? Int.max
}

private func entry(at date: Date) -> AlvoradaEntry {
  let data = shared.string(forKey: "widget").flatMap { $0.data(using: .utf8) }.flatMap { try? JSONDecoder().decode(WidgetData.self, from: $0) }
  let today = dayKey(date)
  let verse = data.flatMap { d in d.verses.first { $0.day == today } ?? d.verses.last { $0.day < today } ?? d.verses.first }
  var streak = 0
  if let d = data, let last = d.lastReadDay, d.streak > 0, daysBetween(last, today) <= 1 + d.bank { streak = d.streak }
  let start = shared.object(forKey: "start") as? Int ?? 390
  let minutes = Calendar.current.component(.hour, from: date) * 60 + Calendar.current.component(.minute, from: date)
  let lock: LockWord
  if shared.string(forKey: "completedDay") == today { lock = .done }
  else if minutes < start { lock = .waiting(String(format: "%02d:%02d", start / 60, start % 60)) }
  else { lock = .read }
  return AlvoradaEntry(date: date, data: data, verse: verse, streak: streak, lock: lock)
}

struct Provider: TimelineProvider {
  func placeholder(in context: Context) -> AlvoradaEntry { entry(at: Date()) }
  func getSnapshot(in context: Context, completion: @escaping (AlvoradaEntry) -> Void) { completion(entry(at: Date())) }
  func getTimeline(in context: Context, completion: @escaping (Timeline<AlvoradaEntry>) -> Void) {
    let now = Date()
    let cal = Calendar.current
    let start = shared.object(forKey: "start") as? Int ?? 390
    let lockAt = cal.date(bySettingHour: start / 60, minute: start % 60, second: 0, of: now)
    let midnight = cal.startOfDay(for: cal.date(byAdding: .day, value: 1, to: now) ?? now)
    var dates = [now]
    if let l = lockAt, l > now { dates.append(l) }
    dates.append(midnight)
    completion(Timeline(entries: dates.map(entry(at:)), policy: .after(midnight)))
  }
}

// Rubric & Vellum palette (src/theme/tokens.ts), light and dark.
private func tone(_ light: UInt32, _ dark: UInt32) -> Color {
  func ui(_ hex: UInt32) -> UIColor {
    UIColor(red: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255, blue: CGFloat(hex & 0xFF) / 255, alpha: 1)
  }
  return Color(UIColor { $0.userInterfaceStyle == .dark ? ui(dark) : ui(light) })
}
private let vellum = tone(0xF6EEDF, 0x16110D)
private let ink = tone(0x2A1F17, 0xF1E6D2)
private let inkSoft = tone(0x66554A, 0xB9AA93)
private let rubric = tone(0xB3361F, 0xE5674F)
private let onRubric = tone(0xFBF3E6, 0x1C0E09)
private let moss = tone(0x4D6B3A, 0x9DBE82)
private let sunk = tone(0xEDE2CE, 0x100C09)

struct LockPill: View {
  let lock: LockWord
  let labels: WidgetLabels?
  var body: some View {
    let (text, fg, bg): (String, Color, Color) = {
      switch lock {
      case .done: return (labels?.done ?? "", moss, sunk)
      case .waiting(let t): return ((labels?.at ?? "%s").replacingOccurrences(of: "%s", with: t), inkSoft, sunk)
      case .read: return (labels?.read ?? "", onRubric, rubric)
      }
    }()
    Text(text).font(.system(size: 13, weight: .semibold)).foregroundColor(fg)
      .padding(.horizontal, 10).padding(.vertical, 4).background(Capsule().fill(bg))
  }
}

struct AlvoradaWidgetView: View {
  @Environment(\.widgetFamily) var family
  let entry: AlvoradaEntry

  var unit: String { entry.streak == 1 ? (entry.data?.labels.dayOne ?? "") : (entry.data?.labels.dayOther ?? "") }

  var body: some View {
    switch family {
    case .accessoryRectangular:
      VStack(alignment: .leading, spacing: 2) {
        Text("\(entry.streak) \(unit)").font(.system(.headline, design: .serif))
        Text(entry.verse?.text ?? "Alvorada").font(.system(.caption, design: .serif)).italic().lineLimit(2)
      }
      .widgetURL(URL(string: "bibleapp://read"))
    default:
      VStack(alignment: .leading, spacing: 6) {
        HStack(alignment: .firstTextBaseline, spacing: 6) {
          Text("\(entry.streak)").font(.system(size: 34, weight: .bold, design: .serif)).foregroundColor(rubric)
          Text(unit).font(.system(size: 15, design: .serif)).foregroundColor(inkSoft)
          Spacer(minLength: 4)
          if entry.data != nil { LockPill(lock: entry.lock, labels: entry.data?.labels) }
        }
        Text(entry.verse?.text ?? "Alvorada").font(.system(size: 15, design: .serif)).italic().foregroundColor(ink)
          .lineLimit(family == .systemSmall ? 4 : 3).frame(maxWidth: .infinity, alignment: .leading)
        Spacer(minLength: 0)
        if let ref = entry.verse?.ref { Text(ref).font(.system(size: 13, weight: .semibold)).foregroundColor(inkSoft) }
      }
      .padding(family == .systemSmall ? 0 : 2)
      .widgetURL(URL(string: "bibleapp://read"))
    }
  }
}

@main
struct AlvoradaWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "AlvoradaWidget", provider: Provider()) { e in
      if #available(iOS 17.0, *) {
        AlvoradaWidgetView(entry: e).containerBackground(vellum, for: .widget)
      } else {
        AlvoradaWidgetView(entry: e).padding().background(vellum)
      }
    }
    .configurationDisplayName("Alvorada")
    .description("Versículo do dia e sua sequência")
    .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular])
  }
}
