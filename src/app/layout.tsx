import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/layout/Header";
import { Sidebar } from "@/components/layout/Sidebar";
import { MobileNav } from "@/components/layout/MobileNav";
import { SessionProvider } from "@/components/providers/SessionProvider";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { Toaster } from "@/components/ui/sonner";
import { VersionChecker } from "@/components/VersionChecker";
import { LegacyDatabaseCleanup } from "@/components/LegacyDatabaseCleanup";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree" });

export const metadata: Metadata = {
  title: "SIGURA - Platform Pengumpulan Data Spasial",
  description: "Platform pengumpulan, validasi, dan penyajian data spasial Kalimantan Utara",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F8FA" },
    { media: "(prefers-color-scheme: dark)", color: "#0E1721" },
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
    <html lang="id" suppressHydrationWarning>
      <head>
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="icon" type="image/png" href="/favicon.png" />
      </head>
      <body className={`${figtree.className} ${figtree.variable} antialiased`}>
        <ThemeProvider>
          <SessionProvider>
            <VersionChecker />
            <LegacyDatabaseCleanup />
            <div className="flex h-screen w-full bg-background overflow-hidden">
              <Sidebar />
              <div className="flex flex-col flex-1 h-full w-full relative overflow-hidden">
                <Header />
                <main className="flex-1 relative w-full h-full overflow-y-auto overflow-x-hidden">
                  {children}
                </main>
              </div>
              <MobileNav />
            </div>
            <Toaster />
          </SessionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
