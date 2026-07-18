"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import {
    LayoutDashboard,
    Map as MapIcon,
    Building2,
    Users,
    LogOut,
    Plus,
    Loader2,
    User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { handleSignOut } from "@/lib/auth-utils";
import { useMapStore } from "@/store/useMapStore";
import { toast } from "sonner";

const navItems = [
    {
        title: "Map",
        href: "/map",
        icon: MapIcon,
        roles: ["ADMIN", "SUPERVISOR", "ENUMERATOR"], // All roles
    },
    {
        title: "Data",
        href: "/businesses",
        icon: Building2,
        roles: ["ADMIN", "SUPERVISOR", "ENUMERATOR"], // All roles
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
        roles: ["ADMIN"], // ADMIN only
    },
    {
        title: "Dashboard",
        href: "/admin",
        icon: LayoutDashboard,
        roles: ["ADMIN"], // ADMIN only
    },
];

export function MobileNav() {
    const pathname = usePathname();
    const { data: session } = useSession();
    const [isLoggingOut, setIsLoggingOut] = useState(false);

    if (pathname === "/login" || pathname.startsWith("/isi/") || pathname.startsWith("/lapangan")) return null;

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
    const userRole = session?.user?.role;
    const filteredNavItems = navItems.filter(item =>
        !userRole || item.roles.includes(userRole)
    );

    return (
        <div className="fixed bottom-0 left-0 right-0 z-50 md:hidden pb-safe">
            {/* Glassmorphism Container */}
            <div className="bg-white/90 backdrop-blur-lg border-t border-gray-200 px-6 py-1 pb-4 shadow-[0_-4px_20px_-5px_rgba(0,0,0,0.1)]">
                <div className="flex items-center justify-between max-w-md mx-auto">
                    {/* Left Side Items */}
                    {filteredNavItems.slice(0, 2).map((item) => {
                        const isActive = pathname === item.href || (item.href === "/map" && pathname === "/");
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={cn(
                                    "flex flex-col items-center justify-center gap-1 min-w-[64px] py-1 rounded-xl transition-all duration-300",
                                    isActive ? "text-primary" : "text-gray-400 hover:text-gray-600"
                                )}
                            >
                                <div className={cn(
                                    "p-1.5 rounded-full transition-all duration-300",
                                    isActive ? "bg-orange-50" : "bg-transparent"
                                )}>
                                    <item.icon className={cn(
                                        "h-6 w-6 transition-all duration-300",
                                        isActive && "fill-current"
                                    )} />
                                </div>
                                <span className={cn(
                                    "text-[10px] font-medium transition-all duration-300",
                                    isActive ? "opacity-100" : "opacity-0 h-0 w-0 overflow-hidden"
                                )}>
                                    {item.title}
                                </span>
                            </Link>
                        );
                    })}

                    {/* Central FAB Button */}
                    <div className="relative -top-6">
                        <Button
                            size="icon"
                            className="h-14 w-14 rounded-full shadow-xl bg-gradient-to-tr from-primary to-orange-400 hover:from-primary/90 hover:to-orange-500 text-white ring-4 ring-white transition-all duration-300 hover:scale-105 active:scale-95"
                            onClick={() => {
                                // Navigate to map if not already there
                                if (pathname !== "/map" && pathname !== "/") {
                                    // We'll let the Link behavior handle nav mostly, but for now just click
                                }
                                // Trigger global add mode
                                useMapStore.getState().setIsAddingBusiness(true);
                            }}
                            asChild
                        >
                            <Link href="/map">
                                <Plus className="h-7 w-7" />
                            </Link>
                        </Button>
                    </div>

                    {/* Right Side Items */}
                    {filteredNavItems.slice(2).map((item) => {
                        const isActive = pathname === item.href;
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={cn(
                                    "flex flex-col items-center justify-center gap-1 min-w-[64px] py-1 rounded-xl transition-all duration-300",
                                    isActive ? "text-primary" : "text-gray-400 hover:text-gray-600"
                                )}
                            >
                                <div className={cn(
                                    "p-1.5 rounded-full transition-all duration-300",
                                    isActive ? "bg-orange-50" : "bg-transparent"
                                )}>
                                    <item.icon className={cn(
                                        "h-6 w-6 transition-all duration-300",
                                        isActive && "fill-current"
                                    )} />
                                </div>
                                <span className={cn(
                                    "text-[10px] font-medium transition-all duration-300",
                                    isActive ? "opacity-100" : "opacity-0 h-0 w-0 overflow-hidden"
                                )}>
                                    {item.title}
                                </span>
                            </Link>
                        );
                    })}

                    {/* Conditionally render Logout: Hide for ADMIN as they have it in dashboard */}
                    {userRole !== "ADMIN" && (
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={onSignOut}
                            disabled={isLoggingOut}
                            className="flex flex-col items-center justify-center gap-1 min-w-[64px] h-auto py-1 hover:bg-transparent text-gray-400 hover:text-red-500 rounded-xl disabled:opacity-50"
                        >
                            <div className="p-1.5 rounded-full">
                                {isLoggingOut ? (
                                    <Loader2 className="h-6 w-6 animate-spin" />
                                ) : (
                                    <LogOut className="h-6 w-6" />
                                )}
                            </div>
                            {/* Hidden label for alignment symmetry */}
                            <span className="text-[10px] font-medium opacity-0 h-0 w-0 overflow-hidden">
                                Logout
                            </span>
                        </Button>
                    )}
                </div>
            </div>
        </div>
    );
}
