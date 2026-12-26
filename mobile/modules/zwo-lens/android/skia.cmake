# Read by React Native Skia's own CMakeLists (patches/@shopify%2Freact-native-skia@2.2.12.patch).
#
# Skia comes inside librnskia.so, and none of its names can be reached from outside: the library it
# is linked from was built with them hidden. So what draws filters is compiled in there, and the app
# carries Skia once. A copy of our own would add megabytes to each architecture.
set(ZWO_LENS_DRAWS
  "${CMAKE_CURRENT_LIST_DIR}/../cpp/program.cpp"
  "${CMAKE_CURRENT_LIST_DIR}/../cpp/lens.cpp"
  "${CMAKE_CURRENT_LIST_DIR}/../cpp/card.cpp"
  "${CMAKE_CURRENT_LIST_DIR}/../cpp/card-gl.cpp"
)
# Only the door of cpp/engine.hpp is seen from our own library.
set_source_files_properties(${ZWO_LENS_DRAWS} PROPERTIES COMPILE_OPTIONS "-fvisibility=hidden")
target_sources(rnskia PRIVATE ${ZWO_LENS_DRAWS})
