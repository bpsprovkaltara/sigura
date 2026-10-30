import type { Role } from "@prisma/client";

/**
 * Akun uji seragam (TESTING.md workspace §4): satu sumber untuk seed dev,
 * test, dan E2E. Sandi bukan rahasia; seed menolak menanamnya di produksi,
 * di host non-lokal, atau di database selain `sigura`, `*_dev`, `*_test`.
 */

export const TEST_PASSWORD = "Test1234!";

export interface TestAccount {
    email: string;
    name: string;
    role: Role;
    nip: string;
    isActive: boolean;
}

// NIP 18 digit dengan awalan 0000: jelas palsu, urut per peran.
export const TEST_ACCOUNTS: readonly TestAccount[] = [
    { email: "admin@test.local", name: "Uji Admin", role: "ADMIN", nip: "000000000000001001", isActive: true },
    { email: "supervisor@test.local", name: "Uji Supervisor", role: "SUPERVISOR", nip: "000000000000002001", isActive: true },
    { email: "enumerator@test.local", name: "Uji Enumerator", role: "ENUMERATOR", nip: "000000000000003001", isActive: true },
    // Peran sama dengan `enumerator`; sigura membatasi lewat keanggotaan proyek, bukan unit.
    { email: "pegawai2@test.local", name: "Uji Pegawai 2", role: "ENUMERATOR", nip: "000000000000003002", isActive: true },
    { email: "nonaktif@test.local", name: "Uji Nonaktif", role: "ENUMERATOR", nip: "000000000000003003", isActive: false },
    { email: "tanpaunit@test.local", name: "Uji Tanpa Unit", role: "ENUMERATOR", nip: "000000000000003004", isActive: true },
];

/** Alasan seed akun uji ditolak, atau `null` bila boleh. */
export function seedRefusalReason(env: Record<string, string | undefined>): string | null {
    if (env.NODE_ENV === "production") return "NODE_ENV=production";
    const value = env.DATABASE_URL;
    if (!value) return "DATABASE_URL kosong";
    let url: URL;
    try {
        url = new URL(value);
    } catch {
        return "DATABASE_URL tidak valid";
    }
    // Prisma menerima override host lewat query; host lokal yang membedakan dev dari Compose produksi.
    if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || url.searchParams.has("host")) {
        return `host database "${url.hostname}" bukan localhost`;
    }
    const name = decodeURIComponent(url.pathname.replace(/^\//, ""));
    if (name === "sigura" || /^[a-z0-9_]+_(dev|test)$/.test(name)) return null;
    return `nama database "${name}" bukan sigura, *_dev, atau *_test`;
}
