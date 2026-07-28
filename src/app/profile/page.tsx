"use client";

import { useSession } from "next-auth/react";
import { Mail, ShieldCheck, User } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageContainer } from "@/components/layout/PageContainer";
import { Skeleton } from "@/components/ui/skeleton";

export default function ProfilePage() {
  const { data: session, status } = useSession();

  if (status === "loading") {
    return (
      <PageContainer width="form">
        <Skeleton className="h-8 w-40" />
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-48" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-5 w-56" />
            <Skeleton className="h-5 w-40" />
          </CardContent>
        </Card>
      </PageContainer>
    );
  }
  if (!session?.user) return <div className="p-8 text-muted-foreground">Sesi tidak tersedia.</div>;

  return (
    <PageContainer width="form">
      <h1 className="text-2xl font-bold text-foreground">Profil Akun</h1>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-3"><User className="h-5 w-5" />{session.user.name ?? "Pengguna SIGURA"}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="flex items-center gap-3"><Mail className="h-4 w-4 text-muted-foreground" /><span>{session.user.email}</span></div>
          <div className="flex items-center gap-3"><ShieldCheck className="h-4 w-4 text-muted-foreground" /><span>{session.user.role}</span></div>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
