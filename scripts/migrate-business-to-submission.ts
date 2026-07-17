/**
 * Migrasi Business (SIGURA V1) → Submission di bawah Project seed
 * "Pendataan Usaha Digital" (Form "Pendataan Usaha", FormVersion 1 retroaktif).
 *
 * TIDAK menghapus model/baris Business — penghapusan baru dilakukan di fase
 * lanjutan setelah verifikasi manusia. Tidak menyentuh route/halaman Business
 * yang ada.
 *
 * Idempotent: setiap Submission migrasi menyimpan
 * `data._migratedFromBusinessId = business.id`; re-run hanya memproses
 * Business yang belum punya Submission dengan penanda itu.
 *
 * Prasyarat: `prisma db push` + `bun run setup:postgis` sudah dijalankan,
 * dan sudah ada minimal satu User (Business selalu punya FK ke User).
 *
 * Usage: bun run migrate:business
 */
import { PrismaClient, Prisma } from "@prisma/client";

const prisma = new PrismaClient();

const PROJECT_SLUG = "pendataan-usaha-digital";
const FORM_SLUG = "pendataan-usaha";
const WILKERSTAT_VERSION_CODE = "2024.1";

const BUSINESS_SCHEMA = {
    type: "object",
    title: "Pendataan Usaha",
    properties: {
        name: { type: "string", title: "Nama Usaha" },
        commercialName: { type: "string", title: "Nama Komersial" },
        ownerName: { type: "string", title: "Nama Pemilik" },
        address: { type: "string", title: "Alamat" },
        phone: { type: "string", title: "Nomor Telepon" },
        whatsapp: { type: "string", title: "Nomor WhatsApp" },
        email: { type: "string", title: "Email" },
        website: { type: "string", title: "Website" },
        category: {
            type: "string",
            title: "Kategori KBLI",
            enum: ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P", "Q", "R", "S", "T", "U"],
        },
        kbli: { type: "string", title: "Kode KBLI" },
        businessActivity: { type: "string", title: "Kegiatan Usaha" },
        yearEstablished: { type: "integer", title: "Tahun Berdiri" },
        products: { type: "string", title: "Produk Utama" },
        nib: { type: "string", title: "Nomor Induk Berusaha" },
        status: { type: "string", title: "Status Usaha", enum: ["ACTIVE", "INACTIVE", "CLOSED"] },
    },
    required: ["name", "commercialName", "ownerName", "address", "businessActivity", "products", "status"],
};

async function main() {
    // === 1. Seed Project + Form + FormVersion (idempotent upsert) ===
    const seedUser =
        (await prisma.user.findFirst({ where: { role: "ADMIN" }, orderBy: { createdAt: "asc" } })) ??
        (await prisma.user.findFirst({ orderBy: { createdAt: "asc" } }));

    if (!seedUser) {
        console.log("✅ Tidak ada User di database — tidak ada yang dimigrasi, skip sepenuhnya (no-op).");
        return;
    }

    const project = await prisma.project.upsert({
        where: { slug: PROJECT_SLUG },
        update: {},
        create: {
            name: "Pendataan Usaha Digital",
            slug: PROJECT_SLUG,
            description: "Migrasi retroaktif dari data Business (SIGURA V1).",
            status: "ACTIVE",
            createdById: seedUser.id,
        },
    });

    const form = await prisma.form.upsert({
        where: { projectId_slug: { projectId: project.id, slug: FORM_SLUG } },
        update: {},
        create: {
            projectId: project.id,
            name: "Pendataan Usaha",
            slug: FORM_SLUG,
            description: "Formulir retroaktif hasil migrasi Business (SIGURA V1).",
            geoConfig: {
                location: "required",
                photos: { min: 0, max: 1 },
                geotagPhoto: false,
            },
            modes: {
                enumerator: true,
                selfSubmission: false,
            },
        },
    });

    const formVersion = await prisma.formVersion.upsert({
        where: { formId_version: { formId: form.id, version: 1 } },
        update: {},
        create: {
            formId: form.id,
            version: 1,
            schema: BUSINESS_SCHEMA,
            publishedAt: new Date(),
            publishedById: seedUser.id,
        },
    });

    console.log(`→ Project "${project.slug}" / Form "${form.slug}" / FormVersion v${formVersion.version} siap`);

    // === 2. Business → Submission ===
    const businesses = await prisma.business.findMany();
    console.log(`→ Business: ${businesses.length} baris`);

    const alreadyMigrated = await prisma.$queryRaw<{ businessId: string }[]>`
        SELECT data->>'_migratedFromBusinessId' AS "businessId"
        FROM "Submission"
        WHERE "formVersionId" = ${formVersion.id}
          AND data->>'_migratedFromBusinessId' IS NOT NULL`;
    const migratedIds = new Set(alreadyMigrated.map((r) => r.businessId));

    const pending = businesses.filter((b) => !migratedIds.has(b.id));
    console.log(`→ Sudah dimigrasi sebelumnya: ${migratedIds.size}, baru: ${pending.length}`);

    const geomPairs: { id: string; lat: number; lng: number }[] = [];

    for (const b of pending) {
        const data = {
            name: b.name,
            commercialName: b.commercialName,
            ownerName: b.ownerName,
            address: b.address,
            phone: b.phone,
            whatsapp: b.whatsapp,
            email: b.email,
            website: b.website,
            category: b.category,
            kbli: b.kbli,
            businessActivity: b.businessActivity,
            yearEstablished: b.yearEstablished,
            products: b.products,
            nib: b.nib,
            status: b.status,
            _migratedFromBusinessId: b.id,
        } satisfies Prisma.InputJsonValue;

        const submission = await prisma.submission.create({
            data: {
                formVersionId: formVersion.id,
                projectId: project.id,
                data,
                latitude: b.latitude,
                longitude: b.longitude,
                accuracy: b.accuracy,
                areaCode: b.slsCode,
                wilkerstatVersionCode: WILKERSTAT_VERSION_CODE,
                status: "APPROVED",
                mode: "ENUMERATOR",
                submittedById: b.userId,
                createdAt: b.createdAt,
            },
        });

        if (b.photoUrl) {
            await prisma.attachment.create({
                data: {
                    submissionId: submission.id,
                    url: b.photoUrl,
                    orderIndex: 0,
                    createdAt: b.createdAt,
                },
            });
        }

        geomPairs.push({ id: submission.id, lat: b.latitude, lng: b.longitude });
    }
    console.log(`→ ${pending.length} Submission (+ Attachment bila ada photoUrl) dibuat`);

    // === 3. Backfill geom ===
    const GEOM_BATCH = 200;
    for (let i = 0; i < geomPairs.length; i += GEOM_BATCH) {
        const chunk = geomPairs.slice(i, i + GEOM_BATCH);
        const values = Prisma.join(
            chunk.map((p) => Prisma.sql`(${p.id}::text, ${p.lng}::float8, ${p.lat}::float8)`)
        );
        await prisma.$executeRaw`
            UPDATE "Submission" s
            SET geom = ST_SetSRID(ST_MakePoint(v.lng, v.lat), 4326)
            FROM (VALUES ${values}) AS v(id, lng, lat)
            WHERE s.id = v.id`;
    }
    if (geomPairs.length > 0) console.log(`→ geom backfilled untuk ${geomPairs.length} Submission baru`);

    // === 4. Ringkasan verifikasi ===
    const totalMigratedSubmissions = await prisma.submission.count({ where: { formVersionId: formVersion.id } });
    console.log("\n=== Ringkasan Migrasi ===");
    console.log(`Business total       : ${businesses.length}`);
    console.log(`Submission (form v1) : ${totalMigratedSubmissions}`);
    console.log(`Dimigrasi run ini    : ${pending.length}`);

    const sample = await prisma.$queryRaw<
        { id: string; name: string; latitude: number; longitude: number }[]
    >`SELECT id, name, latitude, longitude FROM "Business" ORDER BY random() LIMIT 3`;

    if (sample.length > 0) {
        console.log("\nSpot-check 3 baris acak:");
        for (const b of sample) {
            const [sub] = await prisma.$queryRaw<
                { id: string; name: string; latitude: number; longitude: number }[]
            >`
                SELECT id, data->>'name' AS name, latitude, longitude
                FROM "Submission"
                WHERE data->>'_migratedFromBusinessId' = ${b.id}`;
            const match =
                !!sub && sub.name === b.name && sub.latitude === b.latitude && sub.longitude === b.longitude;
            console.log(
                `  ${match ? "✅" : "❌"} Business ${b.id} "${b.name}" (${b.latitude}, ${b.longitude}) → Submission ${
                    sub?.id ?? "MISSING"
                } "${sub?.name ?? "-"}" (${sub?.latitude ?? "-"}, ${sub?.longitude ?? "-"})`
            );
        }
    }

    console.log("\n✅ migrate-business-to-submission selesai.");
}

main()
    .catch((e) => {
        console.error("❌ migrate-business-to-submission gagal:", e);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
