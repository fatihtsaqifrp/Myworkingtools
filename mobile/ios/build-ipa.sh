#!/usr/bin/env bash
set -euo pipefail
output="$(cd "${1:?Provide an existing output directory}" && pwd)"
cd "$(dirname "$0")"
work="$(mktemp -d)"
keychain="$work/signing.keychain-db"
installed_profile=''
cleanup() {
  if [[ -n "$installed_profile" ]]; then rm -f "$installed_profile"; fi
  if [[ -f "$keychain" ]]; then security delete-keychain "$keychain"; fi
  rm -rf "$work"
}
trap cleanup EXIT

args=(CODE_SIGNING_ALLOWED=NO)
filename=FatihWorkingTools-unsigned.ipa
if [[ -n "${IOS_CERTIFICATE_B64:-}${IOS_PROFILE_B64:-}${IOS_TEAM_ID:-}" ]]; then
  : "${IOS_CERTIFICATE_B64:?}" "${IOS_PROFILE_B64:?}" "${IOS_TEAM_ID:?}" "${IOS_CERTIFICATE_PASSWORD:?}"
  password="$(openssl rand -hex 24)"
  security create-keychain -p "$password" "$keychain"
  security unlock-keychain -p "$password" "$keychain"
  printf '%s' "$IOS_CERTIFICATE_B64" | base64 -D > "$work/certificate.p12"
  security import "$work/certificate.p12" -P "$IOS_CERTIFICATE_PASSWORD" -A -k "$keychain"
  security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$password" "$keychain" >/dev/null
  printf '%s' "$IOS_PROFILE_B64" | base64 -D > "$work/app.mobileprovision"
  security cms -D -i "$work/app.mobileprovision" > "$work/profile.plist"
  profile_id="$(/usr/libexec/PlistBuddy -c 'Print UUID' "$work/profile.plist")"
  /usr/libexec/PlistBuddy -c 'Print ProvisionedDevices:0' "$work/profile.plist" >/dev/null
  profiles="$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
  mkdir -p "$profiles"
  if [[ ! -e "$profiles/$profile_id.mobileprovision" ]]; then
    installed_profile="$profiles/$profile_id.mobileprovision"
    cp "$work/app.mobileprovision" "$installed_profile"
  fi
  args=(CODE_SIGN_STYLE=Manual "DEVELOPMENT_TEAM=$IOS_TEAM_ID" "PROVISIONING_PROFILE_SPECIFIER=$profile_id"
    "CODE_SIGN_IDENTITY=Apple Distribution" "OTHER_CODE_SIGN_FLAGS=--keychain $keychain")
  filename=FatihWorkingTools-ad-hoc.ipa
fi

xcodebuild -project WorkingTools.xcodeproj -scheme WorkingTools -configuration Release \
  -destination 'generic/platform=iOS' -derivedDataPath "$work/build" \
  "CURRENT_PROJECT_VERSION=${GITHUB_RUN_NUMBER:-1}" "${args[@]}" build
app="$work/build/Build/Products/Release-iphoneos/WorkingTools.app"
if [[ "$filename" != *-unsigned.ipa ]]; then
  security cms -D -i "$app/embedded.mobileprovision" >/dev/null
  codesign --verify --deep --strict "$app"
fi
mkdir "$work/Payload"
ditto "$app" "$work/Payload/WorkingTools.app"
ditto -c -k --keepParent "$work/Payload" "$work/$filename"
unzip -tq "$work/$filename"
mv -f "$work/$filename" "$output/$filename"
