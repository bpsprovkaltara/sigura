import { getServerSession } from "next-auth/next";
import { redirect, notFound } from "next/navigation";
import type { RJSFSchema, UiSchema } from "@rjsf/utils";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getPublishedForm } from "@/modules/forms/queries";
import { EnumeratorFormPage } from "./EnumeratorFormPage";

export default async function LapanganFormPage({
  params,
}: {
  params: Promise<{ projectSlug: string; formSlug: string }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");

  const { projectSlug, formSlug } = await params;
  const form = await getPublishedForm(projectSlug, formSlug);
  if (!form) notFound();

  const modes = form.modes as { enumerator?: boolean };
  if (!modes.enumerator) notFound();

  const assignment = await prisma.assignment.findFirst({
    where: { userId: session.user.id, formId: form.id },
  });
  if (!assignment) redirect("/lapangan");

  const version = form.versions[0];
  if (!version) notFound();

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
