Pod::Spec.new do |s|
  s.name           = 'ZwoEngine'
  s.version        = '1.0.0'
  s.summary        = 'Runs a mod in a box of its own.'
  s.description    = 'QuickJS, compiled to WebAssembly and from there to C, so that nothing it does reaches outside its 32 MB.'
  s.author         = 'ZwoSocial'
  s.homepage       = 'https://github.com/CreadorLanda/yo'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: 'https://github.com/CreadorLanda/yo' }
  s.static_framework = true
  s.license        = { :type => 'GPL-3.0', :text => 'See LICENSE' }

  s.dependency 'ExpoModulesCore'
  s.dependency 'React-jsi'
  s.dependency 'React-callinvoker'
  s.frameworks = 'Security'

  # What wasm2c writes is not for people, nor for the warnings of a compiler.
  s.source_files = 'cpp/**/*.{h,hpp,c,cpp}'
  s.private_header_files = 'cpp/**/*.{h,hpp}'
  s.compiler_flags = '-w'
  s.pod_target_xcconfig = {
    # Also in a debug build: without it the engine would be ten times slower.
    'GCC_OPTIMIZATION_LEVEL' => '2',
  }

  load 'nitrogen/generated/ios/ZwoEngine+autolinking.rb'
  add_nitrogen_files(s)
end
