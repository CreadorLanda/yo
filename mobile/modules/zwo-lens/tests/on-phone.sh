#!/usr/bin/env bash
# The tests of the module on the Android that adb sees, from mobile/android after a prebuild:
#
#   ../modules/zwo-lens/tests/on-phone.sh
#
# OpenTest goes first and by itself: what it asks can only be seen where nobody drew before. One that
# fails does not keep the others from running, and all of it is said at the end.
set -uo pipefail
bad=0
apk=../modules/zwo-lens/android/build/outputs/apk/androidTest/debug/zwo-lens-debug-androidTest.apk
adb install -r -g -t "$apk" || bad=1
adb logcat -c
said=$(adb shell am instrument -w -e class expo.modules.zwolens.OpenTest expo.modules.zwolens.test/androidx.test.runner.AndroidJUnitRunner)
echo "$said"
if ! grep -q 'OK (1 test)' <<<"$said"; then
  bad=1
  echo 'What the phone wrote about it:'
  adb logcat -d -s ZwoLensOnLoad:V ZwoLens:V linker:V AndroidRuntime:E
fi
adb logcat -c
if ! ./gradlew --console=plain -PreactNativeArchitectures=x86_64 :zwo-lens:connectedDebugAndroidTest; then
  bad=1
  echo 'The last that the phone wrote:'
  timeout 60 adb logcat -d -v time ZwoLens:V ZwoLensOnLoad:V TestRunner:V AndroidRuntime:E libc:F DEBUG:F '*:S' | tail -n 400
fi
exit $bad
