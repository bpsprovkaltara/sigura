"use client";

import { useSession } from "next-auth/react";
import { SectionCard } from "@/components/patterns/section-card";
import { PageContainer } from "@/components/layout/PageContainer";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLE_LABEL } from "@/lib/labels";

export default function ProfilePage() {
  const { data: session, status } = useSession();
  const user = session?.user;

  return (
    <PageContainer title="Profil Akun" width="form">
      {status === "loading" ? (
        <Skeleton className="h-40 w-full" />
      ) : !user ? (
        <p className="text-muted-foreground">Sesi tidak tersedia.</p>
      ) : (
        <SectionCard title={user.name ?? "Pengguna SIGURA"}>
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">Email</dt>
              <dd className="mt-1 break-all font-medium">{user.email}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Peran</dt>
              <dd className="mt-1 font-medium">{ROLE_LABEL[user.role] ?? user.role}</dd>
            </div>
          </dl>
        </SectionCard>
      )}
    </PageContainer>
  );
}
