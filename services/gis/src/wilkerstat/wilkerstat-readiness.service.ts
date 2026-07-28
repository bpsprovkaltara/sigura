import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { WilkerstatImportBatch, WilkerstatVersion } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { REQUIRED_KABUPATEN_CODES } from "./levels";
import {
    MASTER_DATASETS,
    MasterDataset,
    POLYGON_LAYERS,
} from "./wilkerstat-datasets";
import { PROVINCE_SCOPE } from "./wilkerstat-registry.service";
import { parseVersionCode } from "./wilkerstat-version-code";

export type CheckStatus = "PASS" | "FAIL" | "PENDING";

export interface ReadinessCheck {
    id: string;
    label: string;
    status: CheckStatus;
    detail: string;
}

export interface SlotView {
    dataset: string;
    scopeCode: string;
    label: string;
    present: boolean;
    requiredForRelease: boolean;
    locked: boolean;
    lockReason: string | null;
    batchId: string | null;
    rowCount: number | null;
    importedAt: Date | null;
    stats: unknown;
}

export interface ReadinessSummary {
    slots: SlotView[];
    checks: ReadinessCheck[];
    warnings: Array<{ scope: string; kind: string; count: number; sample: string[] }>;
    blockers: string[];
    releasable: boolean;
}

export interface ReadinessReport extends ReadinessSummary {
    version: WilkerstatVersion;
}

/** Bagian batch yang dibaca readiness — sengaja sempit supaya bisa diuji tanpa DB. */
export type BatchFacts = Pick<
    WilkerstatImportBatch,
    "id" | "dataset" | "scopeCode" | "rowCount" | "codeSetHash" | "importedAt" | "stats"
>;

type Slots = Map<string, BatchFacts>;

const slotKey = (dataset: string, scopeCode: string) => `${dataset}:${scopeCode}`;

/**
 * Readiness dihitung dari batch aktif setiap kali diminta, tidak pernah
 * disimpan. Menyimpannya berarti setiap reimport harus menelusuri dependensi
 * dan memperbarui flag — dan flag yang lupa diperbarui adalah data yang
 * berbohong. Membandingkan segelintir hash jauh lebih murah daripada risiko itu.
 */
@Injectable()
export class WilkerstatReadinessService {
    constructor(private readonly prisma: PrismaService) {}

    async report(rawVersionCode: string): Promise<ReadinessReport> {
        const code = parseVersionCode(rawVersionCode).code;
        const version = await this.prisma.wilkerstatVersion.findUnique({ where: { code } });
        if (!version) {
            throw new NotFoundException(`Versi ${code} tidak ditemukan`);
        }

        const batches = await this.prisma.wilkerstatImportBatch.findMany({
            where: { versionId: version.id, supersededAt: null },
        });

        return { version, ...evaluateReadiness(batches, version.status === "DRAFT") };
    }

    async assertReleasable(rawVersionCode: string): Promise<ReadinessReport> {
        const report = await this.report(rawVersionCode);
        if (!report.releasable) {
            throw new ConflictException(
                report.blockers.length > 0
                    ? `Versi belum siap dirilis: ${report.blockers.join("; ")}`
                    : `Versi ${report.version.code} berstatus ${report.version.status}, bukan DRAFT`
            );
        }
        return report;
    }
}

/**
 * Fungsi murni: batch aktif masuk, laporan keluar. Tidak menyentuh DB dan
 * tidak menyimpan apa pun — itulah alasan tidak ada status slot yang perlu
 * diinvalidasi saat master hulu diimpor ulang.
 */
export function evaluateReadiness(batches: BatchFacts[], isDraft: boolean): ReadinessSummary {
    const slots: Slots = new Map(
        batches.map((batch) => [slotKey(batch.dataset, batch.scopeCode), batch])
    );

    const polygonUnlocked =
        slots.has(slotKey("MSUBSLS", PROVINCE_SCOPE)) &&
        slots.has(slotKey("MBS_BS2020", PROVINCE_SCOPE));
    const lockReason = polygonUnlocked
        ? null
        : "Butuh Master Sub SLS dan Master BS 2020 lebih dulu — set kodenya dipakai untuk memverifikasi geometri";

    const slotViews = [
        ...MASTER_DATASETS.map((spec) =>
            toSlotView(spec.dataset, PROVINCE_SCOPE, spec.label, spec.requiredForRelease, slots, false, null)
        ),
        ...REQUIRED_KABUPATEN_CODES.map((kabCode) =>
            toSlotView("POLYGON", kabCode, `Polygon ${kabCode}`, true, slots, !polygonUnlocked, lockReason)
        ),
    ];

    const checks = buildChecks(slots);
    const blockers = [
        ...slotViews
            .filter((slot) => slot.requiredForRelease && !slot.present)
            .map((slot) => `${slot.label} belum diimpor`),
        ...checks.filter((check) => check.status === "FAIL").map((check) => check.detail),
    ];

    return {
        slots: slotViews,
        checks,
        warnings: collectWarnings(batches),
        blockers,
        releasable: isDraft && blockers.length === 0,
    };
}

function toSlotView(
    dataset: string,
    scopeCode: string,
    label: string,
    requiredForRelease: boolean,
    slots: Slots,
    locked: boolean,
    lockReason: string | null
): SlotView {
    const batch = slots.get(slotKey(dataset, scopeCode));
    return {
        dataset,
        scopeCode,
        label,
        present: Boolean(batch),
        requiredForRelease,
        locked,
        lockReason: locked ? lockReason : null,
        batchId: batch?.id ?? null,
        rowCount: batch?.rowCount ?? null,
        importedAt: batch?.importedAt ?? null,
        stats: batch?.stats ?? null,
    };
}

interface MfdDeclared {
    subsls: number;
    sls: number;
    nonsls: number;
    bs: number;
}

function statsOf(slots: Slots, dataset: MasterDataset): Record<string, unknown> | null {
    const batch = slots.get(slotKey(dataset, PROVINCE_SCOPE));
    return batch ? ((batch.stats ?? {}) as Record<string, unknown>) : null;
}

function buildChecks(slots: Slots): ReadinessCheck[] {
    const mfd = slots.get(slotKey("MFD", PROVINCE_SCOPE));
    const msubsls = slots.get(slotKey("MSUBSLS", PROVINCE_SCOPE));
    const mbs2020 = slots.get(slotKey("MBS_BS2020", PROVINCE_SCOPE));
    const mfdStats = statsOf(slots, "MFD");
    const subslsStats = statsOf(slots, "MSUBSLS");
    const declared = (mfdStats?.declared ?? null) as MfdDeclared | null;

    const checks: ReadinessCheck[] = [
        compare(
            "mfd-subsls",
            "Jumlah Sub SLS sesuai deklarasi MFD",
            declared && msubsls ? declared.subsls : null,
            msubsls?.rowCount ?? null,
            "MFD menyatakan {a} sub-SLS, Master Sub SLS berisi {b} baris"
        ),
        compare(
            "mfd-sls",
            "Jumlah SLS + non-SLS sesuai deklarasi MFD",
            declared && subslsStats ? declared.sls + declared.nonsls : null,
            (subslsStats?.distinctSls as number | undefined) ?? null,
            "MFD menyatakan {a} SLS+non-SLS, Master Sub SLS memuat {b} kode SLS unik"
        ),
        compare(
            "mfd-bs",
            "Jumlah Blok Sensus 2020 sesuai deklarasi MFD",
            declared && mbs2020 ? declared.bs : null,
            mbs2020?.rowCount ?? null,
            "MFD menyatakan {a} blok sensus, Master BS 2020 berisi {b} baris"
        ),
        compareHash(
            "desa-set",
            "Daftar desa MFD dan Master Sub SLS identik",
            mfd?.codeSetHash ?? null,
            (subslsStats?.desaCodeSetHash as string | undefined) ?? null,
            "Kumpulan kode desa di MFD dan Master Sub SLS tidak sama"
        ),
    ];

    for (const layer of POLYGON_LAYERS) {
        const masterStats = statsOf(slots, layer.master);
        const masterHashes = (masterStats?.codeSetHashPerKabupaten ?? null) as Record<
            string,
            string
        > | null;
        for (const kabCode of REQUIRED_KABUPATEN_CODES) {
            const polygon = slots.get(slotKey("POLYGON", kabCode));
            const polygonLayers = ((polygon?.stats ?? {}) as {
                layers?: Record<string, { codeSetHash?: string }>;
            }).layers;
            const actual = polygonLayers?.[layer.layer]?.codeSetHash ?? null;
            if (!polygon && !layer.required) {
                continue;
            }
            if (polygon && !actual && !layer.required) {
                // Layer opsional yang memang tidak diunggah.
                continue;
            }
            checks.push(
                compareHash(
                    `polygon-${layer.layer}-${kabCode}`,
                    `Polygon ${layer.layer} ${kabCode} cocok dengan masternya`,
                    masterHashes?.[kabCode] ?? null,
                    actual,
                    `Kode geometri ${layer.layer} kabupaten ${kabCode} tidak sama dengan ${layer.master}`
                )
            );
        }
    }

    return checks;
}

function compare(
    id: string,
    label: string,
    expected: number | null,
    actual: number | null,
    template: string
): ReadinessCheck {
    if (expected === null || actual === null) {
        return { id, label, status: "PENDING", detail: `${label} — menunggu master terkait` };
    }
    const detail = template.replace("{a}", String(expected)).replace("{b}", String(actual));
    return { id, label, status: expected === actual ? "PASS" : "FAIL", detail };
}

function compareHash(
    id: string,
    label: string,
    expected: string | null,
    actual: string | null,
    failDetail: string
): ReadinessCheck {
    if (!expected || !actual) {
        return { id, label, status: "PENDING", detail: `${label} — menunggu data terkait` };
    }
    return expected === actual
        ? { id, label, status: "PASS", detail: label }
        : { id, label, status: "FAIL", detail: failDetail };
}

function collectWarnings(batches: BatchFacts[]) {
    return batches.flatMap((batch) => {
        const entries = ((batch.stats ?? {}) as {
            warnings?: Array<{ kind: string; count: number; sample: string[] }>;
        }).warnings;
        return (entries ?? []).map((entry) => ({
            scope: `${batch.dataset}${batch.scopeCode === PROVINCE_SCOPE ? "" : ` ${batch.scopeCode}`}`,
            ...entry,
        }));
    });
}
