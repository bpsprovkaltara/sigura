import { getServerSession } from "next-auth/next";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { getProjectBySlug } from "@/modules/projects/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ClipboardCheck } from "lucide-react";
import { CreateFormDialog } from "./CreateFormDialog";

export default async function ProjectDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "ADMIN") redirect("/login");

  const { slug } = await params;
  const project = await getProjectBySlug(slug);
  if (!project) notFound();

  return (
    <div className="container mx-auto flex max-w-4xl flex-col gap-6 p-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{project.name}</h1>
          {project.description && <p className="text-sm text-muted-foreground">{project.description}</p>}
          <p className="mt-1 text-xs text-muted-foreground">
            {project._count.submissions} submission total
          </p>
        </div>
        <Link href={`/kegiatan/${project.slug}/review`}>
          <Button variant="outline">
            <ClipboardCheck className="size-4" />
            Review Submission
          </Button>
        </Link>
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
