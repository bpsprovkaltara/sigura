/**
 * PROTOTIPE: tangkapan layar dan video empat usulan tampilan halaman depan
 * (`/?usulan=N`) untuk ditinjau. Bukan uji regresi; dihapus setelah dipilih.
 * Gambar ke `test-results/landing-usulan/`.
 *
 * Usulan 4 memakai tangkapan layar asli halaman aplikasi yang diambil lebih dulu
 * dengan akun uji, lalu disajikan ke `/landing-usulan/*.png` lewat `page.route`.
 */
import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "../prisma/test-accounts";
import { fieldConfigsToSchema } from "../src/modules/forms/palette";
import { integrationDatabaseUrl } from "../tests/support/integration-database";
import { logIn, storageStatePath } from "./steps";

const PETUGAS = "petugas.contoh@test.local";
const THEMATIC_VERSION = "2026.2";
const KAB: Record<string, string> = { Malinau: "6501", Bulungan: "6502", "Tana Tidung": "6503", Nunukan: "6504", "Kota Tarakan": "6571" };
const USAHA: Record<string, number> = { "6501": 2140, "6502": 5870, "6503": 960, "6504": 6420, "6571": 11350 };

/** Data contoh supaya tangkapan layar aplikasi tidak kosong. Akun petugas sendiri, karena role-matrix mengandalkan akun seed tanpa tugas. */
test.beforeAll(async () => {
    const db = new PrismaClient({ datasources: { db: { url: integrationDatabaseUrl() } } });
    const { password } = await db.user.findUniqueOrThrow({ where: { email: "enumerator@test.local" } });
    const user = await db.user.upsert({
        where: { email: PETUGAS },
        update: {},
        create: { email: PETUGAS, name: "Petugas Contoh", password, role: "ENUMERATOR" },
    });
    const kegiatan = [
        {
            name: "Pemutakhiran Usaha Kaltara 2027",
            slug: "pemutakhiran-usaha-2027",
            form: { name: "Daftar Usaha", slug: "daftar-usaha" },
            fields: [
                { key: "nama", type: "text", label: "Nama usaha", required: true },
                { key: "jenis", type: "select", label: "Jenis usaha", required: true, options: ["Perdagangan", "Makanan dan minuman", "Jasa", "Industri pengolahan"] },
                { key: "pekerja", type: "number", label: "Jumlah pekerja", required: true },
                { key: "telepon", type: "telepon", label: "Nomor telepon pemilik" },
            ],
        },
        {
            name: "Survei Kepuasan Layanan 2027",
            slug: "survei-kepuasan-2027",
            form: { name: "Kuesioner Kepuasan", slug: "kuesioner-kepuasan" },
            fields: [
                { key: "layanan", type: "select", label: "Layanan yang digunakan", required: true, options: ["Perpustakaan", "Konsultasi statistik", "Penjualan publikasi"] },
                { key: "nilai", type: "radio", label: "Seberapa puas Anda?", required: true, options: ["Sangat puas", "Puas", "Cukup", "Kurang"] },
                { key: "saran", type: "textarea", label: "Saran untuk kami" },
            ],
        },
    ] as const;
    for (const item of kegiatan) {
        const project = await db.project.upsert({
            where: { slug: item.slug },
            update: {},
            create: { name: item.name, slug: item.slug, status: "ACTIVE", createdById: user.id },
        });
        if (await db.form.findFirst({ where: { projectId: project.id } })) continue;
        const { schema, uiSchema } = fieldConfigsToSchema(item.fields as unknown as Parameters<typeof fieldConfigsToSchema>[0]);
        await db.form.create({
            data: {
                projectId: project.id,
                name: item.form.name,
                slug: item.form.slug,
                geoConfig: { location: "none", photos: { min: 0, max: 0 }, geotagPhoto: false },
                modes: { enumerator: true, selfSubmission: true },
                versions: { create: { version: 1, schema: schema as object, uiSchema: uiSchema as object, publishedById: user.id } },
                assignments: { create: { userId: user.id, areaCode: "6501010001001" } },
            },
        });
    }
    // Peta tematik contoh: lima kabupaten/kota Kaltara dari data halaman depan, dengan satu dataset.
    // Dihapus lagi di afterAll supaya uji lain tidak melihat versi wilkerstat aktif.
    const admin = await db.user.findUniqueOrThrow({ where: { email: "admin@test.local" } });
    const version = await db.wilkerstatVersion.upsert({
        where: { code: THEMATIC_VERSION },
        update: {},
        create: { code: THEMATIC_VERSION, year: 2026, semester: 2, status: "ACTIVE" },
    });
    const { areas } = JSON.parse(readFileSync("src/components/landing/kaltara.json", "utf8")) as {
        areas: { features: { properties: { name: string }; geometry: object }[] };
    };
    for (const { properties, geometry } of areas.features) {
        const code = KAB[properties.name];
        const area = await db.area.upsert({
            where: { versionId_level_code: { versionId: version.id, level: "KABUPATEN", code } },
            update: {},
            create: { versionId: version.id, level: "KABUPATEN", code, parentCode: "65", name: properties.name.toUpperCase() },
        });
        const json = JSON.stringify(geometry);
        await db.$executeRaw`UPDATE "Area" SET geom = ST_Multi(ST_SetSRID(ST_GeomFromGeoJSON(${json}), 4326)), geom_simplified = ST_Multi(ST_SetSRID(ST_GeomFromGeoJSON(${json}), 4326)) WHERE id = ${area.id}`;
    }
    if (!(await db.thematicDataset.findFirst({ where: { versionId: version.id } }))) {
        await db.thematicDataset.create({
            data: {
                name: "Usaha Mikro dan Kecil (contoh)",
                source: "Data contoh",
                versionId: version.id,
                level: "KABUPATEN",
                columns: [{ key: "usaha", label: "Jumlah usaha", type: "number", unit: "usaha" }],
                createdById: admin.id,
                rows: {
                    create: Object.entries(USAHA).map(([code, usaha]) => ({ areaCode: code, data: { usaha } })),
                },
            },
        });
    }
    await db.$disconnect();
});

test.afterAll(async () => {
    const db = new PrismaClient({ datasources: { db: { url: integrationDatabaseUrl() } } });
    const version = await db.wilkerstatVersion.findUnique({ where: { code: THEMATIC_VERSION } });
    if (version) {
        await db.thematicDataset.deleteMany({ where: { versionId: version.id } });
        await db.area.deleteMany({ where: { versionId: version.id } });
        await db.wilkerstatVersion.delete({ where: { id: version.id } });
    }
    await db.$disconnect();
});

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
        { name: "enumerator", account: PETUGAS, path: "/lapangan", viewport: { width: 390, height: 780 } },
        { name: "supervisor", account: "supervisor@test.local", path: "/peta-tematik", viewport: { width: 1280, height: 800 } },
        { name: "responden", account: null, path: "/isi/survei-kepuasan-2027/kuesioner-kepuasan", viewport: { width: 390, height: 780 } },
    ];
    for (const item of pages) {
        const stored = item.account && item.account !== PETUGAS ? storageStatePath(item.account) : { cookies: [], origins: [] };
        const context = await browser.newContext({ viewport: item.viewport, storageState: stored, deviceScaleFactor: 2 });
        const page = await context.newPage();
        if (item.account === PETUGAS) {
            await logIn(page, PETUGAS, TEST_PASSWORD);
            await expect(page.getByRole("heading", { level: 1, name: "Lapangan" })).toBeVisible({ timeout: 15_000 });
        }
        await page.goto(item.path);
        await page.waitForTimeout(3_000);
        if (item.name === "supervisor") {
            await page.getByLabel("Dataset tematik").click();
            await page.getByRole("option", { name: /Usaha Mikro/ }).click();
            await page.waitForTimeout(500);
            const indicator = page.getByLabel("Indikator");
            if ((await indicator.textContent())?.includes("Pilih")) {
                await indicator.click();
                await page.getByRole("option", { name: /Jumlah usaha/ }).click();
            }
            await page.waitForTimeout(3_500);
        }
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
        await page.getByRole("button", { name: /^Responden/ }).click();
        await page.mouse.move(195, 30);
        await page.locator("figure").scrollIntoViewIfNeeded();
        await page.waitForTimeout(900);
        await shot(page, "p-04-peran-gambar");
    });
});
