import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { AreaLevel, Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import * as XLSX from "xlsx";
import { PrismaService } from "../prisma/prisma.service";

interface InferredColumn {
    key: string;
    label: string;
    type: "number" | "string";
    /** rasio nilai kolom yang cocok dengan Area.code versi terpilih (kandidat join) */
    joinMatchRatio: number;
}

interface DryRunState {
    versionId: string;
    versionCode: string;
    rows: Record<string, unknown>[];
    columns: InferredColumn[];
    createdAt: number;
}

export interface CommitColumn {
    key: string;
    label: string;
    type: "number" | "string";
    unit?: string;
}

export type MasterColumnKind = "numeric" | "categorical";

export interface MasterColumnDef {
    key: string;
    label: string;
    kind: MasterColumnKind;
}

const DRY_RUN_TTL_MS = 30 * 60 * 1000;
const LEVELS = new Set(Object.values(AreaLevel));
const TEMPLATE_MAX_ROWS = 20_000;

/**
 * Struktur segmen kode idsls, urut prov→subsls (lihat wilkerstat/levels.ts).
 * Dipakai untuk merakit kode gabungan saat file import punya kolom kode
 * terpisah per jenjang (kdkab, kdkec, ...) alih-alih satu kolom kode penuh.
 */
const CODE_SEGMENTS: { part: string; len: number; prefixes: string[] }[] = [
    { part: "prov", len: 2, prefixes: ["kdprov", "kodeprov", "prov"] },
    { part: "kab", len: 2, prefixes: ["kdkabkota", "kdkab", "kodekabkota", "kodekab", "kabkota", "kab"] },
    { part: "kec", len: 3, prefixes: ["kdkec", "kodekec", "kec"] },
    { part: "desa", len: 3, prefixes: ["kddesakel", "kddesa", "kdkel", "kodedesa", "desa", "kel"] },
    { part: "sls", len: 4, prefixes: ["kdsls", "kodesls", "sls"] },
    { part: "subsls", len: 2, prefixes: ["kdsubsls", "kodesubsls", "subsls"] },
];

/** Atribut master wilkerstat (Area.attrs) yang meaningful untuk dijadikan peta tematik dasar. */
const MASTER_COLUMNS: Partial<Record<AreaLevel, MasterColumnDef[]>> = {
    DESA: [
        { key: "klas", label: "Klasifikasi", kind: "categorical" },
        { key: "status_desa", label: "Status Desa", kind: "categorical" },
        { key: "status_pem", label: "Status Pemerintahan", kind: "categorical" },
    ],
    SLS: [
        { key: "muatan", label: "Muatan", kind: "numeric" },
        { key: "luas", label: "Luas", kind: "numeric" },
        { key: "kk", label: "Jumlah KK", kind: "numeric" },
        { key: "jumlah_kk", label: "Jumlah KK (msls)", kind: "numeric" },
        { key: "bstt", label: "BSTT", kind: "numeric" },
        { key: "jenis", label: "Jenis SLS", kind: "categorical" },
        { key: "dominan", label: "Dominan", kind: "categorical" },
    ],
    SUB_SLS: [
        { key: "muatan", label: "Muatan", kind: "numeric" },
        { key: "luas", label: "Luas", kind: "numeric" },
        { key: "kk", label: "Jumlah KK", kind: "numeric" },
    ],
};

/** Normalisasi nama kolom untuk pencocokan segmen kode (lowercase, buang non-alnum). */
function normalizeKey(key: string): string {
    return key.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** Deteksi kolom kode terpisah per segmen (prov/kab/kec/desa/sls/subsls) dari header file. */
export function findSeparateCodeColumns(keys: string[]): Record<string, string> {
    const found: Record<string, string> = {};
    for (const key of keys) {
        const norm = normalizeKey(key);
        for (const seg of CODE_SEGMENTS) {
            if (found[seg.part]) continue;
            if (seg.prefixes.some((p) => norm.startsWith(p))) {
                found[seg.part] = key;
                break;
            }
        }
    }
    return found;
}

/**
 * Rakit kode gabungan dari segmen per baris. Berhenti di segmen kosong
 * pertama (kode parsial tetap valid, mis. cuma sampai KECAMATAN). Bila kolom
 * prov tak ada tapi kab ada, pakai `provFallback` (2 digit pertama dari
 * sampel Area.code versi terpilih) — file per-kab lazimnya tak menyertakan
 * kode provinsi.
 */
export function buildConcatCode(
    row: Record<string, unknown>,
    segMap: Record<string, string>,
    provFallback: string
): string | null {
    let code = "";
    if (segMap.prov) {
        const raw = row[segMap.prov];
        if (raw === null || raw === undefined || raw === "") return null;
        code += String(raw).trim().padStart(2, "0");
    } else if (segMap.kab && provFallback) {
        code += provFallback;
    } else {
        return null;
    }
    for (const seg of CODE_SEGMENTS.slice(1)) {
        const key = segMap[seg.part];
        if (!key) break;
        const raw = row[key];
        if (raw === null || raw === undefined || raw === "") break;
        const padded = String(raw).trim().padStart(seg.len, "0");
        if (padded.length !== seg.len) return null;
        code += padded;
    }
    return code.length >= 4 ? code : null; // minimal panjang KABUPATEN
}

@Injectable()
export class ThematicService {
    constructor(private readonly prisma: PrismaService) {
        // ponytail: state dry-run in-memory Map + sweep TTL — asumsi single-process;
        // pindah ke Redis/tabel DB bila service ini pernah di-replicate.
        setInterval(() => {
            const cutoff = Date.now() - DRY_RUN_TTL_MS;
            for (const [id, state] of this.dryRuns) {
                if (state.createdAt < cutoff) this.dryRuns.delete(id);
            }
        }, 5 * 60 * 1000).unref();
    }

    private readonly dryRuns = new Map<string, DryRunState>();

    /** Langkah 1 wizard: parse file, infer kolom, deteksi kandidat join (kode lengkap atau kode segmen). */
    async dryRun(file: Buffer, versionCode: string) {
        if (!versionCode) throw new BadRequestException("Field 'version' (kode versi) wajib diisi");
        const version = await this.prisma.wilkerstatVersion.findUnique({ where: { code: versionCode } });
        if (!version) throw new NotFoundException(`Versi ${versionCode} tidak ditemukan`);

        let rows: Record<string, unknown>[];
        try {
            const wb = XLSX.read(file, { type: "buffer" });
            const sheet = wb.Sheets[wb.SheetNames[0]];
            rows = XLSX.utils.sheet_to_json(sheet, { defval: null, raw: true });
        } catch {
            throw new BadRequestException("File tidak bisa diparse sebagai Excel/CSV");
        }
        if (rows.length === 0) throw new BadRequestException("File tidak berisi baris data");

        const areaCodes = new Set(
            (
                await this.prisma.area.findMany({
                    where: { versionId: version.id },
                    select: { code: true },
                })
            ).map((a) => a.code)
        );

        const keys = Object.keys(rows[0]);
        const columns: InferredColumn[] = keys.map((key) => {
            const values = rows.map((r) => r[key]).filter((v) => v !== null && v !== "");
            const allNumeric =
                values.length > 0 && values.every((v) => typeof v === "number" || !isNaN(Number(v)));
            const matches = values.filter((v) => areaCodes.has(String(v))).length;
            return {
                key,
                label: key,
                type: allNumeric ? "number" : "string",
                joinMatchRatio: values.length ? matches / values.length : 0,
            };
        });

        let bestJoin = [...columns].sort((a, b) => b.joinMatchRatio - a.joinMatchRatio)[0];

        // Kandidat kode lengkap lemah (< 80% cocok) → coba rakit dari kolom segmen terpisah
        // (kdkab, kdkec, ...) yang lazim dipakai file dinas/BPS per jenjang wilayah.
        if ((bestJoin?.joinMatchRatio ?? 0) < 0.8) {
            const segMap = findSeparateCodeColumns(keys);
            if (Object.keys(segMap).length >= 2) {
                const provFallback = areaCodes.size > 0 ? [...areaCodes][0].slice(0, 2) : "";
                const concatCodes = rows.map((r) => buildConcatCode(r, segMap, provFallback));
                const validValues = concatCodes.filter((c): c is string => c !== null);
                const matches = validValues.filter((c) => areaCodes.has(c)).length;
                const ratio = validValues.length ? matches / validValues.length : 0;
                if (ratio > (bestJoin?.joinMatchRatio ?? 0)) {
                    const key = "_kode_gabungan";
                    rows.forEach((r, i) => {
                        r[key] = concatCodes[i];
                    });
                    const injected: InferredColumn = {
                        key,
                        label: "Kode gabungan (auto)",
                        type: "string",
                        joinMatchRatio: ratio,
                    };
                    columns.push(injected);
                    bestJoin = injected;
                }
            }
        }

        const unmatchedCodes =
            bestJoin && bestJoin.joinMatchRatio > 0
                ? rows
                      .map((r) => String(r[bestJoin!.key]))
                      .filter((c) => !areaCodes.has(c))
                : [];

        const importId = randomUUID();
        this.dryRuns.set(importId, {
            versionId: version.id,
            versionCode,
            rows,
            columns,
            createdAt: Date.now(),
        });

        return {
            importId,
            rowCount: rows.length,
            columns,
            suggestedJoinColumn: bestJoin?.joinMatchRatio ? bestJoin.key : null,
            preview: rows.slice(0, 20),
            unmatchedCodes,
        };
    }

    /** Langkah 2 wizard: mapping final → insert dataset baru, atau upsert ke dataset existing (append). */
    async commit(
        importId: string,
        mapping: {
            name: string;
            description?: string;
            source?: string;
            joinColumn: string;
            level: string;
            columns: CommitColumn[];
            mode?: "new" | "append";
            targetDatasetId?: string;
        },
        createdById: string
    ) {
        const state = this.dryRuns.get(importId);
        if (!state) {
            throw new NotFoundException("Import tidak ditemukan atau kedaluwarsa — ulangi upload");
        }
        if (!LEVELS.has(mapping.level as AreaLevel)) {
            throw new BadRequestException(`Level tidak valid: ${mapping.level}`);
        }
        const level = mapping.level as AreaLevel;
        const mode = mapping.mode ?? "new";

        let targetDataset: { id: string; columns: CommitColumn[] } | null = null;
        if (mode === "append") {
            if (!mapping.targetDatasetId) {
                throw new BadRequestException("targetDatasetId wajib diisi untuk mode append");
            }
            const existing = await this.prisma.thematicDataset.findUnique({
                where: { id: mapping.targetDatasetId },
            });
            if (!existing) throw new NotFoundException("Dataset target tidak ditemukan");
            if (existing.versionId !== state.versionId) {
                throw new BadRequestException("Dataset target memakai versi wilkerstat berbeda");
            }
            if (existing.level !== level) {
                throw new BadRequestException("Dataset target memakai level berbeda");
            }
            const targetColumns = existing.columns as unknown as CommitColumn[];
            const targetKeys = new Set(targetColumns.map((c) => c.key));
            const invalid = mapping.columns.filter((c) => !targetKeys.has(c.key));
            if (invalid.length > 0) {
                throw new BadRequestException(
                    `Kolom tidak ada pada dataset target: ${invalid.map((c) => c.key).join(", ")}`
                );
            }
            targetDataset = { id: existing.id, columns: targetColumns };
        }

        const areaCodes = new Set(
            (
                await this.prisma.area.findMany({
                    where: { versionId: state.versionId, level },
                    select: { code: true },
                })
            ).map((a) => a.code)
        );

        // Dedupe by areaCode (baris terakhir menang) — duplikat melanggar
        // @@unique([datasetId, areaCode]) dan menggagalkan createMany.
        const matched = new Map<string, Record<string, unknown>>();
        const unmatchedCodes: string[] = [];
        const duplicateCodes: string[] = [];
        for (const row of state.rows) {
            const areaCode = String(row[mapping.joinColumn]);
            if (!areaCodes.has(areaCode)) {
                unmatchedCodes.push(areaCode);
                continue; // dilaporkan, tidak menggagalkan commit
            }
            if (matched.has(areaCode)) duplicateCodes.push(areaCode);
            const data: Record<string, unknown> = {};
            for (const col of mapping.columns) {
                const raw = row[col.key];
                data[col.key] =
                    col.type === "number" && raw !== null && raw !== "" ? Number(raw) : raw;
            }
            matched.set(areaCode, data);
        }
        if (matched.size === 0) {
            throw new BadRequestException("Tidak ada baris yang cocok dengan Area pada level/versi terpilih");
        }

        if (mode === "append" && targetDataset) {
            const targetId = targetDataset.id;
            const existingRows = await this.prisma.thematicRow.findMany({
                where: { datasetId: targetId, areaCode: { in: [...matched.keys()] } },
                select: { areaCode: true, data: true },
            });
            const existingByCode = new Map(
                existingRows.map((r) => [r.areaCode, r.data as Record<string, unknown>])
            );
            // Merge di atas data lama — file yang cuma bawa sebagian kolom tidak
            // menghapus indikator lain yang sudah tersimpan untuk kode yang sama.
            const merged = [...matched.entries()].map(
                ([areaCode, data]) =>
                    [areaCode, { ...(existingByCode.get(areaCode) ?? {}), ...data }] as const
            );

            await this.prisma.$transaction(async (tx) => {
                await tx.thematicRow.deleteMany({
                    where: { datasetId: targetId, areaCode: { in: [...matched.keys()] } },
                });
                await tx.thematicRow.createMany({
                    data: merged.map(([areaCode, data]) => ({
                        datasetId: targetId,
                        areaCode,
                        data: data as Prisma.InputJsonValue,
                    })),
                });
            });

            this.dryRuns.delete(importId);
            return {
                datasetId: targetId,
                rowCount: matched.size,
                unmatchedCodes,
                duplicateCodes,
                mode: "append" as const,
            };
        }

        // Dataset + rows dalam SATU transaksi — gagal insert rows tidak
        // meninggalkan dataset kosong.
        const dataset = await this.prisma.$transaction(async (tx) => {
            const created = await tx.thematicDataset.create({
                data: {
                    name: mapping.name,
                    description: mapping.description ?? null,
                    source: mapping.source ?? null,
                    versionId: state.versionId,
                    level,
                    columns: mapping.columns as unknown as Prisma.InputJsonValue,
                    createdById,
                },
            });
            await tx.thematicRow.createMany({
                data: [...matched.entries()].map(([areaCode, data]) => ({
                    datasetId: created.id,
                    areaCode,
                    data: data as Prisma.InputJsonValue,
                })),
            });
            return created;
        });

        this.dryRuns.delete(importId);

        return {
            datasetId: dataset.id,
            rowCount: matched.size,
            unmatchedCodes,
            duplicateCodes,
            mode: "new" as const,
        };
    }

    async listDatasets(versionCode?: string, level?: string) {
        return this.prisma.thematicDataset.findMany({
            where: {
                ...(versionCode ? { version: { code: versionCode } } : {}),
                ...(level && LEVELS.has(level as AreaLevel) ? { level: level as AreaLevel } : {}),
            },
            include: {
                version: { select: { code: true, status: true } },
                _count: { select: { rows: true } },
            },
            orderBy: { createdAt: "desc" },
        });
    }

    async deleteDataset(id: string) {
        const existing = await this.prisma.thematicDataset.findUnique({ where: { id } });
        if (!existing) throw new NotFoundException("Dataset tidak ditemukan");
        await this.prisma.thematicDataset.delete({ where: { id } });
        return { ok: true };
    }

    async updateDataset(
        id: string,
        body: {
            name?: string;
            description?: string;
            source?: string;
            columns?: { key: string; label?: string; unit?: string }[];
        }
    ) {
        const existing = await this.prisma.thematicDataset.findUnique({ where: { id } });
        if (!existing) throw new NotFoundException("Dataset tidak ditemukan");

        let columns = existing.columns as unknown as CommitColumn[];
        if (body.columns) {
            const patchByKey = new Map(body.columns.map((c) => [c.key, c]));
            columns = columns.map((c) => {
                const patch = patchByKey.get(c.key);
                if (!patch) return c;
                return { ...c, label: patch.label ?? c.label, unit: patch.unit ?? c.unit };
            });
        }

        return this.prisma.thematicDataset.update({
            where: { id },
            data: {
                name: body.name ?? existing.name,
                description: body.description !== undefined ? body.description : existing.description,
                source: body.source !== undefined ? body.source : existing.source,
                columns: columns as unknown as Prisma.InputJsonValue,
            },
        });
    }

    /** Baris dataset + nama wilayah (join Area) — untuk tab datatable peta tematik. */
    async datasetRows(datasetId: string, parent?: string) {
        const dataset = await this.prisma.thematicDataset.findUnique({ where: { id: datasetId } });
        if (!dataset) throw new NotFoundException("Dataset tidak ditemukan");

        const rows = await this.prisma.thematicRow.findMany({
            where: { datasetId },
            select: { areaCode: true, data: true },
        });
        const areas = await this.prisma.area.findMany({
            where: {
                versionId: dataset.versionId,
                level: dataset.level,
                code: { in: rows.map((r) => r.areaCode) },
                ...(parent ? { parentCode: parent } : {}),
            },
            select: { code: true, name: true },
        });
        const nameByCode = new Map(areas.map((a) => [a.code, a.name]));
        const allowed = parent ? new Set(areas.map((a) => a.code)) : null;

        return rows
            .filter((r) => !allowed || allowed.has(r.areaCode))
            .map((r) => ({
                areaCode: r.areaCode,
                name: nameByCode.get(r.areaCode) ?? r.areaCode,
                data: r.data as Record<string, unknown>,
            }));
    }

    /** Nilai per areaCode + quantile breaks 5 kelas untuk kolom terpilih. */
    async choropleth(datasetId: string, column: string) {
        if (!column) throw new BadRequestException("Query param 'column' wajib diisi");
        const dataset = await this.prisma.thematicDataset.findUnique({ where: { id: datasetId } });
        if (!dataset) throw new NotFoundException("Dataset tidak ditemukan");

        const rows = await this.prisma.thematicRow.findMany({
            where: { datasetId },
            select: { areaCode: true, data: true },
        });

        const values: Record<string, number> = {};
        for (const row of rows) {
            const v = (row.data as Record<string, unknown>)[column];
            const n = typeof v === "number" ? v : Number(v);
            if (v !== null && v !== undefined && v !== "" && !isNaN(n)) {
                values[row.areaCode] = n;
            }
        }

        return { ...this.quantileBreaks(values), column };
    }

    /** Kolom master wilkerstat yang meaningful untuk level tertentu (peta tematik dasar). */
    masterColumns(level: string): MasterColumnDef[] {
        if (!LEVELS.has(level as AreaLevel)) {
            throw new BadRequestException(`Level tidak valid: ${level}`);
        }
        return MASTER_COLUMNS[level as AreaLevel] ?? [];
    }

    /** Choropleth dari Area.attrs (bukan ThematicRow) — numerik pakai quantile, kategorik pakai kelas diskrit. */
    async masterChoropleth(versionCode: string, level: string, column: string, parent?: string) {
        if (!versionCode) throw new BadRequestException("Query param 'version' wajib diisi");
        if (!LEVELS.has(level as AreaLevel)) throw new BadRequestException(`Level tidak valid: ${level}`);
        if (!column) throw new BadRequestException("Query param 'column' wajib diisi");

        const version = await this.prisma.wilkerstatVersion.findUnique({ where: { code: versionCode } });
        if (!version) throw new NotFoundException(`Versi ${versionCode} tidak ditemukan`);

        const columnDef = (MASTER_COLUMNS[level as AreaLevel] ?? []).find((c) => c.key === column);
        if (!columnDef) throw new BadRequestException(`Kolom ${column} tidak tersedia untuk level ${level}`);

        const areas = await this.prisma.area.findMany({
            where: {
                versionId: version.id,
                level: level as AreaLevel,
                ...(parent ? { parentCode: parent } : {}),
            },
            select: { code: true, attrs: true },
        });

        if (columnDef.kind === "numeric") {
            const values: Record<string, number> = {};
            for (const a of areas) {
                const raw = (a.attrs as Record<string, unknown> | null)?.[column];
                const n = typeof raw === "number" ? raw : Number(raw);
                if (raw !== null && raw !== undefined && raw !== "" && !isNaN(n)) {
                    values[a.code] = n;
                }
            }
            return { kind: "numeric" as const, column, ...this.quantileBreaks(values) };
        }

        const values: Record<string, string> = {};
        const categorySet = new Set<string>();
        for (const a of areas) {
            const raw = (a.attrs as Record<string, unknown> | null)?.[column];
            if (raw !== null && raw !== undefined && raw !== "") {
                const s = String(raw);
                values[a.code] = s;
                categorySet.add(s);
            }
        }
        return { kind: "categorical" as const, column, values, categories: [...categorySet].sort() };
    }

    /** Generate xlsx berisi kode+nama wilayah dari master (bukan template kosong) — kode dijamin cocok. */
    async buildTemplate(versionCode: string, level: string, parent?: string) {
        if (!versionCode) throw new BadRequestException("Query param 'version' wajib diisi");
        if (!LEVELS.has(level as AreaLevel)) throw new BadRequestException(`Level tidak valid: ${level}`);

        const version = await this.prisma.wilkerstatVersion.findUnique({ where: { code: versionCode } });
        if (!version) throw new NotFoundException(`Versi ${versionCode} tidak ditemukan`);

        const areas = await this.prisma.area.findMany({
            where: {
                versionId: version.id,
                level: level as AreaLevel,
                ...(parent ? { parentCode: parent } : {}),
            },
            select: { code: true, name: true },
            orderBy: { code: "asc" },
        });
        if (areas.length === 0) {
            throw new BadRequestException("Tidak ada wilayah yang cocok dengan versi/level/cakupan ini");
        }
        if (areas.length > TEMPLATE_MAX_ROWS) {
            throw new BadRequestException(
                `Cakupan terlalu besar (${areas.length} baris) — persempit dengan parameter 'parent'`
            );
        }

        const sheetRows = areas.map((a) => ({ kode: a.code, nama_wilayah: a.name, indikator_1: null }));
        const sheet = XLSX.utils.json_to_sheet(sheetRows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, sheet, "Template");
        const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;

        return {
            buffer,
            filename: `template-tematik-${level.toLowerCase()}${parent ? "-" + parent : ""}.xlsx`,
        };
    }

    private quantileBreaks(values: Record<string, number>) {
        const sorted = Object.values(values).sort((a, b) => a - b);
        if (sorted.length === 0) {
            throw new BadRequestException("Tidak ada nilai numerik untuk kolom ini");
        }
        // Quantile breaks 5 kelas: [min, p20, p40, p60, p80, max]
        const q = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
        const breaks = [sorted[0], q(0.2), q(0.4), q(0.6), q(0.8), sorted[sorted.length - 1]];
        return { values, breaks };
    }
}
