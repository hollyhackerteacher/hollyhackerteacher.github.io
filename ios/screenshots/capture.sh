#!/bin/bash
set -euo pipefail
out="$PWD/screenshots"
mkdir "$RUNNER_TEMP/capture"
git archive HEAD ios annastudy mobile/ios/App/App | tar -x -C "$RUNNER_TEMP/capture"
fixture="$PWD/ios/screenshots/fixture.py"
cd "$RUNNER_TEMP/capture"
node ios/catalog.mjs
python3 "$fixture"
xcodebuild -quiet -project ios/ApothecaryQuest.xcodeproj -scheme ApothecaryQuest \
  -configuration Debug -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath "$PWD/build" CODE_SIGNING_ALLOWED=NO build
app="$PWD/build/Build/Products/Debug-iphonesimulator/ApothecaryQuest.app"
bundle=com.fireboltservices.apothecaryquest
xcrun simctl list devices available
capture() {
  folder="$out/$1"
  mkdir -p "$folder"
  device=$(xcrun simctl list devices available -j | python3 -c '
import json,sys
devices=json.load(sys.stdin)["devices"]
print(next(d["udid"] for name in sys.argv[1:] for runtime in reversed(list(devices)) if ".iOS-" in runtime for d in devices[runtime] if d["name"]==name))' "${@:4}")
  xcrun simctl bootstatus "$device" -b
  xcrun simctl install "$device" "$app"
  xcrun simctl status_bar "$device" override --time 9:41 --batteryState charged --batteryLevel 100 --wifiBars 3
  for scene in 01-world 02-match 03-shop 04-family 05-parent 06-garden; do
    SIMCTL_CHILD_QUEST_SCENE="${scene#*-}" xcrun simctl launch --terminate-running-process "$device" "$bundle"
    sleep 8
    file="$folder/$scene.png"
    xcrun simctl io "$device" screenshot "$file"
    python3 -c 'import struct,sys
width,height=struct.unpack(">II",open(sys.argv[1],"rb").read(24)[16:])
print(sys.argv[1],width,height)
assert [width,height]==list(map(int,sys.argv[2:]))' "$file" "$2" "$3"
    xcrun simctl get_app_container "$device" "$bundle" data
  done
  xcrun simctl shutdown "$device"
}
capture iPhone 1206 2622 "iPhone 16 Pro" "iPhone 18 Pro" "iPhone 17 Pro" "iPhone 17"
capture iPad 2064 2752 "iPad Pro 13-inch (M4)" "iPad Pro 13-inch (M5)"
