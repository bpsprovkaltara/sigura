import { cn } from "@/lib/utils";
import { PageBreadcrumb } from "@/components/layout/PageBreadcrumb";

const MAX = {
  data: "max-w-screen-2xl",
  form: "max-w-3xl",
  full: "max-w-none",
} as const;

interface PageContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  width?: keyof typeof MAX;
  /** Ganti label segmen dinamis breadcrumb (slug proyek/form) dengan nama entitas asli. */
  breadcrumbOverrides?: Record<string, string>;
}

/** Wrapper konten halaman terpusat — dua-tier lebar (data/tabel/peta lebar penuh
 *  terbatas vs form/baca sempit) + padding & bottom-clearance MobileNav yang konsisten.
 *  Breadcrumb otomatis muncul di rute nested (kedalaman ≥2). */
export function PageContainer({ width = "data", className, breadcrumbOverrides, children, ...props }: PageContainerProps) {
  return (
    <div
      className={cn(
        "mx-auto flex w-full flex-col gap-6 px-4 py-6 pb-24 sm:px-6 md:pb-8 lg:px-8",
        MAX[width],
        className
      )}
      {...props}
    >
      <PageBreadcrumb labelOverrides={breadcrumbOverrides} />
      {children}
    </div>
  );
}
