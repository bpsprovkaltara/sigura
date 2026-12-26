/**
 * Rekaman video motion UI untuk review (artefak CI `motion-recording`).
 * Hanya memakai akun uji seed; tidak mengubah data (dialog/konfirmasi ditutup
 * lewat Batal/Escape). Asersi sengaja ringan supaya tidak flaky — tujuannya video.
 */
import { expect, test, type Page } from "@playwright/test";
import { storageStatePath } from "./steps";

const VIDEO = { mode: "on", size: { width: 1280, height: 720 } } as const;
/** Jeda supaya animasi (120–480ms) terlihat jelas di video. */
const PAUSE = 700;

async function pause(page: Page): Promise<void> {
    await page.waitForTimeout(PAUSE);
}

// Playwright menolak `video` di dalam describe (memaksa worker baru), jadi diatur sekali per berkas.
test.use({ video: VIDEO });

test.describe("motion recording — desktop", () => {
    test.use({
        storageState: storageStatePath("admin@test.local"),
        viewport: { width: 1280, height: 720 },
    });

    test("navigasi, sidebar, dialog, sheet, dropdown, tab", async ({ page }) => {
        await page.goto("/kegiatan");
        await expect(page.getByRole("heading", { level: 1, name: "Kegiatan" })).toBeVisible();
        await pause(page);

        // Sidebar: perluas (lebar + label fade), lalu navigasi 3 halaman.
        await page.getByRole("button", { name: "Perluas sidebar" }).click();
        await pause(page);

        await page.getByRole("link", { name: "Master Wilkerstat", exact: true }).click();
        await expect(page.getByRole("heading", { level: 1, name: "Master Wilkerstat" })).toBeVisible();
        await pause(page);

        await page.getByRole("link", { name: "Peta Tematik", exact: true }).click();
        await expect(page.getByRole("heading", { level: 1, name: "Peta Tematik" })).toBeVisible();
        await pause(page);

        // Tab switcher Peta / Tabel / Import (panel fade).
        await page.getByRole("button", { name: "Tabel", exact: true }).click();
        await pause(page);
        await page.getByRole("button", { name: "Import", exact: true }).click();
        await pause(page);
        await page.getByRole("button", { name: "Peta", exact: true }).click();
        await pause(page);

        await page.getByRole("link", { name: "Users", exact: true }).click();
        await expect(page.getByRole("heading", { level: 1, name: "Daftar Pengguna" })).toBeVisible();
        await pause(page);

        // Ciutkan lalu perluas lagi sidebar.
        await page.getByRole("button", { name: "Ciutkan sidebar" }).click();
        await pause(page);
        await page.getByRole("button", { name: "Perluas sidebar" }).click();
        await pause(page);

        // Konfirmasi (AlertDialog): buka lalu Batal — tidak ada data berubah.
        const enumeratorRow = page.getByRole("row", { name: /Uji Enumerator/ });
        await enumeratorRow.getByRole("button", { name: "Nonaktifkan pengguna" }).click();
        await expect(page.getByRole("alertdialog")).toBeVisible();
        await pause(page);
        await page.getByRole("button", { name: "Batal" }).click();
        await pause(page);

        // Sheet (drawer kanan): buka edit pengguna lalu tutup dengan Escape.
        await enumeratorRow.getByRole("button", { name: "Edit pengguna" }).click();
        await expect(page.getByRole("dialog", { name: "Edit Pengguna" })).toBeVisible();
        await pause(page);
        await page.keyboard.press("Escape");
        await pause(page);

        // Dropdown menu pengguna di header.
        await page.locator('header button:has([data-slot="avatar"])').click();
        await expect(page.getByRole("menu")).toBeVisible();
        await pause(page);
        await page.keyboard.press("Escape");
        await pause(page);

        // Dialog: Kegiatan Baru, lalu tutup dengan Escape (tidak submit).
        await page.getByRole("link", { name: "Kegiatan", exact: true }).click();
        await expect(page.getByRole("heading", { level: 1, name: "Kegiatan" })).toBeVisible();
        await pause(page);
        await page.getByRole("button", { name: "Kegiatan Baru" }).click();
        await expect(page.getByRole("dialog", { name: "Kegiatan Baru" })).toBeVisible();
        await pause(page);
        await page.keyboard.press("Escape");
        await pause(page);

        // Select filter status.
        await page.locator("#status").click();
        await expect(page.getByRole("listbox")).toBeVisible();
        await pause(page);
        await page.keyboard.press("Escape");
        await pause(page);
    });
});

test.describe("motion recording — ponsel", () => {
    test.use({
        storageState: storageStatePath("admin@test.local"),
        viewport: { width: 390, height: 844 },
    });

    test("buka dan tutup menu navigasi mobile", async ({ page }) => {
        await page.goto("/kegiatan");
        await expect(page.getByRole("heading", { level: 1, name: "Kegiatan" })).toBeVisible();
        await pause(page);

        await page.getByRole("button", { name: "Buka menu navigasi" }).click();
        await expect(page.getByRole("dialog", { name: "SIGURA" })).toBeVisible();
        await pause(page);
        await page.keyboard.press("Escape");
        await pause(page);

        // Navigasi lewat bottom bar (press feedback + fade konten).
        await page.getByRole("link", { name: "Users", exact: true }).click();
        await expect(page.getByRole("heading", { level: 1, name: "Daftar Pengguna" })).toBeVisible();
        await pause(page);
    });
});
