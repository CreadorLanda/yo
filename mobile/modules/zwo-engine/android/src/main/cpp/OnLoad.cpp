#include <jni.h>

#include "ZwoEngineOnLoad.hpp"

JNIEXPORT jint JNICALL JNI_OnLoad(JavaVM *vm, void *) { return margelo::nitro::zwoengine::initialize(vm); }
