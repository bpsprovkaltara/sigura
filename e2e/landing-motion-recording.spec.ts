/**
 * Rekaman gerak dan tangkapan layar halaman depan (`/`) untuk ditinjau manual,
 * bukan uji regresi visual. Tamu tanpa sesi; semua isian di halaman ini contoh
 * statis di kode, bukan data responden.
 *
 * Bingkai "-bergerak" sengaja diambil di tengah animasi Motion; bingkai lain
 * setelah gerak selesai. Gambar ke `test-results/landing-screenshots/`, video ke
 * `test-results/<uji>/video.webm` (artefak `motion-recording`).
 */
import { expect, test, type Locator, type Page } from "@playwright/test";

const OUT_DIR = "test-results/landing-screenshots";
/** Jeda tetap khusus rekaman, seperti `motion-recording.spec.ts`. */
const wait = (page: Page, ms: number) => page.waitForTimeout(ms);

/** `animations: "allow"` supaya bingkai di tengah gerak tidak dilompatkan ke akhir. */
const shot = (page: Page, name: string) =>
    page.screenshot({ path: `${OUT_DIR}/${name}.png`, animations: "allow", caret: "hide" });

/**
 * Lompat langsung (tanpa gulir halus) agar gerak masuk bagian itu terekam dari awal. Halaman depan
 * bergulir di `<main>` dari AppFrame, bukan di window. `shift` menyisakan ruang di bawah kepala halaman yang lengket.
 */
const jumpTo = (target: Locator, shift = 96) =>
    target.evaluate((node, gap) => {
        const main = node.closest("main")!;
        const top = node.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop;
        main.scrollTo({ top: top - gap, behavior: "instant" });
    }, shift);

/** Bab bergulir sampai kartunya di tengah layar dan petanya ikut berpindah (lihat `scroll-mt` di `Chapter`). */
const jumpToChapter = (page: Page, id: string) =>
    page.locator(`#${id}`).evaluate((node) => {
        const main = node.closest("main")!;
        const top = node.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop;
        main.scrollTo({ top: top + main.clientHeight * 0.25, behavior: "instant" });
    });

/** Tombol hero muncul paling akhir; opacity ada di pembungkusnya, bukan di tautannya. */
const heroButtons = (page: Page) => page.getByRole("link", { name: "Ikuti satu isian" }).locator("..");

test.use({ storageState: { cookies: [], origins: [] } });
test.use({ video: { mode: "on", size: { width: 1280, height: 720 } } });

test.describe("halaman depan desktop", () => {
    test.use({ viewport: { width: 1280, height: 720 } });

    test("gerak hero, bab lapangan, pemeriksaan, peta, peran, dan penutup", async ({ page }) => {
        test.setTimeout(120_000);

        await test.step("judul naik per kata", async () => {
            await page.goto("/");
            await expect(page.getByRole("heading", { level: 1, name: "Dari satu titik menjadi peta" })).toBeVisible();
            await wait(page, 350);
            await shot(page, "landing-01-hero-bergerak");
            await expect(heroButtons(page)).toHaveCSS("opacity", "1");
            await wait(page, 1_200);
            await shot(page, "landing-02-hero");
        });

        await test.step("teks pembuka memudar saat digulir", async () => {
            await page.mouse.wheel(0, 260);
            await wait(page, 500);
            await shot(page, "landing-03-hero-digulir");
        });

        await test.step("kartu lapangan naik, lalu status isian berganti", async () => {
            await jumpToChapter(page, "lapangan");
            await wait(page, 350);
            await shot(page, "landing-04-lapangan-bergerak");
            await wait(page, 2_600);
            await shot(page, "landing-05-lapangan");

            await page.getByLabel("Ada sinyal").click();
            await wait(page, 500);
            await page.getByRole("button", { name: "Kirim" }).click();
            await wait(page, 150);
            await shot(page, "landing-06-terkirim-bergerak");
            await expect(page.getByText("Terkirim")).toBeVisible();
            await wait(page, 900);
            await shot(page, "landing-07-terkirim");
        });

        await test.step("keputusan berganti menjadi status", async () => {
            await jumpToChapter(page, "pemeriksaan");
            await wait(page, 2_800);
            await page.getByRole("button", { name: "Setujui Usaha Contoh 1" }).click();
            await wait(page, 150);
            await shot(page, "landing-08-keputusan-bergerak");
            await page.getByRole("button", { name: "Tolak Usaha Contoh 2" }).click();
            await wait(page, 900);
            await shot(page, "landing-09-keputusan");
        });

        await test.step("peta tematik", async () => {
            await jumpToChapter(page, "peta");
            await expect(page.getByText("termasuk yang baru saja Anda setujui")).toBeVisible();
            await wait(page, 3_000);
            await shot(page, "landing-10-peta");
        });

        await test.step("peran masuk bergiliran", async () => {
            await jumpTo(page.getByRole("heading", { level: 2, name: "Satu aplikasi, empat cara bekerja" }));
            await wait(page, 500);
            await shot(page, "landing-11-peran-bergerak");
            await wait(page, 1_400);
            await shot(page, "landing-12-peran");
            await page.getByRole("button", { name: /^Supervisor/ }).hover();
            await page.waitForTimeout(250);
            await shot(page, "landing-12b-peran-ganti-bergerak");
            await page.waitForTimeout(800);
            await shot(page, "landing-12c-peran-supervisor");
        });

        await test.step("penutup", async () => {
            await page.locator("main").evaluate((main) => main.scrollTo({ top: main.scrollHeight, behavior: "instant" }));
            await expect(page.getByRole("heading", { level: 2, name: "Titik berikutnya menunggu dicatat" })).toHaveCSS(
                "opacity",
                "1",
            );
            await wait(page, 400);
            await shot(page, "landing-13-penutup");
        });
    });

    test("gerak dikurangi: konten tetap tampil tanpa bergeser", async ({ page }) => {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.goto("/");
        await expect(heroButtons(page)).toHaveCSS("opacity", "1");
        await expect(heroButtons(page)).toHaveCSS("transform", "none");
        await jumpToChapter(page, "lapangan");
        await wait(page, 1_200);
        await shot(page, "landing-14-gerak-dikurangi");
    });
});

test.describe("halaman depan ponsel 390px", () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test("hero dan kartu lapangan", async ({ page }) => {
        await page.goto("/");
        await expect(heroButtons(page)).toHaveCSS("opacity", "1");
        await wait(page, 600);
        await shot(page, "landing-15-ponsel-hero");
        await jumpToChapter(page, "lapangan");
        await wait(page, 2_400);
        await shot(page, "landing-16-ponsel-lapangan");
        await page.getByLabel("Ada sinyal").click();
        await page.getByRole("button", { name: "Kirim" }).click();
        await expect(page.getByText("Terkirim")).toBeVisible();
        await wait(page, 900);
        await shot(page, "landing-17-ponsel-terkirim");
    });
});
