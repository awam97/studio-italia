import type { Metadata } from "next";
import { Fraunces, Inter } from "next/font/google";
import ToastProvider from "./components/toast-provider";
import ConfirmProvider from "./components/confirm-provider";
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

export const metadata: Metadata = {
  title: "Studio Italia Student Portal",
  description: "Student application portal for studying in Italy.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} ${fraunces.variable}`}><ToastProvider><ConfirmProvider>{children}</ConfirmProvider></ToastProvider></body>
    </html>
  );
}
