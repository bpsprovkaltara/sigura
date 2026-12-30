import { expect, test, type Page } from "@playwright/test";

test("tamu mengikuti isian contoh dari lapangan sampai peta, lalu masuk", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Dari satu titik menjadi peta" })).toBeVisible();

    const send = page.getByRole("button", { name: "Kirim" });
    await expect(send).toBeDisabled();
    await page.getByLabel("Ada sinyal").click();
    await send.click();
    await expect(page.getByText("Terkirim")).toBeVisible();

    await page.getByRole("button", { name: "Setujui Usaha Contoh 1" }).click();
    await expect(page.getByText("termasuk yang baru saja Anda setujui")).toBeVisible();

    await page.getByRole("link", { name: "Masuk", exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
});

test.describe("teks pembuka saat digulir", () => {
    const scrollHalf = (page: Page) =>
        page.locator("main").evaluate((main) => main.scrollTo({ top: main.clientHeight * 0.5, behavior: "instant" }));
    const opacity = (page: Page) =>
        page.locator(".landing-hero-text").evaluate((node) => Number(getComputedStyle(node).opacity));

    test("memudar mengikuti gulir", async ({ page }) => {
        await page.goto("/");
        await expect.poll(() => opacity(page)).toBe(1);
        await scrollHalf(page);
        await expect.poll(() => opacity(page)).toBeLessThan(0.5);
    });

    test("tetap diam bila gerak dikurangi", async ({ page }) => {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.goto("/");
        await scrollHalf(page);
        await page.waitForTimeout(300);
        expect(await opacity(page)).toBe(1);
    });
});

test("penanda tahap mengikuti bagian yang sedang dibaca", async ({ page }) => {
    await page.goto("/");
    const current = page.getByRole("list", { name: "Tahap cerita" }).locator('[aria-current="step"]');
    await expect(current).toHaveCount(0);
    await page.locator("#pemeriksaan").evaluate((node) => {
        const main = node.closest("main")!;
        const top = node.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop;
        main.scrollTo({ top: top + main.clientHeight * 0.25, behavior: "instant" });
    });
    await expect(current).toHaveText(/Pemeriksaan/);
});

test("daftar peran menampilkan tangkapan layar halaman peran yang dipilih", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /^Supervisor/ }).click();
    await expect(page.getByRole("button", { name: /^Supervisor/ })).toHaveAttribute("aria-pressed", "true");
    const image = page.getByRole("img", { name: /peta-tematik/ });
    await expect(image).toBeVisible();
    await expect.poll(() => image.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0);
});
