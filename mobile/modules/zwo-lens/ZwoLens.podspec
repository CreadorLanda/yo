Pod::Spec.new do |s|
  s.name           = 'ZwoLens'
  s.version        = '1.0.0'
  s.summary        = 'Filters on the camera, on photos, on videos and in lives.'
  s.description    = 'Draws the recipes of filters with the Skia that the app already has, on whatever moves.'
  s.author         = 'ZwoSocial'
  s.homepage       = 'https://github.com/CreadorLanda/yo'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: 'https://github.com/CreadorLanda/yo' }
  s.static_framework = true
  s.license        = { :type => 'GPL-3.0', :text => 'See LICENSE' }

  s.dependency 'ExpoModulesCore'
  s.dependency 'React-jsi'
  s.dependency 'React-callinvoker'
  s.dependency 'VisionCamera'
  s.dependency 'NitroImage'
  # Whose Skia ours is. Here everything ends up in one binary, so nothing has to be compiled into it as on Android.
  s.dependency 'react-native-skia'
  s.dependency 'livekit-react-native-webrtc'
  s.dependency 'WebRTC-SDK'
  s.frameworks = 'AVFoundation', 'CoreMedia', 'CoreVideo', 'ImageIO', 'Metal', 'QuartzCore', 'UniformTypeIdentifiers'

  s.source_files = 'ios/*.{h,hpp,mm,swift}', 'cpp/**/*.{hpp,cpp}'
  s.exclude_files = 'cpp/card-gl.cpp'
  s.public_header_files = 'ios/ZwoLensNative.h'
  s.private_header_files = 'ios/*.hpp', 'ios/ZwoLensWriter.h', 'cpp/**/*.hpp'

  skia = File.dirname(`node --print "require.resolve('@shopify/react-native-skia/package.json', { paths: ['#{__dir__}'] })"`.strip)
  s.pod_target_xcconfig = {
    # Swift that speaks to C++ reads the headers of ExpoModulesCore as C++, and those reach the ones of Yoga.
    'HEADER_SEARCH_PATHS' => "$(inherited) \"#{File.join(skia, 'cpp/skia')}\" \"$(PODS_TARGET_SRCROOT)/cpp\" \"$(PODS_ROOT)/Headers/Private/Yoga\"",
    # As the library of React Native Skia is compiled.
    'GCC_PREPROCESSOR_DEFINITIONS' => '$(inherited) SK_METAL=1 SK_GANESH=1 SK_IMAGE_READ_PIXELS_DISABLE_LEGACY_API=1 SK_DISABLE_LEGACY_SHAPER_FACTORY=1',
    'SWIFT_COMPILATION_MODE' => 'wholemodule',
  }

  s.test_spec 'Tests' do |t|
    t.source_files = 'ios/tests/*.mm'
    t.resources = 'tests/media/*'
    # A phone does not let anybody draw without an app on the screen.
    t.requires_app_host = true
  end

  load 'nitrogen/generated/ios/ZwoLens+autolinking.rb'
  add_nitrogen_files(s)
end
