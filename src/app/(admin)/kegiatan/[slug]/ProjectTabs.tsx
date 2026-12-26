import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "overview", label: "Overview", suffix: "" },
  { key: "data", label: "Data", suffix: "/data" },
  { key: "peta", label: "Peta", suffix: "/peta" },
  { key: "review", label: "Review", suffix: "/review" },
] as const;

/** Sub-nav bergaya tab antar halaman kegiatan (route terpisah, bukan Radix Tabs client-panel) —
 *  dipasang di overview + data + peta + review supaya bisa pindah tanpa balik lewat browser back. */
export function ProjectTabs({
  projectSlug,
  active,
  pendingCount,
}: {
  projectSlug: string;
  active: (typeof TABS)[number]["key"];
  pendingCount?: number;
}) {
  return (
    <div className="flex gap-4 border-b">
      {TABS.map((tab) => {
        const isActive = tab.key === active;
        return (
          <Link
            key={tab.key}
            href={`/kegiatan/${projectSlug}${tab.suffix}`}
            className={cn(
              "relative flex items-center gap-1.5 py-2 text-sm font-medium transition-colors duration-fast ease-out",
              isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {tab.label}
            {tab.key === "review" && !!pendingCount && (
              <Badge variant="destructive" className="px-1.5 animate-in fade-in-0 zoom-in-50 duration-base ease-out">
                {pendingCount}
              </Badge>
            )}
            {isActive && (
              <span className="absolute inset-x-0 -bottom-px h-0.5 bg-primary animate-in fade-in-0 duration-base ease-out" />
            )}
          </Link>
        );
      })}
    </div>
  );
}
