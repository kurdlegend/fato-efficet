import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Fato Studio | ستۆدیۆی فۆتۆ — Natural Portrait Enhancement",
  description:
    "100% free, zero-API, privacy-first natural portrait enhancement & real-time WebGL color grading studio preserving authentic skin texture and identity.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ckb" dir="rtl" className="dark">
      <body className="antialiased selection:bg-amber-400/30 selection:text-amber-100">
        {children}
      </body>
    </html>
  );
}
