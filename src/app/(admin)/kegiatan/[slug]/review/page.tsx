import { getServerSession } from "next-auth/next";
import { redirect, notFound } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { projects } from "@/application/composition/projects";
import { submissions as submissionService } from "@/application/composition/submissions";
import { ReviewQueue } from "./ReviewQueue";
import { PageContainer } from "@/components/layout/PageContainer";
import { ProjectTabs } from "../ProjectTabs";

export default async function ReviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "ADMIN") redirect("/login");

  const { slug } = await params;
  const project = await projects().getBySlug(slug);
  if (!project) notFound();

  const submissions = await submissionService().pending(project.id);

  return (
    <PageContainer width="form" breadcrumbOverrides={{ [project.slug]: project.name }}>
      <div>
        <h1 className="text-2xl font-bold">Review — {project.name}</h1>
        <p className="text-sm text-muted-foreground">{submissions.length} submission menunggu review.</p>
      </div>

      <ProjectTabs projectSlug={project.slug} active="review" pendingCount={submissions.length} />
      <ReviewQueue
        submissions={submissions.map((s) => ({
          ...s,
          createdAt: s.createdAt.toISOString(),
          data: s.data as Record<string, unknown>,
        }))}
      />
    </PageContainer>
  );
}
