/** Peramban dengan akselerasi grafis mati: halaman harus tetap utuh, dengan pengganti peta. */
import { expect, test } from "@playwright/test";
import { storageStatePath } from "./steps";

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
            return kind.startsWith("webgl") ? null : Reflect.apply(original, this, [kind, ...rest]);
        } as typeof original;
    });
});

test("halaman depan tetap menggambar peta dan mengikuti keputusan", async ({ page }) => {
    await page.goto("/");
    // Tiang tumbuh, bukan gambar diam.
    const column = page.locator("svg line").first();
    await expect(column).toBeAttached();
    const rise = () => column.evaluate((line: SVGLineElement) => line.y1.baseVal.value - line.y2.baseVal.value);
    const short = await rise();
    await expect.poll(rise).toBeGreaterThan(short + 3);

    await page.locator("#peta").scrollIntoViewIfNeeded();
    const tarakan = page.locator("div", { hasText: /^Kota Tarakan\d+$/ }).last();
    const total = async () => Number((await tarakan.innerText()).replace(/\D/g, ""));
    const before = await total();
    await page.getByRole("button", { name: "Setujui Usaha Contoh 1" }).click();
    await page.locator("#peta").scrollIntoViewIfNeeded();
    await expect.poll(total).toBe(before + 1);
});

test.describe("setelah masuk", () => {
    test.use({ storageState: storageStatePath("admin@test.local") });

    test("peta tematik menjelaskan sebabnya tanpa menggagalkan halaman", async ({ page }) => {
        await page.goto("/peta-tematik");
        await expect(page.getByText("akselerasi grafis (WebGL) tidak aktif")).toBeVisible();
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    });
});
