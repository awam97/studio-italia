import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import ToastProvider from "./components/toast-provider";
import ConfirmProvider from "./components/confirm-provider";
import "./globals.css";
import "./design.css";
import "./pages.css";
import "./calm.css";
import "./destinations.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  variable: "--font-poppins",
});

export const metadata: Metadata = {
  title: "Studio Italia Student Portal",
  description: "Student application portal for studying in Italy.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={poppins.variable}><ToastProvider><ConfirmProvider>{children}</ConfirmProvider></ToastProvider></body>
    </html>
  );
}
