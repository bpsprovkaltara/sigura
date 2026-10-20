export const INTERNAL_ROLES = ["ADMIN", "SUPERVISOR", "ENUMERATOR"] as const;

export type InternalRole = (typeof INTERNAL_ROLES)[number];

/** Pengguna internal terautentikasi yang diteruskan dari session ke use case. */
export interface Actor {
  id: string;
  role: InternalRole;
}
