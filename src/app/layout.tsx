import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { Providers } from "@/components/Providers";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "FACEFRAME AI – Facial analysis in your browser", template: "%s – FACEFRAME AI" },
  description: "Measure facial proportions, symmetry and structure from a photo. Everything runs in your browser and every calculation is documented.",
};
export const viewport: Viewport = { themeColor: "#08090c", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      {/* Repeats the connect-src rule from next.config.ts for hosts that drop custom headers. */}
      {process.env.NODE_ENV === "production" && <head><meta httpEquiv="Content-Security-Policy" content="connect-src 'self' blob: data:" /></head>}
      <body className="min-h-dvh"><Providers>{children}</Providers></body>
    </html>
  );
}
