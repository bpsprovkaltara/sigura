import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import * as XLSX from "xlsx";
import { integrationDatabaseUrl } from "../../test/integration-database";
import { PrismaService } from "../prisma/prisma.service";
import { REQUIRED_KABUPATEN_CODES } from "./levels";
import { WilkerstatMasterParser } from "./wilkerstat-master.parser";
import { WilkerstatPolygonParser } from "./wilkerstat-polygon.parser";
import { WilkerstatPolygonService } from "./wilkerstat-polygon.service";
import { WilkerstatReadinessService } from "./wilkerstat-readiness.service";
import {
    isSlotConflict,
    UploadedFile,
    WilkerstatRegistryService,
} from "./wilkerstat-registry.service";
import { WilkerstatReleaseService } from "./wilkerstat-release.service";
import { WilkerstatStagingRepository } from "./wilkerstat-staging.repository";
import { WilkerstatVersionService } from "./wilkerstat-version.service";

const VERSION = "2094.2";
const NEXT_VERSION = "2095.1";
const KAB = "6501";
const ACTOR = "integration-user";

/** Satu desa per kabupaten; kabupaten uji punya dua sub-SLS di bawah satu SLS. */
const DESA = REQUIRED_KABUPATEN_CODES.map((kab) => `${kab}010001`);

// Dua sub-SLS berbagi SATU kode SLS — supaya jml_sls MFD (1 per desa) cocok
// dengan jumlah kode SLS unik yang diturunkan dari msubsls.
function subSlsCodesFor(iddesa: string): string[] {
    return iddesa.startsWith(KAB) ? [`${iddesa}000101`, `${iddesa}000102`] : [`${iddesa}000100`];
}

function bsCodesFor(iddesa: string): string[] {
    return iddesa.startsWith(KAB) ? [`${iddesa}001B`, `${iddesa}002B`] : [`${iddesa}001B`];
}

const SUB_SLS = subSlsCodesFor(`${KAB}010001`);
const BS = bsCodesFor(`${KAB}010001`);
const TOTAL_SUB_SLS = DESA.flatMap(subSlsCodesFor).length;

function xlsx(rows: Record<string, unknown>[]): UploadedFile {
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows), "Sheet 1");
    return {
        buffer: Buffer.from(XLSX.write(book, { bookType: "xlsx", type: "buffer" })),
        originalname: "master.xlsx",
        mimetype: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    };
}

/** "2094.2" → "2094_2", bentuk yang dipakai kolom semester pada file BPS. */
const sourceSemester = (version: string) => version.replace(".", "_");

function mfdFile(bsPerKab = 2, version = VERSION): UploadedFile {
    return xlsx(
        DESA.map((iddesa) => ({
            semester: sourceSemester(version),
            iddesa,
            kdprov: "65",
            nmprov: "KALIMANTAN UTARA",
            kdkab: iddesa.slice(2, 4),
            nmkab: "TEST",
            kdkec: iddesa.slice(4, 7),
            nmkec: "KEC TEST",
            kddesa: iddesa.slice(7, 10),
            nmdesa: "DESA TEST",
            latitude: 3.1,
            longitude: 117.1,
            jml_subsls: iddesa.startsWith(KAB) ? 2 : 1,
            jml_sls: 1,
            jml_nonsls: 0,
            jml_bs: iddesa.startsWith(KAB) ? bsPerKab : 1,
        }))
    );
}

function msubslsFile(version = VERSION): UploadedFile {
    return xlsx(
        DESA.flatMap((iddesa) =>
            subSlsCodesFor(iddesa).map((idsubsls) => ({
                semester: sourceSemester(version),
                idsubsls,
                nmsls: "RT 001",
                jenis: "SLS",
                kdprov: "65",
                nmprov: "KALIMANTAN UTARA",
                kdkab: idsubsls.slice(2, 4),
                nmkab: "TEST",
                kdkec: idsubsls.slice(4, 7),
                nmkec: "KEC TEST",
                kddesa: idsubsls.slice(7, 10),
                nmdesa: "DESA TEST",
                kdsls: idsubsls.slice(10, 14),
                kdsubsls: idsubsls.slice(14, 16),
            }))
        )
    );
}

function mbs2020File(version = VERSION): UploadedFile {
    return xlsx(
        DESA.flatMap((iddesa) =>
            bsCodesFor(iddesa).map((idbs) => ({
                semester: sourceSemester(version),
                idbs,
                tipe: "BS2020",
                kdprov: "65",
                kdkab: idbs.slice(2, 4),
                kdkec: idbs.slice(4, 7),
                kddesa: idbs.slice(7, 10),
                kdbs: idbs.slice(10),
            }))
        )
    );
}

function square(offset: number, bowtie = false, band = 0) {
    // Lebar 0.01: jarak 0.02 memisahkan, 0.005 membuat tumpang tindih sebagian
    // (ST_Overlaps butuh irisan parsial, bukan geometri identik). `band`
    // memberi tiap kabupaten pita koordinatnya sendiri.
    const x = 117 + band + offset;
    const y = 3;
    const ring = bowtie
        ? [
              [x, y],
              [x + 0.01, y + 0.01],
              [x + 0.01, y],
              [x, y + 0.01],
              [x, y],
          ]
        : [
              [x, y],
              [x + 0.01, y],
              [x + 0.01, y + 0.01],
              [x, y + 0.01],
              [x, y],
          ];
    return { type: "Polygon", coordinates: [ring] };
}

interface GeojsonOptions {
    bowtie?: boolean;
    overlap?: boolean;
    version?: string;
    band?: number;
}

function geojson(property: string, codes: string[], options: GeojsonOptions = {}): UploadedFile {
    return {
        buffer: Buffer.from(
            JSON.stringify({
                type: "FeatureCollection",
                features: codes.map((code, index) => ({
                    type: "Feature",
                    properties: {
                        [property]: code,
                        periode: sourceSemester(options.version ?? VERSION),
                    },
                    geometry: square(
                        index * (options.overlap ? 0.005 : 0.02),
                        options.bowtie && index === 0,
                        options.band ?? 0
                    ),
                })),
            })
        ),
        originalname: `${property}.geojson`,
        mimetype: "application/geo+json",
    };
}

function polygonPackage(kabCode = KAB, options: GeojsonOptions = {}) {
    const iddesa = `${kabCode}010001`;
    const band = REQUIRED_KABUPATEN_CODES.indexOf(kabCode as (typeof REQUIRED_KABUPATEN_CODES)[number]) * 0.5;
    return {
        subSls: geojson("idsubsls", subSlsCodesFor(iddesa), { ...options, band }),
        bs2020: geojson("idbs", bsCodesFor(iddesa), { ...options, band, bowtie: false }),
    };
}

describe("Registry Wilkerstat (PostGIS)", () => {
    let prisma: PrismaService;
    let versions: WilkerstatVersionService;
    let registry: WilkerstatRegistryService;
    let polygons: WilkerstatPolygonService;
    let readiness: WilkerstatReadinessService;
    let releases: WilkerstatReleaseService;

    beforeAll(async () => {
        prisma = new PrismaService({ datasources: { db: { url: integrationDatabaseUrl() } } });
        await prisma.$connect();
        versions = new WilkerstatVersionService(prisma);
        registry = new WilkerstatRegistryService(prisma, new WilkerstatMasterParser());
        polygons = new WilkerstatPolygonService(prisma, new WilkerstatPolygonParser());
        readiness = new WilkerstatReadinessService(prisma);
        releases = new WilkerstatReleaseService(
            prisma,
            new WilkerstatStagingRepository(),
            readiness
        );
    });

    afterAll(async () => {
        await clean();
        await prisma.$disconnect();
    });

    beforeEach(async () => {
        await clean();
        await versions.createVersion(VERSION);
    });

    async function clean() {
        const stale = await prisma.wilkerstatVersion.findMany({
            where: { code: { in: [VERSION, NEXT_VERSION] } },
            select: { id: true },
        });
        const ids = stale.map((version) => version.id);
        if (ids.length === 0) return;
        // Area punya FK restrict ke versi, jadi harus dibersihkan lebih dulu.
        await prisma.areaCorrespondence.deleteMany({
            where: { OR: [{ fromVersionId: { in: ids } }, { toVersionId: { in: ids } }] },
        });
        await prisma.wilkerstatAreaStage.deleteMany({ where: { versionId: { in: ids } } });
        await prisma.area.deleteMany({ where: { versionId: { in: ids } } });
        await prisma.wilkerstatVersion.deleteMany({ where: { id: { in: ids } } });
    }

    async function currentBatches() {
        const version = await prisma.wilkerstatVersion.findUniqueOrThrow({ where: { code: VERSION } });
        return prisma.wilkerstatImportBatch.findMany({
            where: { versionId: version.id, supersededAt: null },
            orderBy: { dataset: "asc" },
        });
    }

    async function importAllMasters() {
        await registry.importMaster(VERSION, "mfd", mfdFile(), ACTOR);
        await registry.importMaster(VERSION, "msubsls", msubslsFile(), ACTOR);
        await registry.importMaster(VERSION, "mbs-bs2020", mbs2020File(), ACTOR);
    }

    test("import master menyimpan baris, file, dan hash kode", async () => {
        const result = await registry.importMaster(VERSION, "msubsls", msubslsFile(), ACTOR);
        expect(result.rowCount).toBe(SUB_SLS.length + DESA.length - 1);

        const rows = await prisma.wilkerstatMasterRow.count({ where: { batchId: result.batchId } });
        expect(rows).toBe(result.rowCount);

        const file = await prisma.wilkerstatSourceFile.findFirstOrThrow({
            where: { batchId: result.batchId },
        });
        expect(file.sha256).toHaveLength(64);
        expect(file.bytes).not.toBeNull();
    });

    test("listing baris memfilter hierarki dan mempaginasi", async () => {
        await registry.importMaster(VERSION, "msubsls", msubslsFile(), ACTOR);

        const all = await registry.listRows(VERSION, "msubsls", { page: 1, pageSize: 2 });
        expect(all.total).toBe(TOTAL_SUB_SLS);
        expect(all.rows).toHaveLength(2);

        const perKab = await registry.listRows(VERSION, "msubsls", { page: 1, kdkab: KAB });
        expect(perKab.total).toBe(SUB_SLS.length);
        expect(perKab.rows.every((row) => row.code.startsWith(KAB))).toBe(true);

        const searched = await registry.listRows(VERSION, "msubsls", { page: 1, q: SUB_SLS[0] });
        expect(searched.rows.map((row) => row.code)).toEqual([SUB_SLS[0]]);
    });

    test("unduhan file batch aktif tersedia, batch disupersede mengembalikan 410", async () => {
        const first = await registry.importMaster(VERSION, "mfd", mfdFile(), ACTOR);
        const oldFileId = (
            await prisma.wilkerstatSourceFile.findFirstOrThrow({ where: { batchId: first.batchId } })
        ).id;

        const download = await registry.downloadFile(first.batchId, oldFileId);
        // Nama unduhan dibangun sistem, bukan nama unggahan pengguna.
        expect(download.fileName).toBe("mfd_2094_2_65.xlsx");
        expect(download.bytes.length).toBeGreaterThan(0);

        await registry.importMaster(VERSION, "mfd", mfdFile(3), ACTOR);
        await expect(registry.downloadFile(first.batchId, oldFileId)).rejects.toThrow("dikosongkan");

        const batches = await registry.listBatches(VERSION, "mfd");
        expect(batches).toHaveLength(2);
        expect(batches.filter((batch) => batch.current)).toHaveLength(1);
        expect(batches.find((batch) => !batch.current)?.files[0]?.available).toBe(false);
    });

    test("reimport menukar slot secara atomik dan mengosongkan binary batch lama", async () => {
        const first = await registry.importMaster(VERSION, "mfd", mfdFile(), ACTOR);
        const second = await registry.importMaster(VERSION, "mfd", mfdFile(3), ACTOR);
        expect(second.batchId).not.toBe(first.batchId);

        const [old, current] = await Promise.all([
            prisma.wilkerstatImportBatch.findUniqueOrThrow({ where: { id: first.batchId } }),
            prisma.wilkerstatImportBatch.findUniqueOrThrow({ where: { id: second.batchId } }),
        ]);
        expect(old.supersededAt).not.toBeNull();
        expect(current.supersededAt).toBeNull();

        const oldFile = await prisma.wilkerstatSourceFile.findFirstOrThrow({
            where: { batchId: first.batchId },
        });
        // Metadata bertahan untuk audit, binary-nya dilepas.
        expect(oldFile.bytes).toBeNull();
        expect(oldFile.sha256).toHaveLength(64);

        expect(await currentBatches()).toHaveLength(1);
    });

    test("partial unique index menolak dua batch aktif untuk satu slot", async () => {
        const version = await prisma.wilkerstatVersion.findUniqueOrThrow({ where: { code: VERSION } });
        await registry.importMaster(VERSION, "mfd", mfdFile(), ACTOR);

        const duplicate = await prisma.wilkerstatImportBatch
            .create({
                data: {
                    versionId: version.id,
                    dataset: "MFD",
                    scopeCode: "65",
                    rowCount: 1,
                    codeSetHash: "duplikat",
                    stats: {},
                    importedById: ACTOR,
                },
            })
            .then(() => null)
            .catch((error: { code?: string; meta?: { target?: unknown } }) => error);

        expect(duplicate?.code).toBe("P2002");
        expect(isSlotConflict(duplicate)).toBe(true);
    });

    test("import master gagal tidak menyisakan batch maupun baris", async () => {
        const broken = xlsx([{ semester: "2094_2", iddesa: "6501010001" }]);
        await expect(registry.importMaster(VERSION, "mfd", broken, ACTOR)).rejects.toThrow();
        expect(await currentBatches()).toHaveLength(0);
        expect(await prisma.wilkerstatMasterRow.count()).toBe(0);
    });

    test("polygon terkunci sampai msubsls dan mbs2020 ada", async () => {
        await registry.importMaster(VERSION, "mfd", mfdFile(), ACTOR);
        await expect(
            polygons.importPackage(VERSION, KAB, polygonPackage(), ACTOR)
        ).rejects.toThrow("MSUBSLS");
    });

    test("paket polygon valid tersimpan dengan hash per layer", async () => {
        await importAllMasters();
        const result = await polygons.importPackage(VERSION, KAB, polygonPackage(), ACTOR);

        expect(result.stats.featureCount).toBe(SUB_SLS.length + BS.length);
        expect(result.stats.layers.SUB_SLS.count).toBe(SUB_SLS.length);

        const stored = await prisma.wilkerstatPolygonFeature.count({
            where: { batchId: result.batchId },
        });
        expect(stored).toBe(SUB_SLS.length + BS.length);

        const [{ valid }] = await prisma.$queryRaw<Array<{ valid: boolean }>>`
            SELECT bool_and(
                geom IS NOT NULL
                AND ST_IsValid(geom)
                AND ST_SRID(geom) = 4326
                AND GeometryType(geom) = 'MULTIPOLYGON'
            ) AS valid
            FROM "WilkerstatPolygonFeature"
            WHERE "batchId" = ${result.batchId}`;
        expect(valid).toBe(true);
    });

    test("geometri invalid menolak seluruh paket tanpa perbaikan otomatis", async () => {
        await importAllMasters();
        await expect(
            polygons.importPackage(VERSION, KAB, polygonPackage(KAB, { bowtie: true }), ACTOR)
        ).rejects.toThrow("ditolak seluruhnya");

        expect(await prisma.wilkerstatPolygonFeature.count()).toBe(0);
        const batches = await currentBatches();
        expect(batches.some((batch) => batch.dataset === "POLYGON")).toBe(false);
    });

    test("tumpang tindih jadi warning, bukan penolakan", async () => {
        await importAllMasters();
        const result = await polygons.importPackage(VERSION, KAB, polygonPackage(KAB, { overlap: true }), ACTOR);
        expect(result.stats.warnings.map((entry) => entry.kind)).toContain("overlapSUB_SLS");
    });

    test("readiness lulus untuk master konsisten dan gagal setelah reimport yang menggeser angka", async () => {
        await importAllMasters();
        const pass = await readiness.report(VERSION);
        expect(pass.checks.filter((check) => check.status === "FAIL")).toEqual([]);
        expect(pass.blockers.every((blocker) => blocker.startsWith("Polygon"))).toBe(true);

        await registry.importMaster(VERSION, "mfd", mfdFile(99), ACTOR);
        const fail = await readiness.report(VERSION);
        expect(fail.checks.find((check) => check.id === "mfd-bs")?.status).toBe("FAIL");
        expect(fail.releasable).toBe(false);
    });

    test("preview mengembalikan FeatureCollection dari batch aktif", async () => {
        await importAllMasters();
        await polygons.importPackage(VERSION, KAB, polygonPackage(), ACTOR);
        const preview = (await polygons.preview(VERSION, KAB, "SUB_SLS")) as {
            type: string;
            features: unknown[];
        };
        expect(preview.type).toBe("FeatureCollection");
        expect(preview.features).toHaveLength(SUB_SLS.length);
    });

    async function importReleasable(version = VERSION) {
        await registry.importMaster(version, "mfd", mfdFile(2, version), ACTOR);
        await registry.importMaster(version, "msubsls", msubslsFile(version), ACTOR);
        await registry.importMaster(version, "mbs-bs2020", mbs2020File(version), ACTOR);
        for (const kabCode of REQUIRED_KABUPATEN_CODES) {
            await polygons.importPackage(version, kabCode, polygonPackage(kabCode, { version }), ACTOR);
        }
    }

    test("rilis membangun hierarki lengkap dari registry", async () => {
        await importReleasable();
        const result = await releases.release(VERSION);

        expect(result.status).toBe("ACTIVE");
        expect(result.areaCounts).toEqual({
            PROVINSI: 1,
            KABUPATEN: 5,
            KECAMATAN: 5,
            DESA: 5,
            SLS: 5,
            SUB_SLS: TOTAL_SUB_SLS,
        });
        expect(result.archivedVersionCode).toBeNull();

        const version = await prisma.wilkerstatVersion.findUniqueOrThrow({ where: { code: VERSION } });
        expect(version.status).toBe("ACTIVE");
    });

    test("geometri parent adalah dissolve dari anak sub-SLS", async () => {
        await importReleasable();
        await releases.release(VERSION);
        const version = await prisma.wilkerstatVersion.findUniqueOrThrow({ where: { code: VERSION } });

        const [row] = await prisma.$queryRaw<
            Array<{ desa_area: number; child_area: number; province_valid: boolean }>
        >`
            SELECT
              (SELECT ST_Area(geom) FROM "Area"
                WHERE "versionId" = ${version.id} AND level = 'DESA'::"AreaLevel"
                  AND code = ${`${KAB}010001`}) AS desa_area,
              (SELECT ST_Area(ST_Union(geom)) FROM "Area"
                WHERE "versionId" = ${version.id} AND level = 'SUB_SLS'::"AreaLevel"
                  AND code LIKE ${`${KAB}010001%`}) AS child_area,
              (SELECT geom IS NOT NULL AND ST_IsValid(geom) AND geom_simplified IS NOT NULL
                FROM "Area"
                WHERE "versionId" = ${version.id} AND level = 'PROVINSI'::"AreaLevel") AS province_valid`;

        expect(row.province_valid).toBe(true);
        expect(row.desa_area).toBeCloseTo(row.child_area, 10);
    });

    test("rilis ditolak selama masih ada paket polygon yang kurang", async () => {
        await registry.importMaster(VERSION, "mfd", mfdFile(), ACTOR);
        await registry.importMaster(VERSION, "msubsls", msubslsFile(), ACTOR);
        await registry.importMaster(VERSION, "mbs-bs2020", mbs2020File(), ACTOR);
        await polygons.importPackage(VERSION, KAB, polygonPackage(), ACTOR);

        await expect(releases.release(VERSION)).rejects.toThrow("Polygon 6502");
        expect(await prisma.area.count()).toBe(0);
    });

    test("rilis versi berikutnya mengarsipkan yang lama dan mencatat korespondensi", async () => {
        await importReleasable();
        await releases.release(VERSION);

        await versions.createVersion(NEXT_VERSION);
        await importReleasable(NEXT_VERSION);
        // Satu sub-SLS pecah dari kode semester sebelumnya.
        await registry.importMaster(
            NEXT_VERSION,
            "hirarki-sls",
            xlsx(
                DESA.flatMap(subSlsCodesFor).map((code, index) => ({
                    semester: sourceSemester(NEXT_VERSION),
                    idsubsls_94_2: index === 0 ? `${KAB}010001000199` : code,
                    nmsls_94_2: "RT 001",
                    idsubsls_95_1: code,
                    nmsls_95_1: "RT 001",
                    id_perub: index === 0 ? "1" : "-",
                    ket_perub: index === 0 ? "PECAH" : "-",
                }))
            ),
            ACTOR
        );

        const result = await releases.release(NEXT_VERSION);
        expect(result.archivedVersionCode).toBe(VERSION);
        // Hanya baris yang benar-benar berubah yang disimpan.
        expect(result.correspondences).toBe(1);

        const [correspondence] = await prisma.areaCorrespondence.findMany();
        expect(correspondence.type).toBe("SPLIT");
        expect(correspondence.fromCode).toBe(`${KAB}010001000199`);

        const previous = await prisma.wilkerstatVersion.findUniqueOrThrow({ where: { code: VERSION } });
        expect(previous.status).toBe("ARCHIVED");
        // Snapshot versi lama tetap utuh — itulah yang membuat rollback murah.
        expect(await prisma.area.count({ where: { versionId: previous.id } })).toBeGreaterThan(0);
    });

    test("rollback mengaktifkan kembali snapshot versi lama", async () => {
        await importReleasable();
        await releases.release(VERSION);
        await versions.createVersion(NEXT_VERSION);
        await importReleasable(NEXT_VERSION);
        await releases.release(NEXT_VERSION);

        const restored = await releases.rollback(VERSION);
        expect(restored.status).toBe("ACTIVE");

        const next = await prisma.wilkerstatVersion.findUniqueOrThrow({ where: { code: NEXT_VERSION } });
        expect(next.status).toBe("ARCHIVED");
        expect(
            await prisma.wilkerstatVersion.count({ where: { status: "ACTIVE" } })
        ).toBe(1);
    });

    test("rollback menolak versi yang tidak pernah dirilis", async () => {
        await expect(releases.rollback(VERSION)).rejects.toThrow("DRAFT");
    });

    test("membatalkan versi menghapus seluruh batch registry", async () => {
        await importAllMasters();
        await versions.cancelVersion(VERSION);

        const version = await prisma.wilkerstatVersion.findUniqueOrThrow({ where: { code: VERSION } });
        expect(version.status).toBe("CANCELLED");
        expect(
            await prisma.wilkerstatImportBatch.count({ where: { versionId: version.id } })
        ).toBe(0);
        expect(await prisma.wilkerstatMasterRow.count()).toBe(0);
    });
});
