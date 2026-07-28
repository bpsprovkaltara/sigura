import { getServerSession } from "next-auth/next";
import { redirect, notFound } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { getFormForAssignments } from "@/modules/forms/queries";
import { AssignmentsList } from "./AssignmentsList";
import { PageContainer } from "@/components/layout/PageContainer";

export default async function AssignmentsPage({
  params,
}: {
  params: Promise<{ slug: string; formSlug: string }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "ADMIN") redirect("/login");

  const { slug, formSlug } = await params;
  const result = await getFormForAssignments(slug, formSlug);
  if (!result) notFound();
  const { form, enumerators } = result;

  return (
    <PageContainer
      width="form"
      breadcrumbOverrides={{ [slug]: form.project.name, [formSlug]: form.name }}
    >
      <div>
        <h1 className="text-2xl font-bold">Assignment — {form.name}</h1>
        <p className="text-sm text-muted-foreground">
          {form.project.name} · enumerator hanya bisa isi form ini di wilayah yang ditugaskan.
        </p>
      </div>
      <AssignmentsList formId={form.id} enumerators={enumerators} assignments={form.assignments} />
    </PageContainer>
  );
}
