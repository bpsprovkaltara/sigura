import type { ReactNode } from "react";
import { PageHeader } from "@/components/ui/page-header";

/** Halaman satu kolom tanpa navigasi, untuk lapangan dan formulir publik di ponsel. */
export function FieldPage({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <div className="mx-auto min-h-full max-w-lg sm:border-x">
      <PageHeader title={title} description={description} />
      <div className="flex flex-col gap-4 p-4 pb-24">{children}</div>
    </div>
  );
}
