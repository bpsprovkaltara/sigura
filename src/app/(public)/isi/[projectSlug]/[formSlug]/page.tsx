import { notFound } from "next/navigation";
import type { RJSFSchema, UiSchema } from "@rjsf/utils";
import { getPublishedForm } from "@/modules/forms/queries";
import { PublicFormPage } from "./PublicFormPage";

export default async function IsiFormPage({
  params,
}: {
  params: Promise<{ projectSlug: string; formSlug: string }>;
}) {
  const { projectSlug, formSlug } = await params;
  const form = await getPublishedForm(projectSlug, formSlug);
  if (!form) notFound();

  const modes = form.modes as { selfSubmission?: boolean };
  if (!modes.selfSubmission) notFound();

  const version = form.versions[0];
  if (!version) notFound();

  const geoConfig = form.geoConfig as { location: "required" | "optional" | "none" };

  return (
    <PublicFormPage
      projectSlug={projectSlug}
      formSlug={formSlug}
      formVersionId={version.id}
      formName={form.name}
      projectName={form.project.name}
      schema={version.schema as RJSFSchema}
      uiSchema={(version.uiSchema as UiSchema) ?? undefined}
      locationMode={geoConfig.location}
    />
  );
}
