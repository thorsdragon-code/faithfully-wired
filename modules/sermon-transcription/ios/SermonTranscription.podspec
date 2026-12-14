Pod::Spec.new do |s|
  s.name             = 'SermonTranscription'
  s.version          = '1.0.0'
  s.summary          = 'On-device transcription of saved Faithfully Wired recordings'
  s.author           = 'Faithfully Wired'
  s.homepage         = 'https://docs.expo.dev/modules/'
  s.source           = { git: '' }
  s.platforms        = { ios: '16.4' }
  s.swift_version    = '5.9'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'AVFAudio', 'Speech'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '*.swift'

  s.test_spec 'Tests' do |test|
    test.source_files = 'Tests/*.swift'
    test.requires_app_host = true
  end
end
