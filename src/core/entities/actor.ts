export const INTERNAL_ROLES = ["ADMIN", "SUPERVISOR", "ENUMERATOR"] as const;

export type InternalRole = (typeof INTERNAL_ROLES)[number];

/** Nilai dari luar (body, session) yang benar-benar salah satu role internal. */
export function isInternalRole(value: unknown): value is InternalRole {
  return (INTERNAL_ROLES as readonly unknown[]).includes(value);
}

/** Pengguna internal terautentikasi yang diteruskan dari session ke use case. */
export interface Actor {
  id: string;
  role: InternalRole;
}
