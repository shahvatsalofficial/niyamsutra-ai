---
name: niyamsutra-mobile-qa
description: Test the mobile experience - responsive web at phone sizes with the browser tool, and native apps on an Android emulator (adb) or iOS simulator (simctl) when those tools exist. Reports what was and was not tested.
---
# Mobile QA

Be exact about what you used. Three levels, from most to least available:
1. **Responsive web (always possible):** `niyamsutra-browse` with `browse viewport iphone|pixel|ipad`, screenshots, `browse snapshot` for tap targets, `browse console`. This is emulation, not a device: say so.
2. **Android (needs `adb` and an emulator or a device with USB debugging on):** `adb devices`, install the build (`adb install -r app.apk`), `adb shell am start -n <package>/<activity>`, `adb exec-out screencap -p > shot.png`, `adb logcat -d | tail -200` for crashes, `adb shell input tap X Y` / `text` / `keyevent` for steps. Test on the person's device only with their yes.
3. **iOS (macOS with Xcode only):** `xcrun simctl list devices`, `xcrun simctl boot <id>`, `xcrun simctl install booted App.app`, `xcrun simctl launch booted <bundle id>`, `xcrun simctl io booted screenshot shot.png`, `xcrun simctl spawn booted log show --last 5m`. A real iPhone needs the person's tools and consent; these steps do not cover it.
4. Test: install and first launch, rotation, small and large text size, dark mode, offline, slow network, interrupted flows (call, background), permissions asked and denied, back navigation.
5. `artifact new --type qa-report --title "Mobile QA: <app>"` listing devices/emulators/browsers used and **Not tested** (real devices, OS versions, accessibility readers).
6. These commands follow the platform tools' documented usage and are not tested by the kit on real devices.
