import type { InternalRole } from "@/core/entities/actor";
import type { UserRecord } from "@/core/entities/user";

export interface NewUser {
  name: string;
  email: string;
  /** Sudah di-hash; port tidak pernah menerima password mentah. */
  passwordHash: string;
  role: InternalRole;
  phone?: string | null;
  nip?: string | null;
}

export interface UserRepository {
  emailExists(email: string): Promise<boolean>;
  nipExists(nip: string): Promise<boolean>;
  create(input: NewUser): Promise<UserRecord>;
}
