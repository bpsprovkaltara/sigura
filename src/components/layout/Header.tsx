"use client";

import { useSession } from "next-auth/react";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Bell, Search, LogOut, User, Settings, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

export function Header() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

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
      await handleSignOut();
    } catch (error) {
      toast.error("Gagal logout", {
        description: "Silakan coba lagi atau refresh halaman",
      });
      setIsLoggingOut(false);
    }
  };

  const userName = session?.user?.name || "Guest";
  const userEmail = session?.user?.email || "";
  const userRole = session?.user?.role || "";

  return (
    <header className="hidden md:flex sticky top-0 z-30 h-20 items-center gap-4 border-b bg-white/80 px-6 backdrop-blur-md">
      {/* Search / Title Area */}
      <div className="flex flex-1 items-center gap-4">
        <h1 className="text-xl font-bold tracking-tight text-primary hidden md:block">
          SIGURA
        </h1>
        <div className="relative w-full max-w-sm hidden md:block">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            placeholder="Search..."
            className="pl-10 rounded-full border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-lime-500"
          />
        </div>
      </div>

      {/* Right Actions */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" className="rounded-full relative text-gray-500 hover:text-primary hover:bg-orange-50">
          <Bell className="h-5 w-5" />
          <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-red-500 border border-white"></span>
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="relative h-10 w-10 rounded-full">
              <Avatar className="h-10 w-10 border-2 border-white shadow-sm">
                <AvatarImage src="" alt={userName} />
                <AvatarFallback className="bg-orange-100 text-primary font-bold">
                  {getInitials(userName)}
                </AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56" align="end" forceMount>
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
            <DropdownMenuItem>
              <User className="mr-2 h-4 w-4" />
              Profile
            </DropdownMenuItem>
            <DropdownMenuItem>
              <Settings className="mr-2 h-4 w-4" />
              Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-red-600 focus:text-red-600 cursor-pointer disabled:opacity-50"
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
    </header>
  );
}
