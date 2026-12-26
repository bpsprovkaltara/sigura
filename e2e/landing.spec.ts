import { expect, test } from "@playwright/test";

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

test("peluncuran PWA saat luring menuju halaman lapangan", async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, "onLine", { get: () => false }));
    await page.goto("/");
    // Tanpa sesi, /lapangan meneruskan ke login.
    await expect(page).toHaveURL(/callbackUrl=%2Flapangan/);
});
