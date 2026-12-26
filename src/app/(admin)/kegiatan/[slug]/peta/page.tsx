import { redirect, notFound } from "next/navigation";
import { currentActorOrNull } from "@/application/composition/auth";
import { projects } from "@/application/composition/projects";
import { submissions } from "@/application/composition/submissions";
import { PageContainer } from "@/components/layout/PageContainer";
import { ProjectTabs } from "../ProjectTabs";
import { PetaSubmission } from "./PetaSubmission";

export default async function PetaPage({ params }: { params: Promise<{ slug: string }> }) {
  const actor = await currentActorOrNull();
  if (actor?.role !== "ADMIN") redirect("/login");

  const { slug } = await params;
  const project = await projects().getBySlug(slug);
  if (!project) notFound();
  const stats = await submissions().stats(actor, project.id);

  return (
    <PageContainer fill title={`Peta ${project.name}`} breadcrumbOverrides={{ [project.slug]: project.name }}>
      <PetaSubmission
        projectSlug={project.slug}
        forms={project.forms.map((f) => ({ id: f.id, name: f.name }))}
        tabs={<ProjectTabs projectSlug={project.slug} active="peta" pendingCount={stats.byStatus.PENDING} />}
      />
    </PageContainer>
  );
}
