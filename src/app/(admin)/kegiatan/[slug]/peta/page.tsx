import { redirect, notFound } from "next/navigation";
import { currentActorOrNull } from "@/application/composition/auth";
import { projects } from "@/application/composition/projects";
import { submissions } from "@/application/composition/submissions";
import { PetaSubmission } from "./PetaSubmission";
import { PageBreadcrumb } from "@/components/layout/PageBreadcrumb";
import { ProjectTabs } from "../ProjectTabs";

export default async function PetaPage({ params }: { params: Promise<{ slug: string }> }) {
  const actor = await currentActorOrNull();
  if (actor?.role !== "ADMIN") redirect("/login");

  const { slug } = await params;
  const project = await projects().getBySlug(slug);
  if (!project) notFound();
  const stats = await submissions().stats(actor, project.id);

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-col gap-3 p-4 pb-0">
        <PageBreadcrumb labelOverrides={{ [project.slug]: project.name }} />
        <h1 className="text-2xl font-bold">Peta — {project.name}</h1>
        <ProjectTabs projectSlug={project.slug} active="peta" pendingCount={stats.byStatus.PENDING} />
      </div>
      <PetaSubmission
        projectSlug={project.slug}
        forms={project.forms.map((f) => ({ id: f.id, name: f.name }))}
      />
    </div>
  );
}
