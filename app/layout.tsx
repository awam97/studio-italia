import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Studio Italia Student Portal",
  description: "Student application portal for studying in Italy.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
