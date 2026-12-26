import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { forms } from "@/application/composition/forms";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ClipboardList } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { OutboxStatus } from "./OutboxStatus";

export default async function LapanganPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");

  const assigned = await forms().assignedTo(session.user.id);

  return (
    <div className="h-full overflow-y-auto bg-background">
      <div className="mx-auto flex max-w-lg flex-col gap-4 p-4">
        <div>
          <h1 className="text-xl font-bold">Lapangan</h1>
          <p className="text-sm text-muted-foreground">Form yang ditugaskan ke Anda.</p>
        </div>

        <OutboxStatus userId={session.user.id} />

        <div className="flex flex-col gap-3">
          {assigned.map(({ form, areaCodes }) => (
            <Link key={form.id} href={`/lapangan/${form.project.slug}/${form.slug}`}>
              <Card className="transition-colors duration-fast ease-out hover:bg-accent/50">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">{form.name}</CardTitle>
                  <p className="text-sm text-muted-foreground">{form.project.name}</p>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-1 pt-0">
                  {areaCodes.map((code) => (
                    <Badge key={code} variant="outline" className="font-mono text-xs">
                      {code}
                    </Badge>
                  ))}
                </CardContent>
              </Card>
            </Link>
          ))}
          {assigned.length === 0 && (
            <EmptyState icon={ClipboardList} title="Belum ada form yang ditugaskan ke Anda" />
          )}
        </div>
      </div>
    </div>
  );
}
