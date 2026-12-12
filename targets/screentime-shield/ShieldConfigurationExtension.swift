import ManagedSettings
import ManagedSettingsUI
import UIKit

/// The calm "read first" card shown on top of a blocked app. Text is synced from JS in the user's language.
class ShieldConfigurationExtension: ShieldConfigurationDataSource {
  private func card() -> ShieldConfiguration {
    let vellum = UIColor(red: 0.965, green: 0.933, blue: 0.875, alpha: 1)
    let ink = UIColor(red: 0.165, green: 0.122, blue: 0.09, alpha: 1)
    let rubric = UIColor(red: 0.702, green: 0.212, blue: 0.122, alpha: 1)
    return ShieldConfiguration(
      backgroundBlurStyle: .systemMaterial,
      backgroundColor: vellum,
      icon: UIImage(systemName: "book.closed.fill"),
      title: ShieldConfiguration.Label(text: ScreenTimeShared.title, color: ink),
      subtitle: ShieldConfiguration.Label(text: ScreenTimeShared.body, color: ink.withAlphaComponent(0.7)),
      primaryButtonLabel: ShieldConfiguration.Label(text: "OK", color: .white),
      primaryButtonBackgroundColor: rubric
    )
  }

  override func configuration(shielding application: Application) -> ShieldConfiguration { card() }
  override func configuration(shielding application: Application, in category: ActivityCategory) -> ShieldConfiguration { card() }
  override func configuration(shielding webDomain: WebDomain) -> ShieldConfiguration { card() }
  override func configuration(shielding webDomain: WebDomain, in category: ActivityCategory) -> ShieldConfiguration { card() }
}
