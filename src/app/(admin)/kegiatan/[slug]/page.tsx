import { getServerSession } from "next-auth/next";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { projects } from "@/application/composition/projects";
import { submissions } from "@/application/composition/submissions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FileSpreadsheet } from "lucide-react";
import { CreateFormDialog } from "./CreateFormDialog";
import { ProjectTabs } from "./ProjectTabs";
import { PageContainer } from "@/components/layout/PageContainer";
import { EmptyState } from "@/components/EmptyState";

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
  const project = await projects().getBySlug(slug);
  if (!project) notFound();

  const stats = await submissions().stats(project.id);

  return (
    <PageContainer width="data" breadcrumbOverrides={{ [project.slug]: project.name }}>
      <div>
        <h1 className="text-2xl font-bold">{project.name}</h1>
        {project.description && <p className="text-sm text-muted-foreground">{project.description}</p>}
      </div>

      <ProjectTabs projectSlug={project.slug} active="overview" pendingCount={stats.byStatus.PENDING} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Card>
          <CardContent>
            <p className="text-2xl font-bold">{stats.total}</p>
            <p className="text-xs text-muted-foreground">Total submission</p>
          </CardContent>
        </Card>
        {(["PENDING", "APPROVED", "REJECTED", "REVISION"] as const).map((s) => (
          <Card key={s}>
            <CardContent>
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

      {project.forms.length === 0 ? (
        <EmptyState
          icon={FileSpreadsheet}
          title="Belum ada form"
          description="Buat form pertama untuk mulai merancang kuesioner kegiatan ini."
        />
      ) : (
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
        </div>
      )}
    </PageContainer>
  );
}
