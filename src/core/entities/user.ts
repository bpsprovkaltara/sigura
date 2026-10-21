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

/** Data minimal untuk login kredensial; hash password tidak pernah keluar dari core. */
export interface UserCredentials extends Pick<UserRecord, "id" | "name" | "email" | "role" | "isActive"> {
  passwordHash: string;
}

/** Payload yang disimpan di session setelah login berhasil. */
export type SessionUser = Pick<UserRecord, "id" | "email" | "name" | "role">;
