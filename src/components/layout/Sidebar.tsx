"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
    LayoutDashboard,
    Map as MapIcon,
    LogOut,
    ChevronLeft,
    ChevronRight,
    Building2,
    Users,
    Loader2,
    Plus,
    User,
    Globe2,
    Layers,
    FileSpreadsheet,
    ClipboardList,
    Tent,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { useSession } from "next-auth/react";
import { handleSignOut } from "@/lib/auth-utils";
import { toast } from "sonner";
import { useMapStore } from "@/store/useMapStore";

const sidebarItems = [
    {
        title: "Map",
        href: "/map",
        icon: MapIcon,
        roles: ["ADMIN", "SUPERVISOR", "ENUMERATOR"],
    },
    {
        title: "Data Usaha",
        href: "/businesses",
        icon: Building2,
        roles: ["ADMIN", "SUPERVISOR", "ENUMERATOR"],
    },
    {
        title: "Profil",
        href: "/profile",
        icon: User,
        roles: ["SUPERVISOR", "ENUMERATOR"], // Non-admin only
    },
    {
        title: "Users",
        href: "/users",
        icon: Users,
        roles: ["ADMIN"],
    },
    {
        title: "Dashboard",
        href: "/admin",
        icon: LayoutDashboard,
        roles: ["ADMIN"],
    },
    {
        title: "Peta Tematik",
        href: "/peta-tematik",
        icon: Layers,
        roles: ["ADMIN", "SUPERVISOR"],
    },
    {
        title: "Data Tematik",
        href: "/data-tematik",
        icon: FileSpreadsheet,
        roles: ["ADMIN"],
    },
    {
        title: "Wilkerstat",
        href: "/wilkerstat",
        icon: Globe2,
        roles: ["ADMIN"],
    },
    {
        title: "Kegiatan",
        href: "/kegiatan",
        icon: ClipboardList,
        roles: ["ADMIN"],
    },
    {
        title: "Lapangan",
        href: "/lapangan",
        icon: Tent,
        roles: ["ADMIN", "SUPERVISOR", "ENUMERATOR"],
    },
];

interface SidebarProps extends React.HTMLAttributes<HTMLDivElement> { }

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
                    "hidden md:flex flex-col bg-sidebar text-sidebar-foreground border-l border-sidebar-border shadow-xl transition-all duration-300 relative",
                    isCollapsed ? "w-[80px]" : "w-72",
                    className
                )}
            >
                <Button
                    onClick={toggleCollapse}
                    variant="ghost"
                    size="icon"
                    className="absolute -left-3 top-6 z-40 h-6 w-6 rounded-full bg-accent border border-primary text-primary-foreground shadow-md hover:bg-accent/90"
                >
                    {isCollapsed ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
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
    const [isLoggingOut, setIsLoggingOut] = useState(false);

    const onSignOut = async () => {
        if (isLoggingOut) return;

        setIsLoggingOut(true);
        try {
            await handleSignOut();
        } catch (error) {
            toast.error("Gagal logout", {
                description: "Silakan coba lagi atau refresh halaman",
            });
            setIsLoggingOut(false);
        }
    };

    // Filter navigation items based on user role
    const filteredItems = sidebarItems.filter(item =>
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
                    {!isCollapsed && <span>SIGURA</span>}
                </div>
            </div>

            {/* Add Geotagging Button - Only for ADMIN */}
            {userRole === "ADMIN" && (
                <div className="px-3 pb-2">
                    <Link
                        href="/map"
                        onClick={() => {
                            useMapStore.getState().setIsAddingBusiness(true);
                        }}
                        className={cn(
                            "flex items-center gap-3 px-3 py-3 rounded-full text-base font-medium transition-all duration-200 group relative",
                            "text-sidebar-foreground/80 hover:bg-sidebar-primary hover:text-white",
                            isCollapsed && "justify-center"
                        )}
                        title={isCollapsed ? "Tambah Geotagging" : undefined}
                    >
                        <Plus className="h-5 w-5 min-w-[20px]" />
                        {!isCollapsed && <span>Tambah Geotagging</span>}
                    </Link>
                </div>
            )}

            {/* Navigation */}
            <div className="flex-1 px-3 py-6 space-y-2 overflow-y-auto">
                {filteredItems.map((item) => {
                    const isActive = pathname === item.href;
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setOpen?.(false)}
                            className={cn(
                                "flex items-center gap-3 px-3 py-3 rounded-full text-base font-medium transition-all duration-200 group relative",
                                isActive
                                    ? "bg-accent text-accent-foreground shadow-md"
                                    : "text-sidebar-foreground/80 hover:bg-sidebar-primary hover:text-white",
                                isCollapsed && "justify-center"
                            )}
                            title={isCollapsed ? item.title : undefined}
                        >
                            <item.icon className="h-5 w-5 min-w-[20px]" />
                            {!isCollapsed && <span>{item.title}</span>}

                            {/* Tooltip for collapsed state */}
                            {isCollapsed && (
                                <div className="absolute right-full mr-2 hidden group-hover:block bg-primary text-primary-foreground text-xs px-2 py-1 rounded whitespace-nowrap z-50 border border-accent/30">
                                    {item.title}
                                </div>
                            )}
                        </Link>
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
                        "w-full rounded-full text-sidebar-foreground/80 hover:bg-red-500/10 hover:text-red-500 transition-all group disabled:opacity-50",
                        isCollapsed ? "justify-center px-0 py-6" : "justify-start gap-3 px-4 py-6"
                    )}
                    title={isCollapsed ? "Logout" : undefined}
                >
                    {isLoggingOut ? (
                        <Loader2 className="h-5 w-5 min-w-[20px] animate-spin" />
                    ) : (
                        <LogOut className="h-5 w-5 min-w-[20px]" />
                    )}
                    {!isCollapsed && <span>{isLoggingOut ? "Logging out..." : "Logout"}</span>}
                </Button>
            </div>
        </div >
    );
}
