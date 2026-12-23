#!/usr/bin/env bash
set -euo pipefail
APK="${1:?APK path required}"
REPORT="${2:?verification report path required}"
VARIANT="${3:-debug}"
if [[ ! -f "$APK" ]]; then echo "APK not found: $APK" >&2; exit 1; fi
APKSIGNER="$(command -v apksigner || find "$ANDROID_HOME/build-tools" -type f -name apksigner | sort -V | tail -n 1)"
AAPT2="$(command -v aapt2 || find "$ANDROID_HOME/build-tools" -type f -name aapt2 | sort -V | tail -n 1)"
if [[ -z "$APKSIGNER" || -z "$AAPT2" ]]; then echo "Android build tools are unavailable" >&2; exit 1; fi
SIGNER_OUTPUT="$("$APKSIGNER" verify --print-certs "$APK")"
BADGING_OUTPUT="$("$AAPT2" dump badging "$APK")"
if ! printf '%s\n' "$BADGING_OUTPUT" | grep -Fq "package: name='com.boardforge.app'"; then
  echo "APK application ID does not match com.boardforge.app" >&2
  exit 1
fi
SHA256="$(sha256sum "$APK" | awk '{print $1}')"
CERT_SHA256="$(printf '%s\n' "$SIGNER_OUTPUT" | sed -n 's/.*certificate SHA-256 digest: //p' | head -n 1)"
if [[ -z "$CERT_SHA256" ]]; then echo "APK signer certificate digest unavailable" >&2; exit 1; fi
SIZE="$(stat -c '%s' "$APK")"
mkdir -p "$(dirname "$REPORT")"
node - "$REPORT" "$SHA256" "$CERT_SHA256" "$SIZE" "$VARIANT" <<'NODE'
const fs=require('node:fs');
const [report,sha256,certificateSha256,size,buildVariant]=process.argv.slice(2);
fs.writeFileSync(report,JSON.stringify({
  verified:true,
  applicationId:'com.boardforge.app',
  sha256,
  fileSizeBytes:Number(size),
  certificateSha256,
  apksignerExitCode:0,
  aapt2Verified:true,
  verifiedAtUtc:new Date().toISOString(),
  buildVariant
},null,2)+'\n');
NODE
echo "Verified APK: $SHA256"
