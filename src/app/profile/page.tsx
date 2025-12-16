"use client";

import { useSession } from "next-auth/react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Building2, Mail, Phone, User as UserIcon, Calendar } from "lucide-react";

export default function ProfilePage() {
  const { data: session } = useSession();

  if (!session) {
    return null;
  }

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case "ADMIN":
        return "default";
      case "SUPERVISOR":
        return "secondary";
      default:
        return "outline";
    }
  };

  return (
    <div className="h-full w-full overflow-y-auto container mx-auto p-6 pb-32 md:pb-24 max-w-4xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Profil Saya</h1>
        <p className="text-muted-foreground mt-2">
          Informasi akun dan aktivitas Anda
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="md:col-span-1">
          <CardHeader>
            <CardTitle>Foto Profil</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center">
            <Avatar className="h-32 w-32 mb-4">
              <AvatarImage src="" alt={session.user.name || "User"} />
              <AvatarFallback className="text-3xl">
                {getInitials(session.user.name || "User")}
              </AvatarFallback>
            </Avatar>
            <h2 className="text-xl font-semibold text-center">
              {session.user.name}
            </h2>
            <Badge className="mt-2" variant={getRoleBadgeVariant(session.user.role)}>
              {session.user.role}
            </Badge>
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Informasi Akun</CardTitle>
            <CardDescription>
              Detail informasi akun Anda
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center space-x-4">
              <UserIcon className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">Nama Lengkap</p>
                <p className="text-sm text-muted-foreground">
                  {session.user.name}
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-4">
              <Mail className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">Email</p>
                <p className="text-sm text-muted-foreground">
                  {session.user.email}
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-4">
              <Building2 className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">Role</p>
                <p className="text-sm text-muted-foreground">
                  {session.user.role}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Statistik Aktivitas</CardTitle>
          <CardDescription>
            Ringkasan aktivitas pendataan Anda
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-lg border p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">Total Data</p>
                <Building2 className="h-4 w-4 text-muted-foreground" />
              </div>
              <p className="text-2xl font-bold mt-2">0</p>
              <p className="text-xs text-muted-foreground mt-1">
                Data usaha yang telah diinput
              </p>
            </div>

            <div className="rounded-lg border p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">Tersinkronisasi</p>
                <Calendar className="h-4 w-4 text-muted-foreground" />
              </div>
              <p className="text-2xl font-bold mt-2">0</p>
              <p className="text-xs text-muted-foreground mt-1">
                Data yang sudah di-sync
              </p>
            </div>

            <div className="rounded-lg border p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">Belum Sync</p>
                <Phone className="h-4 w-4 text-muted-foreground" />
              </div>
              <p className="text-2xl font-bold mt-2">0</p>
              <p className="text-xs text-muted-foreground mt-1">
                Data di perangkat lokal
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
