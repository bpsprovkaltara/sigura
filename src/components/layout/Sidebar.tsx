"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn, isActiveRoute } from "@/lib/utils";
import { Map as MapIcon, LogOut, ChevronLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { useSession } from "next-auth/react";
import { handleSignOut } from "@/lib/auth-utils";
import { toast } from "sonner";
import { navItems } from "@/components/layout/nav-items";

type SidebarProps = React.HTMLAttributes<HTMLDivElement>;

export function Sidebar({ className }: SidebarProps) {
    const pathname = usePathname();
    const { data: session } = useSession();
    const [isCollapsed, setIsCollapsed] = useState(true);

    if (pathname === "/login" || pathname.startsWith("/isi/") || pathname.startsWith("/lapangan")) return null;

    const userRole = session?.user?.role;

    const toggleCollapse = () => {
        setIsCollapsed(!isCollapsed);
    };

    return (
        <>
            {/* Mobile Trigger */}
            {/* Desktop Sidebar ONLY - Mobile uses Bottom Nav */}
            <div
                className={cn(
                    "hidden md:flex flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border shadow-xl transition-[width] duration-slow ease-in-out relative",
                    isCollapsed ? "w-[80px]" : "w-72",
                    className
                )}
            >
                <Button
                    onClick={toggleCollapse}
                    variant="ghost"
                    size="icon"
                    className="absolute -right-3 top-6 z-40 h-6 w-6 rounded-full bg-accent border border-primary text-primary-foreground shadow-md hover:bg-accent/90"
                    aria-label={isCollapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
                >
                    <ChevronLeft
                        className={cn("h-4 w-4 transition-transform duration-base ease-in-out", isCollapsed && "rotate-180")}
                    />
                </Button>

                <SidebarContent pathname={pathname} isCollapsed={isCollapsed} userRole={userRole} />
            </div>
        </>
    );
}

function SidebarContent({
    pathname,
    setOpen,
    isCollapsed = false,
    userRole,
}: {
    pathname: string;
    setOpen?: (open: boolean) => void;
    isCollapsed?: boolean;
    userRole?: string;
}) {
    const router = useRouter();
    const [isLoggingOut, setIsLoggingOut] = useState(false);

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

    // Filter navigation items based on user role
    const filteredItems = navItems.filter(item =>
        !userRole || item.roles.includes(userRole)
    );

    return (
        <div className="flex flex-col h-full">
            {/* Logo Area */}
            <div className={cn("p-6 flex items-center", isCollapsed ? "justify-center" : "justify-start")}>
                <div
                    className="flex items-center gap-2 font-heading text-2xl font-bold text-white tracking-tight cursor-default"
                >
                    <div className="rounded-lg bg-accent p-2 text-primary-foreground">
                        <MapIcon className="h-6 w-6" />
                    </div>
                    {!isCollapsed && <span className="animate-in fade-in-0 duration-base ease-out">SIGURA</span>}
                </div>
            </div>

            {/* Navigation */}
            <div className="flex-1 px-3 py-6 space-y-2 overflow-y-auto">
                {filteredItems.map((item) => {
                    const isActive = isActiveRoute(pathname, item.href);
                    const children = item.children?.filter((child) => !userRole || child.roles.includes(userRole));
                    return (
                        <div key={item.href} className="space-y-1">
                            <Link
                                href={item.href}
                                onClick={() => setOpen?.(false)}
                                className={cn(
                                    "flex items-center gap-3 px-3 py-3 rounded-full text-base font-medium transition-[color,background-color] duration-fast ease-out group relative",
                                    isActive
                                        ? "bg-accent text-accent-foreground shadow-md"
                                        : "text-sidebar-foreground/80 hover:bg-sidebar-primary hover:text-white",
                                    isCollapsed && "justify-center"
                                )}
                                title={isCollapsed ? item.title : undefined}
                            >
                                <item.icon className="h-5 w-5 min-w-[20px]" />
                                {!isCollapsed && <span className="animate-in fade-in-0 duration-base ease-out">{item.title}</span>}

                                {/* Tooltip for collapsed state */}
                                {isCollapsed && (
                                    <div className="pointer-events-none invisible absolute left-full ml-2 opacity-0 transition-[opacity,visibility] duration-fast ease-out group-hover:visible group-hover:opacity-100 bg-primary text-primary-foreground text-xs px-2 py-1 rounded whitespace-nowrap z-50 border border-accent/30">
                                        {item.title}
                                    </div>
                                )}
                            </Link>

                            {/* Submenu hanya saat parent aktif — sidebar ciut tidak
                                punya ruang untuk label, jadi submenu disembunyikan. */}
                            {!isCollapsed && isActive && children && children.length > 0 && (
                                <div className="ml-6 space-y-1 border-l border-sidebar-border pl-3 animate-in fade-in-0 slide-in-from-top-1 duration-base ease-out">
                                    {children.map((child) => (
                                        <Link
                                            key={child.href}
                                            href={child.href}
                                            onClick={() => setOpen?.(false)}
                                            className={cn(
                                                "flex items-center gap-2 px-3 py-2 rounded-full text-sm transition-colors duration-fast ease-out",
                                                isActiveRoute(pathname, child.href)
                                                    ? "bg-sidebar-primary text-white"
                                                    : "text-sidebar-foreground/70 hover:bg-sidebar-primary/60 hover:text-white"
                                            )}
                                        >
                                            <child.icon className="h-4 w-4 min-w-[16px]" />
                                            <span>{child.title}</span>
                                        </Link>
                                    ))}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            {/* Footer / Logout */}
            <div className="p-4 border-t border-sidebar-border">
                <Button
                    variant="ghost"
                    onClick={onSignOut}
                    disabled={isLoggingOut}
                    className={cn(
                        "w-full rounded-full text-sidebar-foreground/80 hover:bg-destructive/10 hover:text-destructive group disabled:opacity-50",
                        isCollapsed ? "justify-center px-0" : "justify-start gap-3 px-4"
                    )}
                    title={isCollapsed ? "Logout" : undefined}
                >
                    {isLoggingOut ? (
                        <Loader2 className="h-5 w-5 min-w-[20px] animate-spin" />
                    ) : (
                        <LogOut className="h-5 w-5 min-w-[20px]" />
                    )}
                    {!isCollapsed && (
                        <span className="animate-in fade-in-0 duration-base ease-out">
                            {isLoggingOut ? "Logging out..." : "Logout"}
                        </span>
                    )}
                </Button>
            </div>
        </div >
    );
}
