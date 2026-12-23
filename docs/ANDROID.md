# Android build

The Android application ID is com.boardforge.app and the version is 1.0.0 (versionCode 1). The project uses Capacitor 6, Java 17, minSdk 24, targetSdk 34, and compileSdk 34.

The default offline flavor omits the Android INTERNET permission. The sync flavor exists only when CI is explicitly dispatched with build_sync=true and adds that permission in its flavor manifest.

DocumentIOPlugin uses the Storage Access Framework. Imports are copied to app cache with a 10 MiB limit and read in chunks no larger than 256 KiB. Inline JSON is limited to 2 MiB. Exports are staged in cache and streamed to the user-selected destination. No broad storage permission is required.

The web build uses file-input and Blob-download fallbacks. The APK is published as a CI artifact only after apksigner and aapt2 checks and a recomputed SHA-256 report pass.
