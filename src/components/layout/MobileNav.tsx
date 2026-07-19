"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { ClipboardList, Layers, LogOut, Tent, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { handleSignOut } from "@/lib/auth-utils";

const navItems = [
  { title: "Kegiatan", href: "/kegiatan", icon: ClipboardList, roles: ["ADMIN"] },
  { title: "Peta", href: "/peta-tematik", icon: Layers, roles: ["ADMIN", "SUPERVISOR"] },
  { title: "Lapangan", href: "/lapangan", icon: Tent, roles: ["ADMIN", "SUPERVISOR", "ENUMERATOR"] },
  { title: "Pengguna", href: "/users", icon: Users, roles: ["ADMIN"] },
];

export function MobileNav() {
  const pathname = usePathname();
  const { data: session } = useSession();

  if (pathname === "/login" || pathname.startsWith("/isi/") || pathname.startsWith("/lapangan")) return null;

  const role = session?.user?.role;
  const items = navItems.filter((item) => !role || item.roles.includes(role));

  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-gray-200 bg-white/95 px-4 pb-safe backdrop-blur md:hidden" aria-label="Navigasi utama">
      <div className="mx-auto flex max-w-md items-center justify-around py-2">
        {items.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link key={item.href} href={item.href} className={cn("flex min-w-16 flex-col items-center gap-1 rounded-xl p-2 text-xs", active ? "text-primary" : "text-gray-500")}>
              <item.icon className="h-5 w-5" />
              {item.title}
            </Link>
          );
        })}
        <Button variant="ghost" onClick={() => void handleSignOut()} className="flex h-auto min-w-16 flex-col gap-1 p-2 text-xs text-gray-500 hover:text-red-500">
          <LogOut className="h-5 w-5" />
          Keluar
        </Button>
      </div>
    </nav>
  );
}
