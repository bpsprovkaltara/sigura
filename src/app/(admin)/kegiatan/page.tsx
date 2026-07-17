import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { listProjects } from "@/modules/projects/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CreateProjectDialog } from "./CreateProjectDialog";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "outline"> = {
  ACTIVE: "default",
  DRAFT: "outline",
  CLOSED: "secondary",
  ARCHIVED: "secondary",
};

export default async function KegiatanPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "ADMIN") redirect("/login");

  const projects = await listProjects();

  return (
    <div className="container mx-auto flex max-w-4xl flex-col gap-6 p-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Kegiatan</h1>
          <p className="text-sm text-muted-foreground">
            Project pengumpulan data — tiap kegiatan punya kuesioner (Form) versioned sendiri.
          </p>
        </div>
        <CreateProjectDialog />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {projects.map((p) => (
          <Link key={p.id} href={`/kegiatan/${p.slug}`}>
            <Card className="h-full transition-colors hover:bg-accent/50">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">{p.name}</CardTitle>
                  <Badge variant={STATUS_VARIANT[p.status]}>{p.status}</Badge>
                </div>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                {p._count.forms} form · {p._count.submissions} submission · dibuat oleh {p.createdBy.name}
              </CardContent>
            </Card>
          </Link>
        ))}
        {projects.length === 0 && (
          <p className="text-sm text-muted-foreground">Belum ada kegiatan — buat yang pertama di atas.</p>
        )}
      </div>
    </div>
  );
}
