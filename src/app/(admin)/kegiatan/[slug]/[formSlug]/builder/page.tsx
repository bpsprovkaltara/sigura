import { getServerSession } from "next-auth/next";
import { redirect, notFound } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { getPublishedForm } from "@/modules/forms/queries";
import { schemaToFieldConfigs } from "@/modules/forms/palette";
import type { RJSFSchema, UiSchema } from "@rjsf/utils";
import { FormBuilder } from "./FormBuilder";

export default async function FormBuilderPage({
  params,
}: {
  params: Promise<{ slug: string; formSlug: string }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "ADMIN") redirect("/login");

  const { slug, formSlug } = await params;
  const form = await getPublishedForm(slug, formSlug);
  if (!form) notFound();

  const latest = form.versions[0];
  const initialFields = latest
    ? schemaToFieldConfigs(latest.schema as RJSFSchema, (latest.uiSchema as UiSchema) ?? undefined)
    : [];

  const modes = form.modes as { selfSubmission?: boolean };
  const publicUrl = latest && modes.selfSubmission ? `/isi/${form.project.slug}/${form.slug}` : null;

  return (
    <div className="container mx-auto flex max-w-5xl flex-col gap-6 p-4">
      <div>
        <h1 className="text-2xl font-bold">{form.name}</h1>
        <p className="text-sm text-muted-foreground">
          {form.project.name} · {latest ? `versi aktif v${latest.version}` : "belum pernah dipublish"}
        </p>
        {publicUrl && (
          <p className="mt-1 text-sm">
            Link publik:{" "}
            <a href={publicUrl} target="_blank" rel="noreferrer" className="text-primary underline">
              {publicUrl}
            </a>
          </p>
        )}
      </div>
      <FormBuilder formId={form.id} initialFields={initialFields} />
    </div>
  );
}
