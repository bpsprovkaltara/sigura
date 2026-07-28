import { getServerSession } from "next-auth/next";
import { redirect, notFound } from "next/navigation";
import { authOptions } from "@/lib/auth";
import Link from "next/link";
import { getPublishedForm } from "@/modules/forms/queries";
import { schemaToFieldConfigs, type FieldConfig } from "@/modules/forms/palette";
import type { RJSFSchema, UiSchema } from "@rjsf/utils";
import { Button } from "@/components/ui/button";
import { Users } from "lucide-react";
import { FormBuilder } from "./FormBuilder";
import { PageContainer } from "@/components/layout/PageContainer";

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
  // builderConfig (F5+) = sumber kebenaran apa adanya; form pra-F5 belum punya kolom ini,
  // fallback ke decoder lossy schemaToFieldConfigs supaya form lama tetap terbuka.
  const initialFields =
    (latest?.builderConfig as FieldConfig[] | null) ??
    (latest ? schemaToFieldConfigs(latest.schema as RJSFSchema, (latest.uiSchema as UiSchema) ?? undefined) : []);

  const modes = form.modes as { selfSubmission?: boolean; enumerator?: boolean };
  const publicUrl = latest && modes.selfSubmission ? `/isi/${form.project.slug}/${form.slug}` : null;

  return (
    <PageContainer
      width="data"
      breadcrumbOverrides={{ [slug]: form.project.name, [formSlug]: form.name }}
    >
      <div className="flex items-start justify-between gap-4">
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
        {modes.enumerator && (
          <Link href={`/kegiatan/${form.project.slug}/${form.slug}/assignments`}>
            <Button variant="outline">
              <Users className="size-4" />
              Assignment
            </Button>
          </Link>
        )}
      </div>
      <FormBuilder formId={form.id} initialFields={initialFields} />
    </PageContainer>
  );
}
