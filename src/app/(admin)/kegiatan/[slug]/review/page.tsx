import { getServerSession } from "next-auth/next";
import { redirect, notFound } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { getProjectBySlug } from "@/modules/projects/queries";
import { listPendingSubmissions } from "@/modules/submissions/queries";
import { ReviewQueue } from "./ReviewQueue";

export default async function ReviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "ADMIN") redirect("/login");

  const { slug } = await params;
  const project = await getProjectBySlug(slug);
  if (!project) notFound();

  const submissions = await listPendingSubmissions(project.id);

  return (
    <div className="container mx-auto flex max-w-3xl flex-col gap-6 p-4">
      <div>
        <h1 className="text-2xl font-bold">Review — {project.name}</h1>
        <p className="text-sm text-muted-foreground">{submissions.length} submission menunggu review.</p>
      </div>
      <ReviewQueue
        submissions={submissions.map((s) => ({
          ...s,
          createdAt: s.createdAt.toISOString(),
          data: s.data as Record<string, unknown>,
        }))}
      />
    </div>
  );
}
