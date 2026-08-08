import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import { EVENT } from "@/lib/brand";
import "./globals.css";

const base = process.env.NEXT_PUBLIC_SITE_URL ?? "https://hhgoa-frame.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(base),
  title: `${EVENT.short} ${EVENT.year} — Frame Generator`,
  description:
    "Upload a photo, get a branded Hacker House Goa 2026 profile picture or builder pass. No login, no signup, one pass start to finish.",
  openGraph: {
    title: `${EVENT.name} ${EVENT.year} — Frame Generator`,
    description: "Make your builder pass in one tap.",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#0a0e12",
  width: "device-width",
  initialScale: 1,
  // The canvas is pinch-draggable; page zoom under it makes the gesture
  // ambiguous on iOS.
  maximumScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <body className="min-h-full">
        {children}
        {/* No-ops outside a Vercel deployment, so local dev sends nothing. */}
        <Analytics />
      </body>
    </html>
  );
}
