"use client";

import { Fragment } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { buildBreadcrumb } from "@/lib/breadcrumb";
import { homeForRole } from "@/lib/role-home";

interface PageBreadcrumbProps {
  /** Ganti label segmen dinamis (slug proyek/form) dengan nama entitas asli,
   *  keyed by nilai mentah segmen (mis. `{ [project.slug]: project.name }`). */
  labelOverrides?: Record<string, string>;
}

/** Trail breadcrumb otomatis dari pathname saat ini. Tidak render untuk halaman
 *  top-level (kedalaman 1) — nilainya baru kelihatan di rute nested. */
export function PageBreadcrumb({ labelOverrides }: PageBreadcrumbProps) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const segments = buildBreadcrumb(pathname, labelOverrides);

  if (segments.length < 2) return null;

  const home = homeForRole(session?.user?.role);

  return (
    <Breadcrumb className="border-b px-4 py-2.5 sm:px-6">
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link href={home}>Beranda</Link>
          </BreadcrumbLink>
        </BreadcrumbItem>
        {segments.map((seg, i) => {
          const isLast = i === segments.length - 1;
          return (
            <Fragment key={i}>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                {isLast ? (
                  <BreadcrumbPage>{seg.label}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild>
                    <Link href={seg.href}>{seg.label}</Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
