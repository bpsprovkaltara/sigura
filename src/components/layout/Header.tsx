"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { signOut, useSession } from "next-auth/react";
import { LogOut, MapPin, User, Users } from "lucide-react";
import Link from "next/link";

export function Header() {
  const { data: session } = useSession();

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const handleSignOut = async () => {
    await signOut({ callbackUrl: "/login" });
  };

  if (!session) {
    return null;
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-16 items-center px-4 mx-auto">
        <Link href="/" className="flex items-center space-x-2">
          <MapPin className="h-6 w-6 text-primary" />
          <span className="font-bold text-lg">Updating Usaha</span>
        </Link>

        <div className="flex flex-1 items-center justify-end space-x-4">
          {session.user.role === "ADMIN" && (
            <Link href="/admin">
              <Button variant="ghost" size="sm">
                <Users className="h-4 w-4 mr-2" />
                <span className="hidden sm:inline">Admin</span>
              </Button>
            </Link>
          )}

          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="rounded-full">
                <Avatar>
                  <AvatarImage src="" alt={session.user.name || "User"} />
                  <AvatarFallback>
                    {getInitials(session.user.name || "User")}
                  </AvatarFallback>
                </Avatar>
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[300px] sm:w-[350px] p-0 border-l-0">
              <div className="h-full flex flex-col bg-white">
                <div className="bg-gradient-to-br from-blue-600 to-indigo-700 p-6 text-white">
                  <SheetHeader className="text-left mb-6">
                    <SheetTitle className="text-white text-xl">Profil Pengguna</SheetTitle>
                    <SheetDescription className="text-blue-100">
                      Kelola akun dan preferensi Anda
                    </SheetDescription>
                  </SheetHeader>

                  <div className="flex items-center space-x-4">
                    <Avatar className="h-16 w-16 border-4 border-white/20 shadow-lg">
                      <AvatarImage src="" alt={session.user.name || "User"} />
                      <AvatarFallback className="text-lg bg-white text-blue-600 font-bold">
                        {getInitials(session.user.name || "User")}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-bold text-lg leading-tight">{session.user.name}</p>
                      <p className="text-sm text-blue-100 opacity-90">
                        {session.user.email}
                      </p>
                      <span className="inline-block mt-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/20 text-white border border-white/20">
                        {session.user.role}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex-1 p-6 space-y-6 bg-slate-50/50">
                  <div className="space-y-3">
                    <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider pl-1">Menu Utama</h4>
                    <Link href="/profile" className="block">
                      <Button variant="outline" className="w-full justify-start h-12 bg-white hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 transition-all group">
                        <div className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center mr-3 group-hover:bg-blue-100 transition-colors">
                          <User className="h-4 w-4 text-slate-600 group-hover:text-blue-600" />
                        </div>
                        <span className="font-medium">Profil Saya</span>
                      </Button>
                    </Link>
                  </div>

                  <div className="pt-6 border-t border-slate-200">
                    <Button
                      variant="ghost"
                      className="w-full justify-start h-12 text-red-600 hover:text-red-700 hover:bg-red-50 transition-all group"
                      onClick={handleSignOut}
                    >
                      <div className="h-8 w-8 rounded-full bg-red-50 flex items-center justify-center mr-3 group-hover:bg-red-100 transition-colors">
                        <LogOut className="h-4 w-4" />
                      </div>
                      <span className="font-medium">Keluar Aplikasi</span>
                    </Button>
                  </div>
                </div>

                <div className="p-6 bg-slate-50 text-center text-xs text-slate-400 border-t">
                  &copy; 2025 BPS Provinsi Kalimantan Utara
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
