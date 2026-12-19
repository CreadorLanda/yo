Pod::Spec.new do |s|
  s.name           = 'VoipCalls'
  s.version        = '1.0.0'
  s.summary        = 'Rings an incoming call on the iPhone through PushKit and CallKit.'
  s.description    = 'Receives the VoIP push, reports the call to CallKit and hands answer and decline to JavaScript.'
  s.author         = 'ZwoSocial'
  s.homepage       = 'https://github.com/CreadorLanda/yo'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: 'https://github.com/CreadorLanda/yo' }
  s.static_framework = true
  s.license        = { :type => 'GPL-3.0', :text => 'See LICENSE' }

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'CallKit', 'PushKit', 'AVFoundation'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end
