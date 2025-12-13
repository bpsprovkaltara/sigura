"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
    LayoutDashboard,
    Map as MapIcon,
    LogOut,
    Settings,
    Menu,
    ChevronLeft,
    ChevronRight,
    Building2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useState } from "react";
import { signOut } from "next-auth/react";

const sidebarItems = [
    {
        title: "Dashboard",
        href: "/admin",
        icon: LayoutDashboard,
    },
    {
        title: "Map",
        href: "/map",
        icon: MapIcon,
    },
    {
        title: "Data Usaha",
        href: "/businesses",
        icon: Building2, // Need to import Building2
    },
    {
        title: "Settings",
        href: "/settings",
        icon: Settings,
    },
];

interface SidebarProps extends React.HTMLAttributes<HTMLDivElement> { }

export function Sidebar({ className }: SidebarProps) {
    const pathname = usePathname();
    const [open, setOpen] = useState(false);
    const [isCollapsed, setIsCollapsed] = useState(false);

    const toggleCollapse = () => {
        setIsCollapsed(!isCollapsed);
    };

    return (
        <>
            {/* Mobile Trigger */}
            <Sheet open={open} onOpenChange={setOpen}>
                <SheetTrigger asChild>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="md:hidden fixed top-4 right-4 z-50 text-teal-900 hover:text-teal-700"
                    >
                        <Menu className="h-6 w-6" />
                    </Button>
                </SheetTrigger>
                <SheetContent side="right" className="p-0 w-72 bg-sidebar border-l sm:border-l border-r-0">
                    <SidebarContent pathname={pathname} setOpen={setOpen} />
                </SheetContent>
            </Sheet>

            {/* Desktop Sidebar */}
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
                    className="absolute -left-3 top-6 z-50 h-6 w-6 rounded-full bg-lime-500 border border-teal-900 text-teal-900 shadow-md hover:bg-lime-400"
                >
                    {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
                </Button>

                <SidebarContent pathname={pathname} isCollapsed={isCollapsed} />
            </div>
        </>
    );
}

function SidebarContent({
    pathname,
    setOpen,
    isCollapsed = false,
}: {
    pathname: string;
    setOpen?: (open: boolean) => void;
    isCollapsed?: boolean;
}) {
    const handleSignOut = async () => {
        await signOut({ callbackUrl: "/login" });
    };

    return (
        <div className="flex flex-col h-full">
            {/* Logo Area */}
            <div className={cn("p-6 flex items-center", isCollapsed ? "justify-center" : "justify-start")}>
                <Link
                    href="/"
                    className="flex items-center gap-2 font-heading text-2xl font-bold text-white tracking-tight"
                    onClick={() => setOpen?.(false)}
                >
                    <div className="rounded-lg bg-lime-500 p-2 text-teal-900">
                        <MapIcon className="h-6 w-6" />
                    </div>
                    {!isCollapsed && <span>SIGURA</span>}
                </Link>
            </div>

            {/* Navigation */}
            <div className="flex-1 px-3 py-6 space-y-2 overflow-y-auto">
                {sidebarItems.map((item) => {
                    const isActive = pathname === item.href;
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setOpen?.(false)}
                            className={cn(
                                "flex items-center gap-3 px-3 py-3 rounded-full text-base font-medium transition-all duration-200 group relative",
                                isActive
                                    ? "bg-lime-500 text-teal-900 shadow-md"
                                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-white",
                                isCollapsed && "justify-center"
                            )}
                            title={isCollapsed ? item.title : undefined}
                        >
                            <item.icon className="h-5 w-5 min-w-[20px]" />
                            {!isCollapsed && <span>{item.title}</span>}

                            {/* Tooltip for collapsed state */}
                            {isCollapsed && (
                                <div className="absolute right-full mr-2 hidden group-hover:block bg-teal-900 text-white text-xs px-2 py-1 rounded whitespace-nowrap z-50 border border-lime-500/30">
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
                    onClick={handleSignOut}
                    className={cn(
                        "w-full rounded-full text-sidebar-foreground/80 hover:bg-red-500/10 hover:text-red-500 transition-all group",
                        isCollapsed ? "justify-center px-0 py-6" : "justify-start gap-3 px-4 py-6"
                    )}
                    title={isCollapsed ? "Logout" : undefined}
                >
                    <LogOut className="h-5 w-5 min-w-[20px]" />
                    {!isCollapsed && <span>Logout</span>}
                </Button>
            </div>
        </div>
    );
}
