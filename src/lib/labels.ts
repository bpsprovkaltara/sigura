import type { StatusBadgeProps } from "@/components/ui/status-badge";

export const ROLE_LABEL: Record<string, string> = {
  ADMIN: "Admin",
  SUPERVISOR: "Supervisor",
  ENUMERATOR: "Enumerator",
};

interface StatusEntry {
  label: string;
  variant: StatusBadgeProps["variant"];
}

/** Label dan warna status per entitas; kuncinya nilai enum Prisma. */
export const STATUS = {
  kegiatan: {
    ACTIVE: { label: "Aktif", variant: "approved" },
    DRAFT: { label: "Draf", variant: "draft" },
    CLOSED: { label: "Ditutup", variant: "outline" },
    ARCHIVED: { label: "Diarsipkan", variant: "draft" },
  },
  submission: {
    PENDING: { label: "Menunggu", variant: "pending" },
    APPROVED: { label: "Disetujui", variant: "approved" },
    REJECTED: { label: "Ditolak", variant: "destructive" },
    REVISION: { label: "Revisi", variant: "revised" },
    DRAFT: { label: "Draf", variant: "draft" },
  },
  versi: {
    ACTIVE: { label: "Aktif", variant: "approved" },
    DRAFT: { label: "Draf", variant: "pending" },
    ARCHIVED: { label: "Diarsipkan", variant: "draft" },
    CANCELLED: { label: "Dibatalkan", variant: "destructive" },
  },
} satisfies Record<string, Record<string, StatusEntry>>;

export type StatusKind = keyof typeof STATUS;

export function statusEntry(kind: StatusKind, status: string): StatusEntry {
  const entries: Record<string, StatusEntry> = STATUS[kind];
  return entries[status] ?? { label: status, variant: "outline" };
}
