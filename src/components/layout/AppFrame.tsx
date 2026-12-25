"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useState, type ReactNode } from "react";
import { Loader2, LogOut } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/ui/app-shell";
import type { AppSidebarNavItem } from "@/components/ui/app-sidebar";
import { Button } from "@/components/ui/button";
import { HeaderSearch } from "@/components/layout/HeaderSearch";
import { MobileNav } from "@/components/layout/MobileNav";
import { SiguraMark } from "@/components/layout/SiguraMark";
import { UserMenu } from "@/components/layout/UserMenu";
import { navItems, type NavItem } from "@/components/layout/nav-items";
import { handleSignOut } from "@/lib/auth-utils";
import { isActiveRoute } from "@/lib/breadcrumb";

const toShellItem = ({ title, href, icon: Icon, children }: NavItem): AppSidebarNavItem => ({
  id: href,
  label: title,
  href,
  icon: <Icon />,
  children: children?.map(toShellItem),
});

/** Kerangka aplikasi di atas AppShell. Halaman depan, login, formulir publik, dan lapangan tampil tanpa navigasi. */
export function AppFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = useSession();
  const [signingOut, setSigningOut] = useState(false);

  if (pathname === "/" || pathname === "/login" || pathname.startsWith("/isi/") || pathname.startsWith("/lapangan")) {
    return <main className="h-dvh overflow-y-auto overflow-x-hidden">{children}</main>;
  }

  const role = session?.user?.role;
  const allowed = navItems.filter((item) => !role || item.roles.includes(role));
  // Rute terpanjang yang cocok menang, supaya /wilkerstat/polygon tidak ikut menyalakan Ringkasan.
  const activeId = allowed
    .flatMap((item) => item.children ?? [item])
    .filter((item) => isActiveRoute(pathname, item.href))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  async function onSignOut() {
    setSigningOut(true);
    try {
      await handleSignOut(router.replace);
    } catch {
      toast.error("Gagal keluar", { description: "Silakan coba lagi atau muat ulang halaman." });
    }
    setSigningOut(false);
  }

  return (
    <>
      <AppShell
        groups={[{ items: allowed.map(toShellItem) }]}
        activeId={activeId}
        renderLink={(item, content) => <Link href={item.href ?? "#"}>{content}</Link>}
        logo={
          <span className="flex items-center gap-2.5 font-display text-lg font-bold text-sidebar-foreground">
            <SiguraMark onDark className="size-8" />
            SIGURA
          </span>
        }
        collapsedLogo={<SiguraMark onDark className="size-8" />}
        sidebarFooter={
          <Button
            variant="ghost"
            onClick={onSignOut}
            disabled={signingOut}
            className="w-full justify-start gap-3 px-3 text-sidebar-muted hover:bg-white/[0.06] hover:text-sidebar-foreground in-data-collapsed:justify-center in-data-collapsed:px-0"
          >
            {signingOut ? <Loader2 className="animate-spin" /> : <LogOut />}
            <span className="in-data-collapsed:sr-only">{signingOut ? "Memproses..." : "Keluar"}</span>
          </Button>
        }
        topbarStart={
          <>
            <span className="font-display text-lg font-bold lg:hidden">SIGURA</span>
            {role === "ADMIN" && (
              <div className="hidden w-full max-w-sm md:block">
                <HeaderSearch />
              </div>
            )}
          </>
        }
        topbarEnd={<UserMenu onSignOut={onSignOut} signingOut={signingOut} />}
        mainClassName="overflow-x-hidden"
      >
        {children}
      </AppShell>
      <MobileNav onSignOut={onSignOut} />
    </>
  );
}
