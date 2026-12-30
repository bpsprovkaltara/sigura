/**
 * PROTOTIPE: tangkapan layar dan video empat usulan tampilan halaman depan
 * (`/?usulan=N`) untuk ditinjau. Bukan uji regresi; dihapus setelah dipilih.
 * Gambar ke `test-results/landing-usulan/`.
 *
 * Usulan 4 memakai tangkapan layar asli halaman aplikasi yang diambil lebih dulu
 * dengan akun uji, lalu disajikan ke `/landing-usulan/*.png` lewat `page.route`.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { storageStatePath } from "./steps";

const OUT = "test-results/landing-usulan";
const shot = (page: Page, name: string) =>
    page.screenshot({ path: `${OUT}/${name}.png`, animations: "allow", caret: "hide" });

const jumpToChapter = (page: Page, id: string) =>
    page.locator(`#${id}`).evaluate((node) => {
        const main = node.closest("main")!;
        const top = node.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop;
        main.scrollTo({ top: top + main.clientHeight * 0.25, behavior: "instant" });
    });

const jumpTo = (target: Locator) =>
    target.evaluate((node) => {
        const main = node.closest("main")!;
        const top = node.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop;
        main.scrollTo({ top: top - 96, behavior: "instant" });
    });

const appShots = new Map<string, Buffer>();

test.use({ storageState: { cookies: [], origins: [] } });
test.use({ video: { mode: "on", size: { width: 1280, height: 720 } } });

test("ambil tangkapan layar aplikasi untuk usulan 4", async ({ browser }) => {
    test.setTimeout(120_000);
    const pages = [
        { name: "admin", account: "admin@test.local", path: "/kegiatan", viewport: { width: 1280, height: 800 } },
        { name: "enumerator", account: "enumerator@test.local", path: "/lapangan", viewport: { width: 390, height: 780 } },
        { name: "supervisor", account: "supervisor@test.local", path: "/peta-tematik", viewport: { width: 1280, height: 800 } },
        { name: "responden", account: null, path: "/isi/contoh/survei-contoh", viewport: { width: 390, height: 780 } },
    ];
    for (const item of pages) {
        const context = await browser.newContext({
            viewport: item.viewport,
            storageState: item.account ? storageStatePath(item.account) : { cookies: [], origins: [] },
        });
        const page = await context.newPage();
        await page.goto(item.path);
        await page.waitForTimeout(3_000);
        appShots.set(item.name, await page.screenshot());
        await page.screenshot({ path: `${OUT}/sumber-${item.name}.png` });
        await context.close();
    }
});

test.describe("desktop", () => {
    test.use({ viewport: { width: 1280, height: 720 } });

    test("usulan 1: kiriman terbang ke peta dan denyut keputusan", async ({ page }) => {
        test.setTimeout(90_000);
        await page.goto("/?usulan=1");
        await jumpToChapter(page, "lapangan");
        await page.waitForTimeout(3_400);
        await page.getByLabel("Ada sinyal").click();
        await page.waitForTimeout(400);
        await page.getByRole("button", { name: "Kirim" }).click();
        await page.waitForTimeout(350);
        await shot(page, "u1-01-kirim-melesat");
        await page.waitForTimeout(800);
        await shot(page, "u1-02-pin-berdenyut");
        await expect(page.getByText("Terkirim")).toBeVisible();
        await page.waitForTimeout(1_200);
        await jumpToChapter(page, "pemeriksaan");
        await page.waitForTimeout(3_400);
        await page.getByRole("button", { name: "Setujui Usaha Contoh 1" }).click();
        await page.waitForTimeout(400);
        await shot(page, "u1-03-setuju-berdenyut");
        await page.getByRole("button", { name: "Tolak Usaha Contoh 2" }).click();
        await page.waitForTimeout(400);
        await shot(page, "u1-04-tolak-berdenyut");
        await page.waitForTimeout(1_500);
    });

    test("usulan 2: penanda tahap cerita", async ({ page }) => {
        test.setTimeout(90_000);
        await page.goto("/?usulan=2");
        await page.waitForTimeout(1_500);
        for (const [id, name] of [
            ["lapangan", "u2-01-lapangan"],
            ["pemeriksaan", "u2-02-pemeriksaan"],
            ["peta", "u2-03-peta"],
        ]) {
            await jumpToChapter(page, id);
            await page.waitForTimeout(3_400);
            await shot(page, name);
        }
    });

    test("usulan 3: satu titik menyebar", async ({ page }) => {
        test.setTimeout(60_000);
        await page.goto("/?usulan=3");
        for (const [wait, name] of [
            [700, "u3-01-titik"],
            [900, "u3-02-denyut"],
            [800, "u3-03-menyebar"],
            [900, "u3-04-tumbuh"],
            [1_800, "u3-05-selesai"],
        ] as const) {
            await page.waitForTimeout(wait);
            await shot(page, name);
        }
    });

    test("usulan 4: tangkapan layar aplikasi di daftar peran", async ({ page }) => {
        test.setTimeout(60_000);
        await page.route("**/landing-usulan/*.png", (route) => {
            const name = route.request().url().split("/").pop()!.replace(".png", "");
            const body = appShots.get(name);
            return body ? route.fulfill({ contentType: "image/png", body }) : route.fulfill({ status: 404 });
        });
        await page.goto("/?usulan=4");
        await jumpTo(page.getByRole("heading", { level: 2, name: "Satu aplikasi, empat cara bekerja" }));
        await page.waitForTimeout(1_600);
        await shot(page, "u4-01-admin");
        await page.getByRole("button", { name: /^Enumerator/ }).hover();
        await page.waitForTimeout(250);
        await shot(page, "u4-02-ganti-bergerak");
        await page.waitForTimeout(700);
        await shot(page, "u4-03-enumerator");
        await page.getByRole("button", { name: /^Supervisor/ }).hover();
        await page.waitForTimeout(900);
        await shot(page, "u4-04-supervisor");
    });
});

test.describe("ponsel 390px", () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test("usulan 2 dan 4 di ponsel", async ({ page }) => {
        test.setTimeout(60_000);
        await page.route("**/landing-usulan/*.png", (route) => {
            const name = route.request().url().split("/").pop()!.replace(".png", "");
            const body = appShots.get(name);
            return body ? route.fulfill({ contentType: "image/png", body }) : route.fulfill({ status: 404 });
        });
        await page.goto("/?usulan=1,2,3,4");
        await page.waitForTimeout(3_000);
        await shot(page, "p-01-pembuka");
        await jumpToChapter(page, "pemeriksaan");
        await page.waitForTimeout(3_400);
        await shot(page, "p-02-tahap");
        await jumpTo(page.getByRole("heading", { level: 2, name: "Satu aplikasi, empat cara bekerja" }));
        await page.waitForTimeout(1_600);
        await shot(page, "p-03-peran");
        await page.getByRole("button", { name: /^Supervisor/ }).click();
        await page.locator("figure").scrollIntoViewIfNeeded();
        await page.waitForTimeout(900);
        await shot(page, "p-04-peran-gambar");
    });
});
