import { getServerSession } from "next-auth/next";
import { redirect, notFound } from "next/navigation";
import type { RJSFSchema, UiSchema } from "@rjsf/utils";
import { authOptions } from "@/lib/auth";
import { forms } from "@/application/composition/forms";
import { EnumeratorFormPage } from "./EnumeratorFormPage";

export default async function LapanganFormPage({
  params,
}: {
  params: Promise<{ projectSlug: string; formSlug: string }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");

  const { projectSlug, formSlug } = await params;
  const result = await forms().forEnumerator(session.user.id, projectSlug, formSlug);
  if (result.status === "not-found") notFound();
  if (result.status === "unassigned") redirect("/lapangan");

  const { form, version } = result;
  const geoConfig = form.geoConfig as { location: "required" | "optional" | "none" };

  return (
    <EnumeratorFormPage
      projectSlug={projectSlug}
      formSlug={formSlug}
      formVersionId={version.id}
      ownerUserId={session.user.id}
      formName={form.name}
      projectName={form.project.name}
      schema={version.schema as RJSFSchema}
      uiSchema={(version.uiSchema as UiSchema) ?? undefined}
      locationMode={geoConfig.location}
    />
  );
}
