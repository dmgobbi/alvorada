Pod::Spec.new do |s|
  s.name           = 'BibleBlocker'
  s.version        = '1.0.0'
  s.summary        = 'Screen Time (Family Controls) app blocking for Alvorada'
  s.description    = 'FamilyControls authorization, FamilyActivityPicker, ManagedSettings shields, DeviceActivity schedule'
  s.license        = 'MIT'
  s.author         = 'Alvorada'
  s.homepage       = 'https://example.com'
  s.platforms      = { :ios => '16.0' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'FamilyControls', 'ManagedSettings', 'DeviceActivity', 'SwiftUI', 'WidgetKit'

  s.source_files = '**/*.{h,m,swift}'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
