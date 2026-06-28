import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title:       { default: "Islamic Q&A", template: "%s | Islamic Q&A" },
  description: "AI-powered Islamic Q&A — answers grounded in Quran & Sunnah",
  icons: { icon: "/favicon.ico" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
