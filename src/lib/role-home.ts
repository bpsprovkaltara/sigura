export type ApplicationRole = "ADMIN" | "SUPERVISOR" | "ENUMERATOR";

export function homeForRole(role?: string): string {
  if (role === "ADMIN") return "/kegiatan";
  if (role === "SUPERVISOR") return "/peta-tematik";
  return "/lapangan";
}
