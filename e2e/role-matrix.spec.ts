/**
 * Smoke matriks peran: tiap akun membuka halaman utamanya, lalu satu halaman
 * peran lain dan harus dikembalikan ke halaman utamanya (proxy.ts + homeForRole).
 */
import { expect, test } from "@playwright/test";
import { TEST_PASSWORD } from "../prisma/test-accounts";
import { logIn, storageStatePath } from "./steps";

interface Row {
    email: string;
    home: string;
    heading: string;
    text?: string;
    /** ADMIN boleh membuka semua halaman, jadi tidak punya halaman peran lain. */
    foreign?: string;
}

const MATRIX: Row[] = [
    { email: "admin@test.local", home: "/kegiatan", heading: "Kegiatan" },
    { email: "supervisor@test.local", home: "/peta-tematik", heading: "Peta Tematik", foreign: "/kegiatan" },
    ...["enumerator@test.local", "pegawai2@test.local", "tanpaunit@test.local"].map((email) => ({
        email,
        home: "/lapangan",
        heading: "Lapangan",
        text: "Belum ada form yang ditugaskan ke Anda",
        foreign: "/wilkerstat",
    })),
];

for (const row of MATRIX) {
    test.describe(row.email, () => {
        test.use({ storageState: storageStatePath(row.email) });

        test("halaman utama terbuka; halaman peran lain ditolak", async ({ page }) => {
            await page.goto("/");
            await expect(page).toHaveURL((url) => url.pathname === row.home);
            await expect(page.getByRole("heading", { level: 1, name: row.heading })).toBeVisible();
            if (row.text) await expect(page.getByText(row.text)).toBeVisible();

            if (row.foreign) {
                await page.goto(row.foreign);
                await expect(page).toHaveURL((url) => url.pathname === row.home);
            }
        });
    });
}

test("akun nonaktif tidak bisa masuk", async ({ page }) => {
    await logIn(page, "nonaktif@test.local", TEST_PASSWORD);
    await expect(page.getByText("Akun Anda tidak aktif. Hubungi administrator.")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
});
