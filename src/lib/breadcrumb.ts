export interface BreadcrumbSegment {
  label: string;
  href: string;
}

/** Label statis untuk segmen rute yang dikenal. Segmen dinamis (slug proyek/form)
 *  tidak masuk di sini — resolusinya lewat `labelOverrides` per halaman. */
const SEGMENT_LABELS: Record<string, string> = {
  kegiatan: "Kegiatan",
  "peta-tematik": "Peta Tematik",
  wilkerstat: "Wilkerstat",
  master: "Master Wilkerstat",
  users: "Users",
  profile: "Profil",
  lapangan: "Lapangan",
  data: "Data",
  peta: "Peta",
  review: "Review",
  builder: "Form Builder",
  assignments: "Assignment",
};

function humanize(segment: string): string {
  return segment.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Bangun trail breadcrumb dari pathname. Segmen dinamis (proyek/form) jatuh balik
 *  ke slug yang dihumanize kecuali nama entitas asli disuplai lewat `labelOverrides`
 *  (keyed by nilai mentah segmen, mis. slug proyek). */
export function buildBreadcrumb(
  pathname: string,
  labelOverrides: Record<string, string> = {}
): BreadcrumbSegment[] {
  const segments = pathname.split("/").filter(Boolean);
  let href = "";
  return segments.map((segment) => {
    href += `/${segment}`;
    const label = labelOverrides[segment] ?? SEGMENT_LABELS[segment] ?? humanize(segment);
    return { label, href };
  });
}
