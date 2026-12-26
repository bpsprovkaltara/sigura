import { getServerSession } from "next-auth/next";
import { redirect, notFound } from "next/navigation";
import { authOptions } from "@/lib/auth";
import Link from "next/link";
import { forms } from "@/application/composition/forms";
import { schemaToFieldConfigs, type FieldConfig } from "@/modules/forms/palette";
import type { RJSFSchema, UiSchema } from "@rjsf/utils";
import { Button } from "@/components/ui/button";
import { ExternalLink, Users } from "lucide-react";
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
  const form = await forms().published(slug, formSlug);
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
      title={form.name}
      description={latest ? `Versi aktif v${latest.version}` : "Belum pernah diterbitkan"}
      breadcrumbOverrides={{ [slug]: form.project.name, [formSlug]: form.name }}
      action={
        <div className="flex flex-wrap gap-2">
          {publicUrl && (
            <Button variant="outline" asChild>
              <a href={publicUrl} target="_blank" rel="noreferrer">
                <ExternalLink />
                Buka Form Publik
              </a>
            </Button>
          )}
          {modes.enumerator && (
            <Button variant="outline" asChild>
              <Link href={`/kegiatan/${form.project.slug}/${form.slug}/assignments`}>
                <Users />
                Assignment
              </Link>
            </Button>
          )}
        </div>
      }
    >
      <FormBuilder formId={form.id} initialFields={initialFields} />
    </PageContainer>
  );
}
