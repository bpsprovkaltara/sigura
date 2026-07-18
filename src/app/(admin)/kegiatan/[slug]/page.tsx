import { getServerSession } from "next-auth/next";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { getProjectBySlug } from "@/modules/projects/queries";
import { getSubmissionStats } from "@/modules/submissions/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ClipboardCheck, Table2, Map as MapIcon } from "lucide-react";
import { CreateFormDialog } from "./CreateFormDialog";

const STATUS_LABEL: Record<string, string> = {
  PENDING: "Menunggu",
  APPROVED: "Disetujui",
  REJECTED: "Ditolak",
  REVISION: "Revisi",
  DRAFT: "Draft",
};

export default async function ProjectDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "ADMIN") redirect("/login");

  const { slug } = await params;
  const project = await getProjectBySlug(slug);
  if (!project) notFound();

  const stats = await getSubmissionStats(project.id);

  return (
    <div className="container mx-auto flex max-w-4xl flex-col gap-6 p-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{project.name}</h1>
          {project.description && <p className="text-sm text-muted-foreground">{project.description}</p>}
        </div>
        <div className="flex gap-2">
          <Link href={`/kegiatan/${project.slug}/data`}>
            <Button variant="outline">
              <Table2 className="size-4" />
              Data
            </Button>
          </Link>
          <Link href={`/kegiatan/${project.slug}/peta`}>
            <Button variant="outline">
              <MapIcon className="size-4" />
              Peta
            </Button>
          </Link>
          <Link href={`/kegiatan/${project.slug}/review`}>
            <Button variant="outline">
              <ClipboardCheck className="size-4" />
              Review
              {stats.byStatus.PENDING > 0 && (
                <Badge variant="destructive" className="ml-1 px-1.5">
                  {stats.byStatus.PENDING}
                </Badge>
              )}
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Card>
          <CardContent className="pt-6">
            <p className="text-2xl font-bold">{stats.total}</p>
            <p className="text-xs text-muted-foreground">Total submission</p>
          </CardContent>
        </Card>
        {(["PENDING", "APPROVED", "REJECTED", "REVISION"] as const).map((s) => (
          <Card key={s}>
            <CardContent className="pt-6">
              <p className="text-2xl font-bold">{stats.byStatus[s] ?? 0}</p>
              <p className="text-xs text-muted-foreground">{STATUS_LABEL[s]}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Form</h2>
        <CreateFormDialog projectId={project.id} projectSlug={project.slug} />
      </div>

      <div className="flex flex-col gap-3">
        {project.forms.map((f) => (
          <Link key={f.id} href={`/kegiatan/${project.slug}/${f.slug}/builder`}>
            <Card className="transition-colors hover:bg-accent/50">
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <CardTitle className="text-base">{f.name}</CardTitle>
                <div className="flex items-center gap-2">
                  {f._count.versions === 0 ? (
                    <Badge variant="outline">Belum publish</Badge>
                  ) : (
                    <Badge>v{f._count.versions}</Badge>
                  )}
                  {!f.isActive && <Badge variant="secondary">Nonaktif</Badge>}
                </div>
              </CardHeader>
              {f.description && (
                <CardContent className="text-sm text-muted-foreground">{f.description}</CardContent>
              )}
            </Card>
          </Link>
        ))}
        {project.forms.length === 0 && (
          <p className="text-sm text-muted-foreground">Belum ada form — buat yang pertama di atas.</p>
        )}
      </div>
    </div>
  );
}
