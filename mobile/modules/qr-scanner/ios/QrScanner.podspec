Pod::Spec.new do |s|
  s.name           = 'QrScanner'
  s.version        = '1.0.0'
  s.summary        = 'Reads a QR code with the camera.'
  s.description    = 'A view with what the camera sees, which tells the text of a QR code in it. Read by the system, on the phone.'
  s.author         = 'ZwoSocial'
  s.homepage       = 'https://github.com/CreadorLanda/yo'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: 'https://github.com/CreadorLanda/yo' }
  s.static_framework = true
  s.license        = { :type => 'GPL-3.0', :text => 'See LICENSE' }

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end
