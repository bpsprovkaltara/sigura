import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/layout/Header";
import { Sidebar } from "@/components/layout/Sidebar";
import { MobileNav } from "@/components/layout/MobileNav";
import { SessionProvider } from "@/components/providers/SessionProvider";
import { Toaster } from "@/components/ui/sonner";
import { VersionChecker } from "@/components/VersionChecker";
import { LegacyDatabaseCleanup } from "@/components/LegacyDatabaseCleanup";

const figtree = Figtree({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "SIGURA - Platform Pengumpulan Data Spasial",
  description: "Platform pengumpulan, validasi, dan penyajian data spasial Kalimantan Utara",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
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
    <html lang="id">
      <head>
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="icon" type="image/png" href="/favicon.png" />
      </head>
      <body className={`${figtree.className} antialiased`}>
        <SessionProvider>
          <VersionChecker />
          <LegacyDatabaseCleanup />
          <div className="flex h-screen w-full bg-slate-50 overflow-hidden">
            <div className="flex flex-col flex-1 h-full w-full relative overflow-hidden">
              <Header />
              <main className="flex-1 relative w-full h-full overflow-hidden">
                {children}
              </main>
            </div>
            <Sidebar />
            <MobileNav />
          </div>
          <Toaster />
        </SessionProvider>
      </body>
    </html>
  );
}
