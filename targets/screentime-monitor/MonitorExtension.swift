import DeviceActivity
import FamilyControls
import ManagedSettings

/// Runs in the background at the daily lock time and applies the shield, even when the app is closed.
class MonitorExtension: DeviceActivityMonitor {
  private let store = ManagedSettingsStore()

  override func intervalDidStart(for activity: DeviceActivityName) {
    super.intervalDidStart(for: activity)
    guard ScreenTimeShared.enabled, !ScreenTimeShared.completedToday() else {
      store.clearAllSettings()
      return
    }
    guard let data = ScreenTimeShared.defaults.data(forKey: "selection"),
          let sel = try? JSONDecoder().decode(FamilyActivitySelection.self, from: data) else { return }
    store.shield.applications = sel.applicationTokens.isEmpty ? nil : sel.applicationTokens
    store.shield.applicationCategories = sel.categoryTokens.isEmpty ? nil : .specific(sel.categoryTokens)
    store.shield.webDomains = sel.webDomainTokens.isEmpty ? nil : sel.webDomainTokens
  }

  override func intervalDidEnd(for activity: DeviceActivityName) {
    super.intervalDidEnd(for: activity)
    store.clearAllSettings()
  }
}
