# The filters themselves: Skia on Metal, the recorder, the export, the calls, and
# what the app asks of them (an Expo module). It is a pod apart from ZwoLens
# because Nitro has the Swift of that one speak to C++, and such a pod writes C++
# for each public class it has. The parent of an Expo module has none.
Pod::Spec.new do |s|
  s.name           = 'ZwoLensKit'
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
  # Whose Skia ours is. Here everything ends up in one binary, so nothing has to be compiled into it as on Android.
  s.dependency 'react-native-skia'
  s.dependency 'livekit-react-native-webrtc'
  s.dependency 'WebRTC-SDK'
  # Objective-C++ does not link what it includes by itself.
  s.frameworks = 'AVFoundation', 'CoreGraphics', 'CoreMedia', 'CoreVideo', 'ImageIO', 'Metal', 'QuartzCore', 'UIKit', 'UniformTypeIdentifiers'

  s.source_files = 'ios/*.{h,hpp,mm,swift}', 'cpp/*.{hpp,cpp}'
  s.exclude_files = 'cpp/card-gl.cpp', 'cpp/HybridLens.{hpp,cpp}'
  s.public_header_files = 'ios/ZwoLensNative.h'
  s.private_header_files = 'ios/*.hpp', 'ios/ZwoLensWriter.h', 'ios/ZwoLensFilm.h', 'ios/ZwoLensHeat.h', 'cpp/*.hpp'

  skia = File.dirname(`node --print "require.resolve('@shopify/react-native-skia/package.json', { paths: ['#{__dir__}'] })"`.strip)
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'CLANG_CXX_LANGUAGE_STANDARD' => 'c++20',
    'HEADER_SEARCH_PATHS' => "\"#{File.join(skia, 'cpp/skia')}\"",
    # As the library of React Native Skia is compiled.
    'GCC_PREPROCESSOR_DEFINITIONS' => '$(inherited) SK_METAL=1 SK_GANESH=1 SK_IMAGE_READ_PIXELS_DISABLE_LEGACY_API=1 SK_DISABLE_LEGACY_SHAPER_FACTORY=1',
    'SWIFT_COMPILATION_MODE' => 'wholemodule',
  }

  s.test_spec 'Tests' do |t|
    t.source_files = 'ios/tests/*.{mm,swift}'
    t.frameworks = 'CoreImage'
    t.resources = 'tests/media/*'
    # A phone does not let anybody draw without an app on the screen.
    t.requires_app_host = true
  end
end
