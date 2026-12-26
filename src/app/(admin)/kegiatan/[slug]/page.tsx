import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { FileSpreadsheet } from "lucide-react";
import { currentActorOrNull } from "@/application/composition/auth";
import { projects } from "@/application/composition/projects";
import { submissions } from "@/application/composition/submissions";
import { EmptyState } from "@/components/EmptyState";
import { PageContainer } from "@/components/layout/PageContainer";
import { DataTableCard } from "@/components/patterns/data-table-card";
import { KpiCard } from "@/components/ui/kpi-card";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { statusEntry } from "@/lib/labels";
import { CreateFormDialog } from "./CreateFormDialog";
import { ProjectTabs } from "./ProjectTabs";

export default async function ProjectDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const actor = await currentActorOrNull();
  if (actor?.role !== "ADMIN") redirect("/login");

  const { slug } = await params;
  const project = await projects().getBySlug(slug);
  if (!project) notFound();

  const stats = await submissions().stats(actor, project.id);

  return (
    <PageContainer
      title={project.name}
      description={project.description ?? undefined}
      breadcrumbOverrides={{ [project.slug]: project.name }}
    >
      <ProjectTabs projectSlug={project.slug} active="overview" pendingCount={stats.byStatus.PENDING} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <KpiCard title="Total submission" value={stats.total.toLocaleString("id-ID")} />
        {(["PENDING", "APPROVED", "REJECTED", "REVISION"] as const).map((s) => (
          <KpiCard
            key={s}
            title={statusEntry("submission", s).label}
            value={(stats.byStatus[s] ?? 0).toLocaleString("id-ID")}
          />
        ))}
      </div>

      <DataTableCard title="Form" action={<CreateFormDialog projectId={project.id} projectSlug={project.slug} />}>
        {project.forms.length === 0 ? (
          <EmptyState
            icon={FileSpreadsheet}
            title="Belum ada form"
            description="Buat form pertama untuk mulai merancang kuesioner kegiatan ini."
            className="border-0"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-6">Nama</TableHead>
                <TableHead>Versi</TableHead>
                <TableHead className="pr-6">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {project.forms.map((f) => (
                <TableRow key={f.id}>
                  <TableCell className="pl-6">
                    <Link
                      href={`/kegiatan/${project.slug}/${f.slug}/builder`}
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      {f.name}
                    </Link>
                    {f.description && <p className="mt-0.5 text-xs text-muted-foreground">{f.description}</p>}
                  </TableCell>
                  <TableCell className="font-mono text-xs">{f._count.versions || "-"}</TableCell>
                  <TableCell className="pr-6">
                    <StatusBadge variant={!f.isActive ? "draft" : f._count.versions === 0 ? "pending" : "approved"}>
                      {!f.isActive ? "Nonaktif" : f._count.versions === 0 ? "Belum terbit" : "Terbit"}
                    </StatusBadge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DataTableCard>
    </PageContainer>
  );
}
