import type { SessionUser } from "@/core/entities/user";
import type { UserRepository } from "@/core/repositories/user-repository";

export interface AuthenticateUserDeps {
  users: Pick<UserRepository, "findCredentials">;
  comparePassword: (password: string, passwordHash: string) => Promise<boolean>;
}

export type AuthenticationResult =
  | { status: "ok"; user: SessionUser }
  | { status: "not-found" }
  | { status: "inactive"; userId: string }
  | { status: "wrong-password"; userId: string };

/** Login kredensial: akun nonaktif ditolak sebelum password dibandingkan. Pesan dan log milik edge. */
export async function authenticateUser(deps: AuthenticateUserDeps, email: string, password: string): Promise<AuthenticationResult> {
  const user = await deps.users.findCredentials(email);
  if (!user) return { status: "not-found" };
  if (!user.isActive) return { status: "inactive", userId: user.id };
  if (!(await deps.comparePassword(password, user.passwordHash))) return { status: "wrong-password", userId: user.id };
  return { status: "ok", user: { id: user.id, email: user.email, name: user.name, role: user.role } };
}
