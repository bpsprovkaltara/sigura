"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { cn } from "@/lib/utils";
import {
    LayoutDashboard,
    Map as MapIcon,
    Building2,
    Users,
    LogOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { signOut } from "next-auth/react";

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

    if (pathname === "/login") return null;

    const handleSignOut = async () => {
        // Use absolute URL for proper redirect in deployment
        const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
        await signOut({ callbackUrl: `${baseUrl}/login` });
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
                    {filteredNavItems.map((item) => {
                        // Check active state
                        const isActive = pathname === item.href || (item.href === "/map" && pathname === "/");

                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={cn(
                                    "flex flex-col items-center justify-center gap-1 min-w-[64px] py-1 rounded-xl transition-all duration-300",
                                    isActive
                                        ? "text-primary"
                                        : "text-gray-400 hover:text-gray-600"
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

                    {/* Profile / Logout Menu Trigger (Simplified for now) */}
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={handleSignOut}
                        className="flex flex-col items-center justify-center gap-1 min-w-[64px] h-auto py-1 hover:bg-transparent text-gray-400 hover:text-red-500 rounded-xl"
                    >
                        <div className="p-1.5 rounded-full">
                            <LogOut className="h-6 w-6" />
                        </div>
                        {/* Hidden label for alignment symmetry */}
                        <span className="text-[10px] font-medium opacity-0 h-0 w-0 overflow-hidden">
                            Logout
                        </span>
                    </Button>
                </div>
            </div>
        </div>
    );
}
