import { ConflictException, INestApplication, NotFoundException, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import request from "supertest";
import { ApiKeyGuard } from "../auth/api-key.guard";
import { JwtGuard } from "../auth/jwt.guard";
import { WilkerstatController } from "./wilkerstat.controller";
import { WilkerstatPolygonService } from "./wilkerstat-polygon.service";
import { WilkerstatReadinessService } from "./wilkerstat-readiness.service";
import { WilkerstatRegistryService } from "./wilkerstat-registry.service";
import { WilkerstatReleaseService } from "./wilkerstat-release.service";
import { WilkerstatVersionService } from "./wilkerstat-version.service";

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

describe("WilkerstatController (HTTP)", () => {
    let app: INestApplication;

    const listVersions = vi.fn(() => Promise.resolve([]));
    const createVersion = vi.fn((code: string) => Promise.resolve({ code, status: "DRAFT" }));
    const cancelVersion = vi.fn((code: string) => Promise.resolve({ code, status: "CANCELLED" }));
    const report = vi.fn((code: string) => {
        if (code === "9999.1") throw new NotFoundException("Versi tidak ditemukan");
        return Promise.resolve({ version: { code }, slots: [], checks: [], releasable: false });
    });
    const importMaster = vi.fn(() => Promise.resolve({ batchId: "batch-1", rowCount: 484 }));
    const listRows = vi.fn(() => Promise.resolve({ total: 0, rows: [] }));
    const listBatches = vi.fn(() => Promise.resolve([]));
    const downloadFile = vi.fn(() =>
        Promise.resolve({ bytes: Buffer.from("PK"), mimeType: XLSX_MIME, fileName: "mfd_2025_2_65.xlsx" })
    );
    const importPackage = vi.fn(() => Promise.resolve({ batchId: "polygon-1" }));
    const packageStatus = vi.fn(() => Promise.resolve({ id: "polygon-1" }));
    const preview = vi.fn(() => Promise.resolve({ type: "FeatureCollection", features: [] }));
    const release = vi.fn((code: string) => {
        if (code === "2000.1") throw new ConflictException("Rilis lain sedang berjalan");
        return Promise.resolve({ versionCode: code, status: "ACTIVE" });
    });
    const rollback = vi.fn((code: string) => Promise.resolve({ code, status: "ACTIVE" }));

    beforeAll(async () => {
        const testingModule = await Test.createTestingModule({
            controllers: [WilkerstatController],
            providers: [
                {
                    provide: WilkerstatVersionService,
                    useValue: { listVersions, createVersion, cancelVersion },
                },
                {
                    provide: WilkerstatRegistryService,
                    useValue: { importMaster, listRows, listBatches, downloadFile },
                },
                { provide: WilkerstatReadinessService, useValue: { report } },
                { provide: WilkerstatPolygonService, useValue: { importPackage, packageStatus, preview } },
                { provide: WilkerstatReleaseService, useValue: { release, rollback } },
            ],
        })
            .overrideGuard(JwtGuard)
            .useValue({ canActivate: () => true })
            .overrideGuard(ApiKeyGuard)
            .useValue({ canActivate: () => true })
            .compile();

        app = testingModule.createNestApplication();
        app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
        await app.init();
    });

    beforeEach(() => {
        for (const spy of [
            listVersions,
            createVersion,
            cancelVersion,
            report,
            importMaster,
            listRows,
            listBatches,
            downloadFile,
            importPackage,
            packageStatus,
            preview,
            release,
            rollback,
        ]) {
            spy.mockClear();
        }
    });

    afterAll(async () => {
        await app?.close();
    });

    test("GET /versions tetap ada untuk konsumen lama", async () => {
        await request(app.getHttpServer()).get("/versions").expect(200);
        expect(listVersions).toHaveBeenCalledTimes(1);
    });

    test("POST /wilkerstat/versions memvalidasi format kode", async () => {
        await request(app.getHttpServer())
            .post("/wilkerstat/versions")
            .send({ code: "2025.2" })
            .expect(201);
        await request(app.getHttpServer())
            .post("/wilkerstat/versions")
            .send({ code: "2025.3" })
            .expect(400);
        expect(createVersion).toHaveBeenCalledTimes(1);
    });

    test("POST /wilkerstat/versions menerima bentuk YYYY_S dari file sumber", async () => {
        await request(app.getHttpServer())
            .post("/wilkerstat/versions")
            .send({ code: "2025_2" })
            .expect(201);
    });

    test("import master menerima satu file dan meneruskan dataset dari URL", async () => {
        await request(app.getHttpServer())
            .post("/wilkerstat/versions/2025.2/masters/mbs-bs2020")
            .attach("file", Buffer.from("PK"), "mbs.xlsx")
            .expect(201);

        expect(importMaster.mock.calls[0]?.slice(0, 2)).toEqual(["2025.2", "mbs-bs2020"]);
    });

    test("file master di atas 20MB ditolak 413 sebelum service dipanggil", async () => {
        await request(app.getHttpServer())
            .post("/wilkerstat/versions/2025.2/masters/mfd")
            .attach("file", Buffer.alloc(20 * 1024 * 1024 + 1), "mfd.xlsx")
            .expect(413);

        expect(importMaster).not.toHaveBeenCalled();
    });

    test("import polygon menerima paket multi-layer", async () => {
        await request(app.getHttpServer())
            .post("/wilkerstat/versions/2025.2/polygon/6501")
            .attach("subSls", Buffer.from("{}"), "subsls.geojson")
            .attach("bs2020", Buffer.from("{}"), "bs2020.geojson")
            .expect(201);

        const [, kabCode, files] = importPackage.mock.calls[0] as unknown as [
            string,
            string,
            Record<string, unknown>,
        ];
        expect(kabCode).toBe("6501");
        expect(Object.keys(files).sort()).toEqual(["bs2010", "bs2020", "subSls"]);
        expect(files.bs2010).toBeUndefined();
    });

    test("preview memakai layer dari query dan default SUB_SLS", async () => {
        await request(app.getHttpServer())
            .get("/wilkerstat/versions/2025.2/polygon/6501/preview?layer=BS_2020")
            .expect(200);
        await request(app.getHttpServer())
            .get("/wilkerstat/versions/2025.2/polygon/6501/preview")
            .expect(200);

        expect(preview.mock.calls.map((call) => (call as unknown as string[])[2])).toEqual([
            "BS_2020",
            "SUB_SLS",
        ]);
    });

    test("detail versi meneruskan 404 dari service", async () => {
        await request(app.getHttpServer()).get("/wilkerstat/versions/9999.1").expect(404);
    });

    test("rilis yang bentrok menjadi 409", async () => {
        await request(app.getHttpServer()).post("/wilkerstat/versions/2000.1/release").expect(409);
        await request(app.getHttpServer()).post("/wilkerstat/versions/2025.2/release").expect(201);
        await request(app.getHttpServer()).post("/wilkerstat/versions/2024.1/rollback").expect(201);
    });

    test("download memakai nama file yang dibangun sistem, bukan nama unggahan", async () => {
        const response = await request(app.getHttpServer())
            .get("/wilkerstat/batches/batch-1/files/file-1")
            .expect(200);

        expect(response.headers["content-disposition"]).toBe(
            'attachment; filename="mfd_2025_2_65.xlsx"'
        );
        expect(response.headers["content-type"]).toContain("spreadsheetml");
    });

    test("endpoint import per-kabupaten yang lama sudah tidak tersedia", async () => {
        await request(app.getHttpServer()).post("/wilkerstat/import-kabupaten").expect(404);
        await request(app.getHttpServer()).post("/wilkerstat/import/abc/activate").expect(404);
        await request(app.getHttpServer()).get("/wilkerstat/versions/2025.2/status").expect(404);
    });
});
