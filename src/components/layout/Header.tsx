"use client";

import { useSession } from "next-auth/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { LogOut, Menu, User, Loader2, Sun, Moon, Monitor } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HeaderSearch } from "@/components/layout/HeaderSearch";
import { handleSignOut } from "@/lib/auth-utils";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn, isActiveRoute } from "@/lib/utils";
import { navItems } from "@/components/layout/nav-items";

export function Header() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- hydration-safe mount flag for next-themes; no derived-state alternative exists
  useEffect(() => setMounted(true), []);

  if (pathname === "/login" || pathname.startsWith("/isi/") || pathname.startsWith("/lapangan")) return null;

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const onSignOut = async () => {
    if (isLoggingOut) return;

    setIsLoggingOut(true);
    try {
      await handleSignOut(router.replace);
    } catch {
      toast.error("Gagal logout", {
        description: "Silakan coba lagi atau refresh halaman",
      });
      setIsLoggingOut(false);
    }
  };

  const userName = session?.user?.name || "Guest";
  const userEmail = session?.user?.email || "";
  const userRole = session?.user?.role || "";
  const drawerItems = navItems.filter((item) => !userRole || item.roles.includes(userRole));

  return (
    <header className="flex sticky top-0 z-30 h-16 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur-md md:gap-4 md:px-6">
      <Button
        variant="ghost"
        size="icon"
        className="rounded-full text-muted-foreground hover:bg-muted hover:text-primary md:hidden"
        onClick={() => setDrawerOpen(true)}
        aria-label="Buka menu navigasi"
      >
        <Menu className="h-5 w-5" />
      </Button>

      {/* Search / Title Area */}
      <div className="flex flex-1 items-center gap-4">
        <h1 className="text-xl font-bold tracking-tight text-primary hidden md:block">
          SIGURA
        </h1>
        {userRole === "ADMIN" && (
          <div className="hidden w-full max-w-sm md:block">
            <HeaderSearch />
          </div>
        )}
      </div>

      {/* Right Actions */}
      <div className="flex items-center gap-4">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="relative h-10 w-10 rounded-full">
              <Avatar className="h-10 w-10 border-2 border-background shadow-sm">
                <AvatarImage src="" alt={userName} />
                <AvatarFallback className="bg-muted text-primary font-bold">
                  {getInitials(userName)}
                </AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56" align="end">
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-1">
                <p className="text-sm font-medium leading-none">{userName}</p>
                <p className="text-xs leading-none text-muted-foreground">
                  {userEmail}
                </p>
                {userRole && (
                  <span className="text-[10px] font-bold text-primary-foreground bg-primary px-2 py-0.5 rounded-full w-fit">
                    {userRole}
                  </span>
                )}
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/profile">
                <User className="mr-2 h-4 w-4" />
                Profile
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <div className="flex items-center justify-between px-2 py-1.5">
              <span className="text-sm text-muted-foreground">Tema</span>
              <div className="flex items-center gap-1 rounded-md border p-0.5">
                {(
                  [
                    { value: "light", icon: Sun, label: "Terang" },
                    { value: "dark", icon: Moon, label: "Gelap" },
                    { value: "system", icon: Monitor, label: "Sistem" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-label={opt.label}
                    onClick={() => setTheme(opt.value)}
                    className={cn(
                      "rounded-sm p-1.5 text-muted-foreground transition-colors duration-fast ease-out hover:text-foreground",
                      mounted && theme === opt.value && "bg-muted text-foreground"
                    )}
                  >
                    <opt.icon className="h-3.5 w-3.5" />
                  </button>
                ))}
              </div>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:text-destructive cursor-pointer disabled:opacity-50"
              onClick={onSignOut}
              disabled={isLoggingOut}
            >
              {isLoggingOut ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <LogOut className="mr-2 h-4 w-4" />
              )}
              {isLoggingOut ? "Logging out..." : "Log out"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent
          side="left"
          className="flex w-72 flex-col gap-0 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground"
        >
          <SheetHeader className="border-b border-sidebar-border">
            <SheetTitle className="text-sidebar-foreground">SIGURA</SheetTitle>
          </SheetHeader>
          <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
            {drawerItems.map((item) => {
              const isActive = isActiveRoute(pathname, item.href);
              const children = item.children?.filter(
                (child) => !userRole || child.roles.includes(userRole)
              );
              return (
                <div key={item.href} className="space-y-1">
                  <Link
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-full px-3 py-3 text-base font-medium transition-colors duration-fast ease-out",
                      isActive
                        ? "bg-accent text-accent-foreground shadow-md"
                        : "text-sidebar-foreground/80 hover:bg-sidebar-primary hover:text-white"
                    )}
                  >
                    <item.icon className="h-5 w-5 min-w-[20px]" />
                    {item.title}
                  </Link>
                  {isActive && children && children.length > 0 && (
                    <div className="ml-6 space-y-1 border-l border-sidebar-border pl-3 animate-in fade-in-0 slide-in-from-top-1 duration-base ease-out">
                      {children.map((child) => (
                        <Link
                          key={child.href}
                          href={child.href}
                          onClick={() => setDrawerOpen(false)}
                          className={cn(
                            "flex items-center gap-2 rounded-full px-3 py-2 text-sm transition-colors duration-fast ease-out",
                            isActiveRoute(pathname, child.href)
                              ? "bg-sidebar-primary text-white"
                              : "text-sidebar-foreground/70 hover:bg-sidebar-primary/60 hover:text-white"
                          )}
                        >
                          <child.icon className="h-4 w-4 min-w-[16px]" />
                          {child.title}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
          <div className="border-t border-sidebar-border p-4">
            <Button
              variant="ghost"
              onClick={onSignOut}
              disabled={isLoggingOut}
              className="w-full justify-start gap-3 rounded-full text-sidebar-foreground/80 hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
            >
              {isLoggingOut ? (
                <Loader2 className="h-5 w-5 min-w-[20px] animate-spin" />
              ) : (
                <LogOut className="h-5 w-5 min-w-[20px]" />
              )}
              {isLoggingOut ? "Logging out..." : "Logout"}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </header>
  );
}
