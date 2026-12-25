import { getServerSession } from "next-auth/next";
import { redirect, notFound } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { forms } from "@/application/composition/forms";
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
  const result = await forms().forAssignments(slug, formSlug);
  if (!result) notFound();
  const { form, enumerators } = result;

  return (
    <PageContainer
      title={`Assignment ${form.name}`}
      description="Enumerator hanya bisa mengisi form ini di wilayah yang ditugaskan."
      width="form"
      breadcrumbOverrides={{ [slug]: form.project.name, [formSlug]: form.name }}
    >
      <AssignmentsList formId={form.id} enumerators={enumerators} assignments={form.assignments} />
    </PageContainer>
  );
}
