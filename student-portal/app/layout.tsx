import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import ToastProvider from "./components/toast-provider";
import ConfirmProvider from "./components/confirm-provider";
import { BASE_OPEN_GRAPH, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "../lib/site";
import "./globals.css";
import "./design.css";
import "./pages.css";
import "./calm.css";
import "./destinations.css";
import "./typography.css";
import "./home.css";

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

// Shared by every page. Pages set their own title (it fills the template) and, if public, a description and canonical link.
// The social preview image (public/og-image.jpg) is used wherever a page has no image of its own.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME}: study in Italy with a personal advisor`, template: `%s · ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: BASE_OPEN_GRAPH,
  twitter: { card: "summary_large_image", images: ["/og-image.jpg"] },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = { themeColor: "#102b45" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} ${fraunces.variable}`}><ToastProvider><ConfirmProvider>{children}</ConfirmProvider></ToastProvider></body>
    </html>
  );
}
