import type { InternalRole } from "@/core/entities/actor";
import type { UserCredentials, UserDetail, UserRecord } from "@/core/entities/user";

export interface NewUser {
  name: string;
  email: string;
  /** Sudah di-hash; port tidak pernah menerima password mentah. */
  passwordHash: string;
  role: InternalRole;
  phone?: string | null;
  nip?: string | null;
  isActive?: boolean;
}

/** Hanya field yang ada yang diubah; password tidak bisa diubah lewat sini. */
export type UserPatch = Partial<Pick<UserRecord, "name" | "email" | "role" | "phone" | "nip" | "isActive">>;

export interface UserRepository {
  emailExists(email: string): Promise<boolean>;
  nipExists(nip: string): Promise<boolean>;
  create(input: NewUser): Promise<UserRecord>;
  /** Semua user, terbaru dulu. */
  list(): Promise<UserRecord[]>;
  findById(id: string): Promise<UserDetail | null>;
  update(id: string, patch: UserPatch): Promise<UserRecord>;
  findCredentials(email: string): Promise<UserCredentials | null>;
}
