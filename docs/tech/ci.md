# CI — building the Android app

Builds run on GitHub's runners with `eas build --local`, so nothing queues on
Expo's servers. The free EAS queue has taken up to two hours; this takes
fifteen to twenty-five minutes and the minutes are free, because the
repository is public.

Building on a development machine is the obvious alternative and was not
available: an Android build needs roughly 14 GB of disk, and the machine this
was set up on had 1.3 GB.

## One-time setup

The workflow needs one secret. It fetches the signing credentials Expo already
holds, so the keystore never has to live in this repository:

1. **expo.dev → Account Settings → Access Tokens → Create Token**
2. **GitHub → Settings → Secrets and variables → Actions → New repository secret**
   - Name: `EXPO_TOKEN`
   - Value: the token

Without it the workflow stops at the build step with a message saying so,
rather than failing somewhere confusing twenty minutes in.

## Running it

**Manually** — Actions → *Build Android* → *Run workflow*. Choose:

| Input | Meaning |
|---|---|
| `profile` | `preview` for testing, `production` for release |
| `format` | `apk` to install on a phone, `aab` for the Play Store |

**Automatically** — every push to `main` that touches `mobile/`. A README edit
does not spend twenty minutes of runner time.

The finished binary is attached to the run as an artifact, kept for 14 days.

## APK or AAB

They are not interchangeable. An **AAB cannot be installed on a phone** — it is
a Play Store upload format, and Google builds the per-device APKs from it. For
handing a build to someone to try, you want an APK.

## What it checks before building

`expo-doctor`, `tsc --noEmit` and the test suite run first. Each of them has
caught something that would otherwise have failed the build well after the
slow part: a missing peer dependency, duplicate native modules, two lockfiles.

## Filters

`filters.yml` runs when the module of the filters or its recipes change
(`mobile/modules/zwo-lens`, `mobile/data/lens`): the drawing core on Mesa beside CanvasKit and
React Native Skia, the module's own tests on an Android emulator, and the same tests on Metal in an
iPhone simulator. `OpenTest` runs before the others and by itself: it asks whether the library is there
before anybody draws, and any other test would have loaded it.

## When a build is not enough

Most changes do not need one. JavaScript reaches installed apps over the air
with EAS Update. A new build is only required for native changes: adding a
native module, or changing configuration like `google-services.json`.

## Over-the-air updates

**Actions → *EAS Update* → *Run workflow***, with:

| Input | Meaning |
|---|---|
| `channel` | `preview` for test builds, `production` for the Play Store build |
| `message` | What changed; defaults to the last commit message |

Installed apps check for an update when they start, download it in the
background and run it on the next launch.

- **Publish from CI only.** `eas update` bundles the `EXPO_PUBLIC_*` values it
  finds, and a laptop's `mobile/.env` points at a LAN address. The workflow
  takes them from the EAS build profile with the same name as the channel.
- **The runtime version is a fingerprint of the native project**
  (`runtimeVersion.policy: fingerprint` in `app.json`). An update reaches only
  binaries built from the same native code. If a change touches native code,
  the update waits for a new build instead of crashing older ones. The run
  summary shows which runtime it published for.
