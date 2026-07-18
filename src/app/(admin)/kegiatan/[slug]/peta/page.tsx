import { getServerSession } from "next-auth/next";
import { redirect, notFound } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { getProjectBySlug } from "@/modules/projects/queries";
import { PetaSubmission } from "./PetaSubmission";

export default async function PetaPage({ params }: { params: Promise<{ slug: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "ADMIN") redirect("/login");

  const { slug } = await params;
  const project = await getProjectBySlug(slug);
  if (!project) notFound();

  return (
    <div className="flex h-full flex-col">
      <div className="p-4 pb-0">
        <h1 className="text-2xl font-bold">Peta — {project.name}</h1>
      </div>
      <PetaSubmission
        projectSlug={project.slug}
        forms={project.forms.map((f) => ({ id: f.id, name: f.name }))}
      />
    </div>
  );
}
