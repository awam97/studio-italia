# Studio Italia mobile apps (web wrapper)

> The native app is being built in Flutter (`flutter_app/`). This wrapper keeps building until the Flutter app
> covers every role; it uses the app id `net.studioinitalia.portal` so both can be installed side by side.
> The iOS signing secrets below belong to the Flutter app (`net.studioinitalia.app`), so a signed wrapper IPA needs its own profile.

Android and iOS apps for the portal, built with [Capacitor](https://capacitorjs.com). The apps are a native shell
around https://studioinitalia.net: they open `/start`, which sends signed-in people to their portal and everyone
else to sign in. Every screen comes from the website, so a portal release updates the apps without a new build.

What the portal does differently inside the apps (the app adds `StudioItaliaApp` to the user agent,
see `student-portal/lib/native-app.ts`):

- "Continue with Google" is hidden, because Google blocks sign-in from app web views. Email and password work.

Links to other sites (Google Meet, university pages) open in the phone's browser. Stripe checkout stays in the app.

## Getting the APK and IPA

The GitHub Actions workflow `.github/workflows/mobile.yml` builds both apps. Open the repository's **Actions** tab,
choose **Mobile apps**, then **Run workflow**. When the run finishes, download `studio-italia-android` and
`studio-italia-ios` from the run's **Artifacts** section.

- **Android:** `studio-italia.apk` is debug-signed and installs on any Android phone (allow "Install unknown apps").
  For Google Play, add the `ANDROID_KEYSTORE_*` secrets and the run also produces a signed release APK and AAB.
- **iOS:** without signing secrets the run produces `studio-italia-unsigned.ipa`. iPhones only install signed apps,
  so to install it you need an Apple Developer account (99 USD a year) and these secrets:
  - `IOS_CERTIFICATE_P12_BASE64`: an Apple Distribution certificate exported as .p12, base64 encoded
  - `IOS_CERTIFICATE_PASSWORD`: the .p12 password
  - `IOS_PROVISIONING_PROFILE_BASE64`: an Ad Hoc (or App Store) profile for `net.studioinitalia.portal`, base64 encoded
  - `IOS_TEAM_ID`: the 10-character team ID
  - `IOS_EXPORT_METHOD` (optional): `release-testing` for Ad Hoc (default) or `app-store-connect` for TestFlight

## Working on it locally

```bash
cd mobile
npm install
npx cap add android   # or ios, on a Mac
npm run assets
npx cap sync
npx cap open android  # or ios
```

`APP_START_URL=https://… npx cap sync` points a build at another deployment. Icons and the splash screen come from
`assets/` (generated from the portal's icon and logo).
