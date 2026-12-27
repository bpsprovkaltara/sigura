/** Perjalanan lapangan tanpa sinyal: aplikasi ditutup, dibuka lagi saat luring, diisi, lalu dikirim. */
import { PrismaClient } from "@prisma/client";
import { expect, test } from "@playwright/test";
import { TEST_PASSWORD } from "../prisma/test-accounts";
import { fieldConfigsToSchema } from "../src/modules/forms/palette";
import { integrationDatabaseUrl } from "../tests/support/integration-database";
import { logIn } from "./steps";

// Konfigurasi umum memblokir service worker; di sini justru itu yang diuji.
test.use({ serviceWorkers: "allow" });

const EMAIL = "luring@test.local";
const FORM_URL = "/lapangan/uji-luring/formulir-luring";

test.beforeAll(async () => {
    const db = new PrismaClient({ datasources: { db: { url: integrationDatabaseUrl() } } });
    // Akun sendiri, karena role-matrix mengandalkan akun seed tanpa tugas; hash sandinya sama.
    const { password } = await db.user.findUniqueOrThrow({ where: { email: "enumerator@test.local" } });
    const user = await db.user.upsert({
        where: { email: EMAIL },
        update: {},
        create: { email: EMAIL, name: "Uji Luring", password, role: "ENUMERATOR" },
    });
    const project = await db.project.upsert({
        where: { slug: "uji-luring" },
        update: {},
        create: { name: "Uji Luring", slug: "uji-luring", status: "ACTIVE", createdById: user.id },
    });
    if (!(await db.form.findFirst({ where: { projectId: project.id } }))) {
        const { schema, uiSchema } = fieldConfigsToSchema([{ key: "nama", type: "text", label: "Nama usaha", required: true }]);
        await db.form.create({
            data: {
                projectId: project.id,
                name: "Formulir Luring",
                slug: "formulir-luring",
                geoConfig: { location: "none", photos: { min: 0, max: 0 }, geotagPhoto: false },
                modes: { enumerator: true, selfSubmission: false },
                versions: { create: { version: 1, schema: schema as object, uiSchema: uiSchema as object, publishedById: user.id } },
                assignments: { create: { userId: user.id, areaCode: "6501010001001" } },
            },
        });
    }
    await db.$disconnect();
});

test("petugas membuka aplikasi tanpa jaringan, mengisi formulir, lalu mengirimnya", async ({ page, context }) => {
    await logIn(page, EMAIL, TEST_PASSWORD);
    await expect(page.getByRole("heading", { level: 1, name: "Lapangan" })).toBeVisible({ timeout: 15_000 });
    // Kunjungan daring sekali saja; formulirnya sendiri belum pernah dibuka.
    const ready = () =>
        page.evaluate(
            async (url) => (await navigator.serviceWorker.getRegistration())?.active?.state === "activated" && Boolean(await caches.match(url)),
            FORM_URL,
        );
    await expect.poll(ready, { timeout: 20_000 }).toBe(true);
    await page.close();

    await context.setOffline(true);
    const field = await context.newPage();
    await field.goto("/");
    await expect(field).toHaveURL(/\/lapangan$/);
    await field.getByRole("link", { name: /Formulir Luring/ }).click();
    await field.getByLabel("Nama usaha").fill("Usaha Contoh");
    await field.getByRole("button", { name: "Simpan (Offline)" }).click();
    await expect(field.getByText("Tersimpan offline")).toBeVisible();
    await field.getByRole("button", { name: "Kembali ke Daftar Form" }).click();
    await expect(field.getByText("1 menunggu dikirim")).toBeVisible();

    await context.setOffline(false);
    await field.getByRole("button", { name: "Kirim" }).click();
    await expect(field.getByText("1 data terkirim")).toBeVisible();
    await expect(field.getByText("0 menunggu dikirim")).toBeVisible();
});
