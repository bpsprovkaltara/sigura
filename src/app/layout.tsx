import type { Metadata, Viewport } from "next";
import { Archivo, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";
import { AppFrame } from "@/components/layout/AppFrame";
import { SessionProvider } from "@/components/providers/SessionProvider";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { Toaster } from "@/components/ui/sonner";
import { VersionChecker } from "@/components/VersionChecker";
import { LegacyDatabaseCleanup } from "@/components/LegacyDatabaseCleanup";

const plexSans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-ibm-plex-sans" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-ibm-plex-mono" });
const archivo = Archivo({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-archivo" });

export const metadata: Metadata = {
  title: "SIGURA - Platform Pengumpulan Data Spasial",
  description: "Platform pengumpulan, validasi, dan penyajian data spasial Kalimantan Utara",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F8F9F6" },
    { media: "(prefers-color-scheme: dark)", color: "#0C0E0B" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover", // Enable safe area insets for notched devices
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      data-ds-theme="teknis"
      className={`${plexSans.variable} ${plexMono.variable} ${archivo.variable}`}
      suppressHydrationWarning
    >
      <head>
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
      </head>
      <body className="antialiased">
        <ThemeProvider>
          <SessionProvider>
            <VersionChecker />
            <LegacyDatabaseCleanup />
            <AppFrame>{children}</AppFrame>
            <Toaster />
          </SessionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
