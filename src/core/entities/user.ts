import type { InternalRole } from "@/core/entities/actor";

/** User tanpa password: bentuk yang boleh keluar dari API. */
export interface UserRecord {
  id: string;
  name: string;
  email: string;
  role: InternalRole;
  phone: string | null;
  nip: string | null;
  isActive: boolean;
  createdAt: Date;
}

/** Detail satu user untuk admin: UserRecord + waktu perubahan terakhir. */
export interface UserDetail extends UserRecord {
  updatedAt: Date;
}
