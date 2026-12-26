"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn, isActiveRoute } from "@/lib/utils";
import { handleSignOut } from "@/lib/auth-utils";
import { navItems } from "@/components/layout/nav-items";

export function MobileNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = useSession();

  if (pathname === "/login" || pathname.startsWith("/isi/") || pathname.startsWith("/lapangan")) return null;

  const role = session?.user?.role;
  const items = navItems.filter((item) => item.primary && (!role || item.roles.includes(role)));

  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-background/95 px-4 pb-safe backdrop-blur md:hidden" aria-label="Navigasi utama">
      <div className="mx-auto flex max-w-md items-center justify-around py-2">
        {items.map((item) => {
          const active = isActiveRoute(pathname, item.href);
          return (
            <Link key={item.href} href={item.href} className={cn("flex min-w-16 flex-col items-center gap-1 rounded-xl p-2 text-xs transition-[color,transform,scale] duration-fast ease-out active:scale-[0.98]", active ? "text-primary" : "text-muted-foreground")}>
              <item.icon className="h-5 w-5" />
              {item.title}
            </Link>
          );
        })}
        <Button variant="ghost" onClick={() => void handleSignOut(router.replace)} className="flex h-auto min-w-16 flex-col gap-1 p-2 text-xs text-muted-foreground hover:text-destructive">
          <LogOut className="h-5 w-5" />
          Keluar
        </Button>
      </div>
    </nav>
  );
}
