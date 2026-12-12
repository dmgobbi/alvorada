import ExpoModulesCore
import FamilyControls
import ManagedSettings
import DeviceActivity
import SwiftUI
import WidgetKit

public class BibleBlockerModule: Module {
  private let store = ManagedSettingsStore()
  private let center = DeviceActivityCenter()
  private let activity = DeviceActivityName("morning-lock")

  public func definition() -> ModuleDefinition {
    Name("BibleBlocker")

    Function("platformKind") { "ios" }

    // MARK: authorization
    Function("getAuthorizationStatus") { () -> String in
      switch AuthorizationCenter.shared.authorizationStatus {
      case .approved: return "approved"
      case .denied: return "denied"
      default: return "notDetermined"
      }
    }

    AsyncFunction("requestAuthorization") { () async throws -> String in
      do {
        try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
      } catch {
        return "denied"
      }
      return AuthorizationCenter.shared.authorizationStatus == .approved ? "approved" : "denied"
    }

    // MARK: picker
    /// Presents the system FamilyActivityPicker. Resolves with the number of selected items once dismissed.
    AsyncFunction("presentPicker") { (promise: Promise) in
      DispatchQueue.main.async {
        guard let presenter = Self.topViewController() else {
          promise.reject("E_NO_VC", "No view controller to present from")
          return
        }
        let host = PickerHost(initial: Self.loadSelection()) { selection in
          if let selection {
            Self.saveSelection(selection)
            self.applyNow()
          }
          promise.resolve(Self.summary(Self.loadSelection()))
        }
        presenter.present(host.controller, animated: true)
      }
    }

    Function("getSelectionSummary") { () -> [String: Int] in
      Self.summary(Self.loadSelection())
    }

    /// Unlock for the rest of the day immediately (also clears the shield right now).
    Function("markCompleted") { (day: String) in
      // Only today can be completed; a future day can never be banked. Clears the guarded clock's day.
      guard let effective = ScreenTimeShared.completionDay(reported: day) else { return }
      ScreenTimeShared.defaults.set(effective, forKey: "completedDay")
      self.applyNow()
      WidgetCenter.shared.reloadAllTimelines()
    }

    // MARK: reset
    /// "Apagar dados do app": lift the shield, stop the schedule, and remove every key this app wrote to the App Group
    /// (the FamilyActivity selection tokens, lock state, strings, widget JSON). Nothing of it was ever uploaded.
    Function("reset") {
      self.center.stopMonitoring([self.activity])
      self.store.clearAllSettings()
      for key in ["selection", "enabled", "start", "completedDay", "title", "body", "widget"] + ScreenTimeShared.clockKeys {
        ScreenTimeShared.defaults.removeObject(forKey: key)
      }
      WidgetCenter.shared.reloadAllTimelines()
    }

    // MARK: widget
    /// JSON from src/lib/widget, read by targets/alvorada-widget from the shared App Group.
    Function("updateWidget") { (json: String) in
      ScreenTimeShared.defaults.set(json, forKey: "widget")
      WidgetCenter.shared.reloadAllTimelines()
    }

    Function("clearWidget") {
      ScreenTimeShared.defaults.removeObject(forKey: "widget")
      WidgetCenter.shared.reloadAllTimelines()
    }

    // MARK: configure + schedule
    Function("configure") { (cfg: [String: Any?]) in
      let d = ScreenTimeShared.defaults
      d.set(cfg["enabled"] as? Bool ?? false, forKey: "enabled")
      d.set((cfg["startMinutes"] as? Int) ?? 390, forKey: "start")
      // JS may only mirror a completion of today; a stale or future day is dropped (same as BlockState.kt).
      if let day = cfg["completedDay"] as? String, let effective = ScreenTimeShared.completionDay(reported: day) {
        d.set(effective, forKey: "completedDay")
      } else {
        d.removeObject(forKey: "completedDay")
      }
      d.set(cfg["title"] as? String ?? "Read first", forKey: "title")
      d.set(cfg["body"] as? String ?? "", forKey: "body")
      self.restartMonitoring()
      self.applyNow()
      WidgetCenter.shared.reloadAllTimelines()
    }
  }

  // MARK: - internals

  private func restartMonitoring() {
    center.stopMonitoring([activity])
    guard ScreenTimeShared.enabled, AuthorizationCenter.shared.authorizationStatus == .approved else { return }
    let start = ScreenTimeShared.startMinutes
    // DeviceActivity needs an interval of at least 15 minutes; late starts are shifted earlier for the schedule
    // (applyNow() / the shield action still enforce the exact start minute while the app is alive).
    let startClamped = min(start, 23 * 60 + 30)
    let schedule = DeviceActivitySchedule(
      intervalStart: DateComponents(hour: startClamped / 60, minute: startClamped % 60),
      intervalEnd: DateComponents(hour: 23, minute: 59),
      repeats: true
    )
    do { try center.startMonitoring(activity, during: schedule) } catch {
      #if DEBUG
      NSLog("BibleBlocker startMonitoring failed: \(error)")
      #endif
    }
  }

  /// Apply or clear the shield right now according to the shared rule.
  private func applyNow() {
    let sel = Self.loadSelection()
    if ScreenTimeShared.shouldBlock() && !(sel.applicationTokens.isEmpty && sel.categoryTokens.isEmpty && sel.webDomainTokens.isEmpty) {
      store.shield.applications = sel.applicationTokens.isEmpty ? nil : sel.applicationTokens
      store.shield.applicationCategories = sel.categoryTokens.isEmpty ? nil : .specific(sel.categoryTokens)
      store.shield.webDomains = sel.webDomainTokens.isEmpty ? nil : sel.webDomainTokens
    } else {
      store.clearAllSettings()
    }
  }

  static func loadSelection() -> FamilyActivitySelection {
    guard let data = ScreenTimeShared.defaults.data(forKey: "selection"),
          let sel = try? JSONDecoder().decode(FamilyActivitySelection.self, from: data) else { return FamilyActivitySelection() }
    return sel
  }

  static func saveSelection(_ s: FamilyActivitySelection) {
    if let data = try? JSONEncoder().encode(s) { ScreenTimeShared.defaults.set(data, forKey: "selection") }
  }

  static func summary(_ s: FamilyActivitySelection) -> [String: Int] {
    ["apps": s.applicationTokens.count, "categories": s.categoryTokens.count, "domains": s.webDomainTokens.count,
     "count": s.applicationTokens.count + s.categoryTokens.count + s.webDomainTokens.count]
  }

  static func topViewController() -> UIViewController? {
    let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first { $0.activationState == .foregroundActive }
    var vc = scene?.windows.first(where: { $0.isKeyWindow })?.rootViewController
    while let presented = vc?.presentedViewController { vc = presented }
    return vc
  }
}

// MARK: - SwiftUI picker host

private struct PickerView: View {
  @State var selection: FamilyActivitySelection
  let onFinish: (FamilyActivitySelection?) -> Void

  var body: some View {
    NavigationView {
      FamilyActivityPicker(selection: $selection)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
          ToolbarItem(placement: .cancellationAction) { Button("Cancel") { onFinish(nil) } }
          ToolbarItem(placement: .confirmationAction) { Button("Done") { onFinish(selection) } }
        }
    }
  }
}

private final class PickerHost {
  let controller: UIViewController
  init(initial: FamilyActivitySelection, onDone: @escaping (FamilyActivitySelection?) -> Void) {
    var holder: UIViewController?
    let view = PickerView(selection: initial) { result in
      holder?.dismiss(animated: true) { onDone(result) }
    }
    let hosting = UIHostingController(rootView: view)
    holder = hosting
    controller = hosting
  }
}
