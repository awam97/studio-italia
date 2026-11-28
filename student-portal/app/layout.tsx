import type { Metadata, Viewport } from "next";
import { Fraunces, IBM_Plex_Sans_Arabic, Inter } from "next/font/google";
import ToastProvider from "./components/toast-provider";
import ConfirmProvider from "./components/confirm-provider";
import { I18nProvider } from "./components/i18n-provider";
import { localeDir } from "../lib/i18n/config";
import { getLocale, getTranslator } from "../lib/i18n/server";
import { BASE_OPEN_GRAPH, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "../lib/site";
import "./globals.css";
import "./design.css";
import "./pages.css";
import "./calm.css";
import "./destinations.css";
import "./typography.css";
import "./home.css";
import "./rtl.css";

// Fraunces for titles, Inter for everything else. Both are variable fonts, so one file each covers every weight.
const fraunces = Fraunces({
  subsets: ["latin"],
  axes: ["opsz"],
  display: "swap",
  variable: "--font-fraunces",
});

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

// The Arabic version uses IBM Plex Sans Arabic for titles and text (Fraunces and Inter have no Arabic letters).
// It is not preloaded, so English pages never download it.
const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
  variable: "--font-plex-arabic",
});

// Shared by every page. Pages set their own title (it fills the template) and, if public, a description and canonical link.
// The social preview image (public/og-image.jpg) is used wherever a page has no image of its own.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: t("Studio Italia: study in Italy with a personal advisor"), template: `%s · ${SITE_NAME}` },
    description: t.dynamic(SITE_DESCRIPTION),
    applicationName: SITE_NAME,
    openGraph: { ...BASE_OPEN_GRAPH, locale: t.locale === "ar" ? "ar_AR" : "en_GB" },
    twitter: { card: "summary_large_image", images: ["/og-image.jpg"] },
    formatDetection: { telephone: false, email: false, address: false },
  };
}

// viewportFit "cover" lets the fixed bottom bars use env(safe-area-inset-bottom) on phones with a home indicator, in Safari and in the mobile apps.
export const viewport: Viewport = { themeColor: "#102b45", viewportFit: "cover" };

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();
  return (
    <html lang={locale} dir={localeDir(locale)}>
      <body className={`${inter.variable} ${fraunces.variable} ${plexArabic.variable}`}><I18nProvider locale={locale}><ToastProvider><ConfirmProvider>{children}</ConfirmProvider></ToastProvider></I18nProvider></body>
    </html>
  );
}
