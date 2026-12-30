import type { Metadata, Viewport } from "next";
import { Fraunces, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { OrderNotificationProvider } from "@/components/OrderNotificationProvider";
import { SplashPreloader } from "@/components/SplashPreloader";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
  axes: ["SOFT", "WONK"],
});

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-sans",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-mono",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FAF8F4",
};

export const metadata: Metadata = {
  title: "Manomay — One Table, Every Kitchen.",
  description:
    "Multi-vendor QR food-park ordering platform: Unified Cart, Atomic Split Kitchen Dispatch (KOTs), PrepSync timing, and AI Menu Ingestion.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${ibmPlexSans.variable} ${ibmPlexMono.variable}`}
    >
      <body className="min-h-screen overflow-x-hidden bg-[#FAF8F4] text-[#1E1B18] font-sans">
        <SplashPreloader />
        <OrderNotificationProvider>{children}</OrderNotificationProvider>
      </body>
    </html>
  );
}
