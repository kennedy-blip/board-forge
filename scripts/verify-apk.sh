#!/usr/bin/env bash
set -euo pipefail
APK="\${1:?APK path required}"
REPORT="\${2:?verification report path required}"
if [[ ! -f "$APK" ]]; then echo "APK not found: $APK" >&2; exit 1; fi
SIGNER_OUTPUT="$(apksigner verify --print-certs "$APK")"
BADGING_OUTPUT="$(aapt2 dump badging "$APK")"
if ! printf '%s\n' "$BADGING_OUTPUT" | grep -Fq "package: name='com.boardforge.app'"; then
  echo "APK application ID does not match com.boardforge.app" >&2
  exit 1
fi
SHA256="$(sha256sum "$APK" | awk '{print $1}')"
CERT_SHA256="$(printf '%s\n' "$SIGNER_OUTPUT" | sed -n 's/.*certificate SHA-256 digest: //p' | head -n 1)"
if [[ -z "$CERT_SHA256" ]]; then echo "APK signer certificate digest unavailable" >&2; exit 1; fi
SIZE="$(stat -c '%s' "$APK")"
mkdir -p "$(dirname "$REPORT")"
node - "$REPORT" "$SHA256" "$CERT_SHA256" "$SIZE" <<'NODE'
const fs=require('node:fs');
const [report,sha256,certificateSha256,size]=process.argv.slice(2);
fs.writeFileSync(report,JSON.stringify({
  verified:true,
  applicationId:'com.boardforge.app',
  sha256,
  fileSizeBytes:Number(size),
  certificateSha256,
  apksignerExitCode:0,
  aapt2Verified:true,
  verifiedAtUtc:new Date().toISOString(),
  buildVariant:'debug'
},null,2)+'\n');
NODE
echo "Verified APK: $SHA256"
