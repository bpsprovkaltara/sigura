import type { ReactNode } from "react";
import { PageBreadcrumb } from "@/components/layout/PageBreadcrumb";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const MAX = {
  data: "max-w-screen-2xl",
  form: "max-w-3xl",
} as const;

interface PageContainerProps {
  /** Tanpa judul, kepala halaman tampil sebagai kerangka pemuatan (dipakai loading.tsx). */
  title?: string;
  description?: string;
  action?: ReactNode;
  /** Isi memenuhi sisa tinggi layar tanpa padding, mis. halaman peta. */
  fill?: boolean;
  width?: keyof typeof MAX;
  /** Ganti label segmen dinamis breadcrumb (slug proyek/form) dengan nama entitas asli. */
  breadcrumbOverrides?: Record<string, string>;
  className?: string;
  children: ReactNode;
}

/** Halaman dalam AppFrame: breadcrumb (rute nested), PageHeader berkisi, lalu isi halaman. */
export function PageContainer({
  title,
  description,
  action,
  fill = false,
  width = "data",
  breadcrumbOverrides,
  className,
  children,
}: PageContainerProps) {
  return (
    <div className={cn("flex flex-col", fill && "min-h-full pb-14 lg:h-full lg:pb-0")}>
      <PageBreadcrumb labelOverrides={breadcrumbOverrides} />
      {title ? (
        <PageHeader title={title} description={description} action={action} />
      ) : (
        <div data-slot="page-header" className="border-b" aria-busy="true">
          <Skeleton className="h-9 w-56 max-w-full" />
          <Skeleton className="mt-2 h-4 w-72 max-w-full" />
        </div>
      )}
      <div
        className={cn(
          "flex flex-col",
          fill ? "flex-1 lg:min-h-0" : ["gap-6 p-4 pb-24 sm:p-6 sm:pb-24 lg:pb-8", MAX[width]],
          className
        )}
      >
        {children}
      </div>
    </div>
  );
}
