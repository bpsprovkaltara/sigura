import { BadRequestException } from "@nestjs/common";
import { Prisma, WilkerstatDataset, WilkerstatPolygonLayer } from "@prisma/client";
import { createHash } from "node:crypto";
import { BS_CODE_LENGTH, LEVEL_CODE_LENGTH } from "./levels";
import { semesterColumnSuffix, WilkerstatVersionCode } from "./wilkerstat-version-code";

export type MasterDataset = Exclude<WilkerstatDataset, "POLYGON">;

export type MasterRowValues = Record<string, unknown>;

export interface ParsedMasterRow {
    code: string;
    kdkab: string;
    kdkec: string;
    kddesa: string;
    name: string;
    data: Prisma.InputJsonValue;
}

/**
 * sha256 atas kode terurut. Dua batch dengan hash sama menutup wilayah yang
 * sama persis — dasar seluruh cross-check readiness, tanpa perlu menyimpan
 * status turunan apa pun.
 */
export function hashCodeSet(codes: Iterable<string>): string {
    const hash = createHash("sha256");
    for (const code of [...codes].sort()) {
        hash.update(code);
        hash.update("\n");
    }
    return hash.digest("hex");
}

export interface MasterDatasetColumns {
    code: string;
    name: string;
    required: string[];
}

export interface MasterRowContext {
    code: string;
    version: WilkerstatVersionCode;
    /**
     * Catatan audit yang tidak membatalkan import. Dipakai untuk kekurangan
     * yang memang ada di sumber BPS dan tidak bisa diperbaiki dari sini.
     */
    warn(kind: string, code: string): void;
}

export interface MasterDatasetSpec {
    dataset: MasterDataset;
    /** Segmen URL dan slug menu. */
    slug: string;
    label: string;
    codeLength: number;
    /** Wajib ada sebelum versi bisa dirilis. */
    requiredForRelease: boolean;
    /** Kolom bisa bergantung versi — file hirarki memakai suffix semester. */
    columns(version: WilkerstatVersionCode): MasterDatasetColumns;
    validateRow?(row: MasterRowValues, context: MasterRowContext): void;
    /**
     * Agregat yang dibutuhkan cross-check antar-slot, dihitung sekali saat
     * import dan disimpan di `stats`. Berkat ini readiness cukup membaca
     * segelintir baris batch, bukan memindai ribuan baris master tiap kali.
     */
    summarize?(rows: readonly ParsedMasterRow[]): Record<string, unknown>;
}

function sumColumn(rows: readonly ParsedMasterRow[], column: string): number {
    return rows.reduce(
        (total, row) => total + Number((row.data as Record<string, unknown>)[column] ?? 0),
        0
    );
}

const HIERARCHY_COLUMNS = ["semester", "kdprov", "kdkab", "kdkec", "kddesa"];

function assertNonNegativeInteger(row: MasterRowValues, column: string, code: string): void {
    const value = Number(row[column]);
    if (!Number.isInteger(value) || value < 0) {
        throw new BadRequestException(
            `Kolom "${column}" pada baris "${code}" harus bilangan bulat non-negatif`
        );
    }
}

const SPECS: Record<MasterDataset, MasterDatasetSpec> = {
    MFD: {
        dataset: "MFD",
        slug: "mfd",
        label: "Master File Desa",
        codeLength: LEVEL_CODE_LENGTH.DESA,
        requiredForRelease: true,
        columns: () => ({
            code: "iddesa",
            name: "nmdesa",
            required: [
                ...HIERARCHY_COLUMNS,
                "iddesa",
                "nmprov",
                "nmkab",
                "nmkec",
                "nmdesa",
                "latitude",
                "longitude",
                "jml_subsls",
                "jml_sls",
                "jml_nonsls",
                "jml_bs",
            ],
        }),
        validateRow(row, { code, warn }) {
            for (const column of ["jml_subsls", "jml_sls", "jml_nonsls", "jml_bs"]) {
                assertNonNegativeInteger(row, column, code);
            }
            const latitude = Number(row.latitude);
            const longitude = Number(row.longitude);
            // Sebagian desa memang belum punya titik di sumber (2025.2: 27
            // desa berkoordinat 0,0). Itu kekurangan hulu, bukan file rusak —
            // dicatat sebagai warning supaya import tetap jalan.
            if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
                warn("koordinatTidakValid", code);
                return;
            }
            if (latitude === 0 && longitude === 0) {
                warn("desaTanpaKoordinat", code);
                return;
            }
            // Bounding box Kaltara dengan margin — menangkap kolom lat/long
            // tertukar, bukan presisi geodetik.
            if (latitude < 0.5 || latitude > 5 || longitude < 114 || longitude > 120) {
                throw new BadRequestException(
                    `Koordinat desa "${code}" (${latitude}, ${longitude}) di luar wilayah Kalimantan Utara`
                );
            }
        },
        summarize: (rows) => ({
            // Angka yang dideklarasikan MFD — pembanding untuk msubsls dan mbs2020.
            declared: {
                subsls: sumColumn(rows, "jml_subsls"),
                sls: sumColumn(rows, "jml_sls"),
                nonsls: sumColumn(rows, "jml_nonsls"),
                bs: sumColumn(rows, "jml_bs"),
            },
        }),
    },
    MSUBSLS: {
        dataset: "MSUBSLS",
        slug: "msubsls",
        label: "Master Sub SLS",
        codeLength: LEVEL_CODE_LENGTH.SUB_SLS,
        requiredForRelease: true,
        columns: () => ({
            code: "idsubsls",
            name: "nmsls",
            required: [
                ...HIERARCHY_COLUMNS,
                "idsubsls",
                "nmsls",
                "jenis",
                "nmprov",
                "nmkab",
                "nmkec",
                "nmdesa",
                "kdsls",
                "kdsubsls",
            ],
        }),
        validateRow(row, { code }) {
            const jenis = String(row.jenis ?? "").trim().toUpperCase();
            if (jenis !== "SLS" && jenis !== "NONSLS") {
                throw new BadRequestException(
                    `Kolom "jenis" pada baris "${code}" harus SLS atau NONSLS`
                );
            }
        },
        summarize: (rows) => {
            const sls = new Set(rows.map((row) => row.code.slice(0, LEVEL_CODE_LENGTH.SLS)));
            const desa = new Set(rows.map((row) => row.kddesa));
            return {
                distinctSls: sls.size,
                distinctDesa: desa.size,
                // Dibandingkan langsung dengan codeSetHash MFD — kode MFD
                // memang kode desa, jadi kedua hash dihitung atas ruang yang sama.
                desaCodeSetHash: hashCodeSet(desa),
                slsCodeSetHash: hashCodeSet(sls),
            };
        },
    },
    MBS_BS2020: {
        dataset: "MBS_BS2020",
        slug: "mbs-bs2020",
        label: "Master BS 2020",
        codeLength: BS_CODE_LENGTH,
        requiredForRelease: true,
        columns: () => ({
            code: "idbs",
            name: "kdbs",
            required: [...HIERARCHY_COLUMNS, "idbs", "tipe", "kdbs"],
        }),
        validateRow: (row, { code }) => assertBsTipe(row, code, "BS2020"),
    },
    MBS_BS2010: {
        dataset: "MBS_BS2010",
        slug: "mbs-bs2010",
        label: "Master BS 2010",
        codeLength: BS_CODE_LENGTH,
        // MFD tidak mendeklarasikan jumlah BS2010, jadi tidak ada cross-check
        // yang bisa memastikan kelengkapannya. Informasional saja.
        requiredForRelease: false,
        columns: () => ({
            code: "idbs",
            name: "kdbs",
            required: [...HIERARCHY_COLUMNS, "idbs", "tipe", "kdbs"],
        }),
        validateRow: (row, { code }) => assertBsTipe(row, code, "BS2010"),
    },
    HIRARKI_SLS: {
        dataset: "HIRARKI_SLS",
        slug: "hirarki-sls",
        label: "Hirarki Sub SLS",
        codeLength: LEVEL_CODE_LENGTH.SUB_SLS,
        requiredForRelease: false,
        columns: (version) => {
            const suffix = semesterColumnSuffix(version);
            return {
                code: `idsubsls_${suffix}`,
                name: `nmsls_${suffix}`,
                required: ["semester", `idsubsls_${suffix}`, `nmsls_${suffix}`, "id_perub", "ket_perub"],
            };
        },
        summarize: (rows) => {
            const perubahan: Record<string, number> = {};
            for (const row of rows) {
                const ket = String((row.data as Record<string, unknown>).ket_perub ?? "-").trim() || "-";
                perubahan[ket] = (perubahan[ket] ?? 0) + 1;
            }
            return { perubahan };
        },
    },
};

/** Kolom kode versi sebelumnya pada file hirarki, mis. "idsubsls_25_1". */
export function hierarchyPreviousColumn(previous: WilkerstatVersionCode): string {
    return `idsubsls_${semesterColumnSuffix(previous)}`;
}

function assertBsTipe(row: MasterRowValues, code: string, expected: string): void {
    const tipe = String(row.tipe ?? "").trim().toUpperCase();
    if (tipe !== expected) {
        throw new BadRequestException(
            `Baris "${code}" bertipe "${tipe}", seharusnya "${expected}" — kemungkinan file tertukar`
        );
    }
}

export const MASTER_DATASETS = Object.values(SPECS);

export function masterSpec(dataset: MasterDataset): MasterDatasetSpec {
    return SPECS[dataset];
}

/** Terima slug URL ("mbs-bs2020") maupun nama enum ("MBS_BS2020"). */
export function resolveMasterDataset(raw: string): MasterDatasetSpec {
    const value = String(raw ?? "").trim().toLowerCase();
    const spec = MASTER_DATASETS.find(
        (candidate) => candidate.slug === value || candidate.dataset.toLowerCase() === value
    );
    if (!spec) {
        throw new BadRequestException(
            `Dataset master "${raw}" tidak dikenal — pilihan: ${MASTER_DATASETS.map((item) => item.slug).join(", ")}`
        );
    }
    return spec;
}

/**
 * Layer polygon dan master pembandingnya. Set kode tiap layer harus persis
 * sama dengan master pasangannya — itu satu-satunya jaminan geometri dan
 * master berbicara tentang wilayah yang sama.
 */
export interface PolygonLayerSpec {
    layer: WilkerstatPolygonLayer;
    /** Nama field multipart pada paket unggahan. */
    field: string;
    label: string;
    /** Properti GeoJSON yang memuat kode wilayah. */
    codeProperty: string;
    master: MasterDataset;
    codeLength: number;
    required: boolean;
}

export const POLYGON_LAYERS: PolygonLayerSpec[] = [
    {
        layer: "SUB_SLS",
        field: "subSls",
        label: "Polygon Sub SLS",
        codeProperty: "idsubsls",
        master: "MSUBSLS",
        codeLength: LEVEL_CODE_LENGTH.SUB_SLS,
        required: true,
    },
    {
        layer: "BS_2020",
        field: "bs2020",
        label: "Polygon BS 2020",
        codeProperty: "idbs",
        master: "MBS_BS2020",
        codeLength: BS_CODE_LENGTH,
        required: true,
    },
    {
        layer: "BS_2010",
        field: "bs2010",
        label: "Polygon BS 2010",
        codeProperty: "idbs",
        master: "MBS_BS2010",
        codeLength: BS_CODE_LENGTH,
        required: false,
    },
];
