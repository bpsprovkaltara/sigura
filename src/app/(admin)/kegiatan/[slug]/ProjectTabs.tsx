import Link from "next/link";
import { SectionTabs } from "@/components/patterns/section-tabs";

const TABS = [
  { key: "overview", label: "Ringkasan", suffix: "" },
  { key: "data", label: "Data", suffix: "/data" },
  { key: "peta", label: "Peta", suffix: "/peta" },
  { key: "review", label: "Review", suffix: "/review" },
] as const;

/** Tab antar halaman satu kegiatan; tiap tab adalah rute sendiri. */
export function ProjectTabs({
  projectSlug,
  active,
  pendingCount,
}: {
  projectSlug: string;
  active: (typeof TABS)[number]["key"];
  pendingCount?: number;
}) {
  const base = `/kegiatan/${projectSlug}`;
  return (
    <SectionTabs
      label="Bagian kegiatan"
      pathname={active === "overview" ? base : `${base}/${active}`}
      tabs={TABS.map(({ key, label, suffix }) => ({
        href: base + suffix,
        label: key === "review" && pendingCount ? `${label} (${pendingCount.toLocaleString("id-ID")})` : label,
      }))}
      renderLink={(tab, content) => <Link href={tab.href}>{content}</Link>}
      className="w-fit"
    />
  );
}
