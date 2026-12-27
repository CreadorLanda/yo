#include <jni.h>

#include <memory>
#include <string>
#include <vector>

#include "drawer.hpp"
#include "engine.hpp"
#include "rest-gl.hpp"
#include "worn.hpp"

/** The other side of Drawer.kt. Each call comes on the thread that has the card, with its context current. */

using namespace zwo::lens;

namespace {

Drawer *of(jlong handle) { return reinterpret_cast<Drawer *>(handle); }

std::string text(JNIEnv *env, jstring from) {
  if (from == nullptr) return {};
  // Not GetStringUTFChars, whose letters above FFFF are not the ones a file name has.
  const jsize length = env->GetStringLength(from);
  const jchar *letters = env->GetStringChars(from, nullptr);
  std::string to;
  for (jsize i = 0; i < length; i++) {
    uint32_t c = letters[i];
    if (c >= 0xD800 && c < 0xDC00 && i + 1 < length) c = 0x10000 + ((c - 0xD800) << 10) + (static_cast<uint32_t>(letters[++i]) - 0xDC00);
    if (c < 0x80) to += static_cast<char>(c);
    else if (c < 0x800) to += {static_cast<char>(0xC0 | (c >> 6)), static_cast<char>(0x80 | (c & 63))};
    else if (c < 0x10000) to += {static_cast<char>(0xE0 | (c >> 12)), static_cast<char>(0x80 | ((c >> 6) & 63)), static_cast<char>(0x80 | (c & 63))};
    else to += {static_cast<char>(0xF0 | (c >> 18)), static_cast<char>(0x80 | ((c >> 12) & 63)), static_cast<char>(0x80 | ((c >> 6) & 63)), static_cast<char>(0x80 | (c & 63))};
  }
  env->ReleaseStringChars(from, letters);
  return to;
}

Recipe recipeOf(JNIEnv *env, jstring program, jobjectArray pictures) {
  Recipe recipe{text(env, program), {}};
  const jsize count = pictures == nullptr ? 0 : env->GetArrayLength(pictures);
  for (jsize i = 0; i < count; i++) {
    const auto path = static_cast<jstring>(env->GetObjectArrayElement(pictures, i));
    recipe.pictures.push_back(text(env, path));
    env->DeleteLocalRef(path);
  }
  return recipe;
}

jlong pair(const std::array<int, 2> &size) { return (static_cast<jlong>(size[0]) << 32) | static_cast<jlong>(static_cast<uint32_t>(size[1])); }

} // namespace

#define FROM_KOTLIN(type, name) extern "C" JNIEXPORT type JNICALL Java_expo_modules_zwolens_Drawer_##name

FROM_KOTLIN(jlong, open)(JNIEnv *env, jclass, jstring lens, jfloat budget) {
  auto engine = engineOnGL();
  if (!engine) return 0;
  return reinterpret_cast<jlong>(new Drawer(std::move(engine), Worn::named(text(env, lens)), budget));
}

FROM_KOTLIN(void, free)(JNIEnv *, jclass, jlong handle) { delete of(handle); }

FROM_KOTLIN(void, lost)(JNIEnv *, jclass, jlong handle) { of(handle)->engine().lost(); }

FROM_KOTLIN(jlong, sizeOf)(JNIEnv *, jclass, jlong handle, jint width, jint height) { return pair(of(handle)->sizeOf(width, height)); }

static Frame frameOf(JNIEnv *env, jint texture, jboolean external, jint width, jint height, jint ownWidth, jint ownHeight, jfloatArray place, jint light) {
  Frame frame;
  frame.texture = static_cast<uint32_t>(texture);
  frame.external = external;
  frame.width = width;
  frame.height = height;
  frame.ownWidth = ownWidth;
  frame.ownHeight = ownHeight;
  frame.light = light == 1 ? Light::hlg : light == 2 ? Light::pq : Light::screen;
  env->GetFloatArrayRegion(place, 0, 9, frame.place.data());
  return frame;
}

FROM_KOTLIN(jboolean, paint)
(JNIEnv *env, jclass, jlong handle, jint texture, jboolean external, jint width, jint height, jint ownWidth, jint ownHeight, jfloatArray place, jint light, jfloat time, jboolean bare) {
  return of(handle)->paint(frameOf(env, texture, external, width, height, ownWidth, ownHeight, place, light), time, bare);
}

FROM_KOTLIN(jboolean, pass)
(JNIEnv *env, jclass, jlong handle, jint texture, jint ownWidth, jint ownHeight, jfloatArray place, jint light, jint framebuffer, jint width, jint height, jboolean whole, jboolean turned) {
  Target target;
  target.framebuffer = static_cast<uint32_t>(framebuffer);
  target.width = width;
  target.height = height;
  target.fromBelow = true;
  target.whole = whole;
  target.turned = turned;
  return of(handle)->engine().pass(frameOf(env, texture, true, ownWidth, ownHeight, ownWidth, ownHeight, place, light), target);
}

FROM_KOTLIN(void, rest)(JNIEnv *, jclass) { restGL(); }

FROM_KOTLIN(void, heat)(JNIEnv *, jclass, jlong handle, jint level) { of(handle)->heat(level); }

FROM_KOTLIN(jboolean, put)(JNIEnv *, jclass, jlong handle, jint framebuffer, jint width, jint height, jboolean fromBelow, jboolean whole, jboolean mirrored, jboolean turned) {
  Target target;
  target.framebuffer = static_cast<uint32_t>(framebuffer);
  target.width = width;
  target.height = height;
  target.fromBelow = fromBelow;
  target.whole = whole;
  target.mirrored = mirrored;
  target.turned = turned;
  return of(handle)->engine().put(target);
}

FROM_KOTLIN(jbyteArray, take)(JNIEnv *env, jclass, jlong handle, jint width, jint height) {
  std::vector<uint8_t> points;
  if (!of(handle)->engine().take(width, height, points)) return nullptr;
  const jbyteArray bytes = env->NewByteArray(static_cast<jsize>(points.size()));
  if (bytes != nullptr) env->SetByteArrayRegion(bytes, 0, static_cast<jsize>(points.size()), reinterpret_cast<const jbyte *>(points.data()));
  return bytes;
}

FROM_KOTLIN(jlong, hold)(JNIEnv *env, jclass, jlong handle, jstring path, jint most) { return pair(of(handle)->engine().hold(text(env, path), most)); }

FROM_KOTLIN(jboolean, paintHeld)(JNIEnv *, jclass, jlong handle, jint width, jint height, jfloat time, jboolean bare) { return of(handle)->paintHeld(width, height, time, bare); }

FROM_KOTLIN(jboolean, save)(JNIEnv *env, jclass, jlong handle, jstring path, jint quality) { return of(handle)->save(text(env, path), quality); }

FROM_KOTLIN(jboolean, idle)(JNIEnv *, jclass, jlong handle) { return of(handle)->idle(); }

FROM_KOTLIN(jboolean, moves)(JNIEnv *, jclass, jlong handle) { return of(handle)->moves(); }

FROM_KOTLIN(jboolean, prepareOne)(JNIEnv *, jclass, jlong handle) { return of(handle)->prepareOne(); }

FROM_KOTLIN(void, wear)(JNIEnv *env, jclass, jstring lens, jstring program, jobjectArray pictures, jfloatArray controls, jfloat seed) {
  const auto worn = Worn::named(text(env, lens));
  std::vector<float> at(static_cast<size_t>(env->GetArrayLength(controls)));
  env->GetFloatArrayRegion(controls, 0, static_cast<jsize>(at.size()), at.data());
  worn->seed(seed);
  worn->wear(recipeOf(env, program, pictures), std::move(at));
}

FROM_KOTLIN(void, say)(JNIEnv *env, jclass, jstring lens, jstring what, jstring why) { Worn::named(text(env, lens))->say(text(env, what), text(env, why)); }

/** What a photo waits for, held by Kotlin for as long as it watches. */
namespace {
struct Watching {
  std::shared_ptr<Worn> worn;
  JavaVM *vm;
  jobject then;
  jmethodID run;
};
} // namespace

FROM_KOTLIN(jlong, watch)(JNIEnv *env, jclass, jstring lens, jobject then) {
  auto *w = new Watching{Worn::named(text(env, lens)), nullptr, env->NewGlobalRef(then), nullptr};
  env->GetJavaVM(&w->vm);
  const jclass runnable = env->FindClass("java/lang/Runnable");
  w->run = env->GetMethodID(runnable, "run", "()V");
  w->worn->changed(w, [w] {
    JNIEnv *here = nullptr;
    const bool stranger = w->vm->GetEnv(reinterpret_cast<void **>(&here), JNI_VERSION_1_6) == JNI_EDETACHED;
    if (stranger && w->vm->AttachCurrentThread(&here, nullptr) != JNI_OK) return;
    here->CallVoidMethod(w->then, w->run);
    if (here->ExceptionCheck()) here->ExceptionClear();
    if (stranger) w->vm->DetachCurrentThread();
  });
  return reinterpret_cast<jlong>(w);
}

FROM_KOTLIN(void, unwatch)(JNIEnv *env, jclass, jlong watching) {
  auto *w = reinterpret_cast<Watching *>(watching);
  w->worn->forget(w);
  env->DeleteGlobalRef(w->then);
  delete w;
}
