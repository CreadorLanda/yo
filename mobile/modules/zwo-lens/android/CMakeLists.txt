project(ZwoLens LANGUAGES C CXX)
cmake_minimum_required(VERSION 3.13)

set(CMAKE_CXX_STANDARD 20)

# What draws is not here: it is compiled into the library of React Native Skia (skia.cmake), and
# reached by cpp/engine.hpp.
add_library(ZwoLens SHARED
  src/main/cpp/OnLoad.cpp
  src/main/cpp/Drawer.cpp
  ../cpp/HybridLens.cpp
  ../cpp/worn.cpp
  ../cpp/drawer.cpp
)

if(DEFINED REACT_ANDROID_DIR AND EXISTS "${REACT_ANDROID_DIR}/../ReactCommon/cmake-utils/react-native-flags.cmake")
  include("${REACT_ANDROID_DIR}/../ReactCommon/cmake-utils/react-native-flags.cmake")
endif()
include(${CMAKE_SOURCE_DIR}/../nitrogen/generated/android/ZwoLens+autolinking.cmake)
target_include_directories(ZwoLens PRIVATE ../cpp)

find_package(react-native-vision-camera REQUIRED CONFIG)
find_package(react-native-nitro-image REQUIRED CONFIG)
find_package(shopify_react-native-skia REQUIRED CONFIG)
target_link_libraries(ZwoLens
  log
  android
  GLESv3
  react-native-vision-camera::VisionCamera
  react-native-nitro-image::NitroImage
  shopify_react-native-skia::rnskia
)
