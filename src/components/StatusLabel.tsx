import { StatusBadge } from "@/components/ui/status-badge";
import { statusEntry, type StatusKind } from "@/lib/labels";

/** Status entitas sebagai StatusBadge berlabel Indonesia. */
export function StatusLabel({ kind, status }: { kind: StatusKind; status: string }) {
  const { label, variant } = statusEntry(kind, status);
  return <StatusBadge variant={variant}>{label}</StatusBadge>;
}
