# Studio Italia app (Flutter)

The native Android and iOS app for Studio Italia. It talks to the portal's JSON API (`student-portal/app/api`)
with the same session cookie as the website, so there is one set of accounts, data and rules.

Design: the mobile mockups (Fraunces + Inter, IBM Plex Sans Arabic in Arabic, the portal palette), bottom tab bars
and bottom sheets. English and Arabic (right to left); the Arabic text comes from the portal's own translations.

| Role | In the app now |
| --- | --- |
| Student | Home, Journey with payments (Stripe checkout), Explore (search, university profiles), Documents with camera / photo / file upload, Messages |
| Advisor, IT admin | Their portal inside the app until their native screens arrive |

## Download the APK and IPA

GitHub > **Actions** > **Flutter app** > **Run workflow** (it also runs on every change to `flutter_app/`).
When it finishes, download `studio-italia-flutter-android` and `studio-italia-flutter-ios` from the run's **Artifacts**.

- **Android:** `studio-italia.apk` installs on any phone (allow "Install unknown apps"). Without release signing
  secrets each build is signed with a new key, so uninstall the old one before installing a newer build.
  Add `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD` to get
  updates that install over each other and an `.aab` for Google Play.
- **iOS:** without signing secrets the run makes `studio-italia-unsigned.ipa`, which an iPhone will not install.
  With an Apple Developer account add `IOS_CERTIFICATE_P12_BASE64`, `IOS_CERTIFICATE_PASSWORD`,
  `IOS_PROVISIONING_PROFILE_BASE64` (Ad Hoc or App Store profile for `net.studioinitalia.app`) and `IOS_TEAM_ID`.

## Develop

```bash
cd flutter_app
flutter pub get
flutter run --dart-define=API_BASE=http://10.0.2.2:3000   # Android emulator against `next dev`
flutter analyze && flutter test --exclude-tags golden
flutter test --update-goldens test/screens_test.dart      # screen images in test/goldens/ for review
python3 tool/build_arabic.py                              # after adding strings to tool/ar_app.json
```

New English strings go through `t('…')`; add their Arabic to `tool/ar_app.json` (or to the portal's
`lib/i18n/*.ts` when the website uses the same text) and run `tool/build_arabic.py`.
