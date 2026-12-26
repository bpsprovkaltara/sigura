"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { LogOut } from "lucide-react";
import { navItems } from "@/components/layout/nav-items";
import { isActiveRoute } from "@/lib/breadcrumb";
import { cn } from "@/lib/utils";

const ITEM = "flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 border-t-2 px-1 text-xs transition-[color,scale] duration-fast ease-out active:scale-[0.98]";
const IDLE = "border-transparent text-muted-foreground hover:text-foreground";

export function MobileNav({ onSignOut }: { onSignOut: () => void }) {
  const pathname = usePathname();
  const role = useSession().data?.user?.role;
  const items = navItems.filter((item) => item.primary && (!role || item.roles.includes(role)));

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-safe lg:hidden"
      aria-label="Navigasi cepat"
    >
      <div className="mx-auto flex max-w-lg">
        {items.map(({ href, title, icon: Icon }) => {
          const active = isActiveRoute(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(ITEM, active ? "border-accent font-semibold text-foreground" : IDLE)}
            >
              <Icon className="size-5" />
              <span className="max-w-full truncate">{title}</span>
            </Link>
          );
        })}
        <button type="button" onClick={onSignOut} className={cn(ITEM, IDLE)}>
          <LogOut className="size-5" />
          Keluar
        </button>
      </div>
    </nav>
  );
}
