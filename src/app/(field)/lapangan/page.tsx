import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ChevronRight, ClipboardList } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { forms } from "@/application/composition/forms";
import { EmptyState } from "@/components/EmptyState";
import { FieldPage } from "@/components/layout/FieldPage";
import { Badge } from "@/components/ui/badge";
import { OutboxStatus } from "./OutboxStatus";

export default async function LapanganPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");

  const assigned = await forms().assignedTo(session.user.id);

  return (
    <FieldPage title="Lapangan" description="Form yang ditugaskan ke Anda.">
      <OutboxStatus userId={session.user.id} />

      <div className="flex flex-col gap-3">
        {assigned.map(({ form, areaCodes }) => (
          <Link
            key={form.id}
            href={`/lapangan/${form.project.slug}/${form.slug}`}
            className="flex items-center gap-3 border border-input bg-card p-4 transition-colors duration-fast ease-out hover:border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{form.name}</span>
              <span className="block text-sm text-muted-foreground">{form.project.name}</span>
              <span className="mt-2 flex flex-wrap gap-1">
                {areaCodes.map((code) => (
                  <Badge key={code} variant="outline" className="font-mono">
                    {code}
                  </Badge>
                ))}
              </span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
          </Link>
        ))}
        {assigned.length === 0 && <EmptyState icon={ClipboardList} title="Belum ada form yang ditugaskan ke Anda" />}
      </div>
    </FieldPage>
  );
}
