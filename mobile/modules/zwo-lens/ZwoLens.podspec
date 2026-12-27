# What JavaScript holds of a lens, and the output that it gives to VisionCamera:
# the part that Nitro binds. What it draws with is in ZwoLensKit.
Pod::Spec.new do |s|
  s.name           = 'ZwoLens'
  s.version        = '1.0.0'
  s.summary        = 'The lens that JavaScript holds.'
  s.description    = 'What is worn, handed over without a bridge, and the output of the camera that is drawn with it.'
  s.author         = 'ZwoSocial'
  s.homepage       = 'https://github.com/CreadorLanda/yo'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: 'https://github.com/CreadorLanda/yo' }
  s.static_framework = true
  s.license        = { :type => 'GPL-3.0', :text => 'See LICENSE' }

  s.dependency 'ZwoLensKit'
  s.dependency 'React-jsi'
  s.dependency 'React-callinvoker'
  s.dependency 'VisionCamera'
  s.dependency 'NitroImage'
  s.frameworks = 'AVFoundation', 'CoreMedia'

  s.source_files = 'ios/camera/*.swift', 'cpp/HybridLens.{hpp,cpp}'
  s.private_header_files = 'cpp/HybridLens.hpp'
  s.pod_target_xcconfig = {
    # What it takes from ZwoLensKit leads to ExpoModulesCore, whose headers are read as C++ from here, and those reach the ones of Yoga.
    'HEADER_SEARCH_PATHS' => '$(inherited) "$(PODS_ROOT)/Headers/Private/Yoga"',
    'SWIFT_COMPILATION_MODE' => 'wholemodule',
  }

  load 'nitrogen/generated/ios/ZwoLens+autolinking.rb'
  add_nitrogen_files(s)
end
