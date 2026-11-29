# Google Play store listing

Assets for the Studio Italia listing (package `net.studioinitalia.app`).

- `icon-512.png`: app icon, from `flutter_app/assets/images/app-icon.png`.
- `feature-graphic.png`: 1024×500 feature graphic.
- `screenshots/en`, `screenshots/ar`: 1080×1920 phone screenshots of the real app, rendered from the
  screen tests (`flutter_app/test/screens_test.dart` at 1080×1920) with sample data.
- `listing-en.txt`, `listing-ar.txt`: title, short and full description.

The upload key is not in the repository. Bundles from GitHub Actions are debug-signed unless the
`ANDROID_KEYSTORE_*` secrets are set; re-sign the `.aab` with the upload key before uploading.
