project(ZwoEngine LANGUAGES C CXX)
cmake_minimum_required(VERSION 3.13)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_C_STANDARD 11)

set(BOX
  ../cpp/box.c
  ../cpp/box/box_0.c
  ../cpp/box/box_1.c
  ../cpp/box/box_2.c
  ../cpp/box/box_3.c
)
add_library(ZwoEngine SHARED
  src/main/cpp/OnLoad.cpp
  ../cpp/HybridModEngine.cpp
  ../cpp/mod-engine.cpp
  ${BOX}
)
# Without it the engine would be ten times slower in a debug build, and need more stack than its thread has.
set_source_files_properties(${BOX} PROPERTIES COMPILE_OPTIONS "-O2;-w")

if(DEFINED REACT_ANDROID_DIR AND EXISTS "${REACT_ANDROID_DIR}/../ReactCommon/cmake-utils/react-native-flags.cmake")
  include("${REACT_ANDROID_DIR}/../ReactCommon/cmake-utils/react-native-flags.cmake")
endif()
include(${CMAKE_SOURCE_DIR}/../nitrogen/generated/android/ZwoEngine+autolinking.cmake)
target_include_directories(ZwoEngine PRIVATE ../cpp)
# Nothing of the box is for others to call.
target_compile_options(ZwoEngine PRIVATE -fvisibility=hidden)
target_link_libraries(ZwoEngine log android)
