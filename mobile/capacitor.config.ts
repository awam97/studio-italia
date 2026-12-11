import type { CapacitorConfig } from "@capacitor/cli";

// The apps are a native shell around the live portal: every screen, sign-in and payment comes from the website,
// so a portal release updates the apps without a new store build. APP_START_URL lets a build point at another
// deployment (for example a preview) without editing this file.
const startUrl = process.env.APP_START_URL || "https://madavia.eu/start";
const startHost = new URL(startUrl).hostname;

const config: CapacitorConfig = {
  appId: "net.studioinitalia.portal",
  appName: "Studio Italia",
  webDir: "www",
  // The portal reads this marker (student-portal/lib/native-app.ts) to hide what does not work in an app, such as Google sign-in.
  appendUserAgent: "StudioItaliaApp",
  backgroundColor: "#ffffff",
  server: {
    url: startUrl,
    // Pages on these hosts stay inside the app; any other link (Google Meet, university sites) opens in the phone's browser.
    allowNavigation: Array.from(new Set([startHost, "madavia.eu", "*.madavia.eu", "studioinitalia.net", "*.studioinitalia.net", "checkout.stripe.com", "*.stripe.com"])),
    errorPath: "offline.html",
  },
  android: {
    // Keeps the portal clear of the status bar and gesture bar on Android 15 and later.
    adjustMarginsForEdgeToEdge: "force",
  },
  ios: {
    contentInset: "never",
  },
  plugins: {
    StatusBar: { overlaysWebView: false, style: "LIGHT", backgroundColor: "#ffffff" },
    SplashScreen: { launchShowDuration: 900, launchAutoHide: true, backgroundColor: "#102b45", showSpinner: false },
  },
};

export default config;
