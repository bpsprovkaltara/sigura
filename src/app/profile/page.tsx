"use client";

import { useSession } from "next-auth/react";
import { Mail, ShieldCheck, User } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function ProfilePage() {
  const { data: session, status } = useSession();

  if (status === "loading") return <div className="p-8 text-slate-500">Memuat profil…</div>;
  if (!session?.user) return <div className="p-8 text-slate-500">Sesi tidak tersedia.</div>;

  return (
    <div className="h-full overflow-y-auto p-6 md:p-10">
      <div className="mx-auto max-w-2xl">
        <h1 className="mb-6 text-2xl font-bold text-slate-900">Profil Akun</h1>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-3"><User className="h-5 w-5" />{session.user.name ?? "Pengguna SIGURA"}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="flex items-center gap-3"><Mail className="h-4 w-4 text-slate-500" /><span>{session.user.email}</span></div>
            <div className="flex items-center gap-3"><ShieldCheck className="h-4 w-4 text-slate-500" /><span>{session.user.role}</span></div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
