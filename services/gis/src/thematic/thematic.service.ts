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

const DRY_RUN_TTL_MS = 30 * 60 * 1000;
const LEVELS = new Set(Object.values(AreaLevel));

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

    /** Langkah 1 wizard: parse file, infer kolom, deteksi kandidat join. */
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

        const bestJoin = [...columns].sort((a, b) => b.joinMatchRatio - a.joinMatchRatio)[0];
        const unmatchedCodes =
            bestJoin && bestJoin.joinMatchRatio > 0
                ? rows
                      .map((r) => String(r[bestJoin.key]))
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

    /** Langkah 2 wizard: mapping final → bulk insert ThematicRow. */
    async commit(
        importId: string,
        mapping: {
            name: string;
            description?: string;
            source?: string;
            joinColumn: string;
            level: string;
            columns: CommitColumn[];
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
        const matched = new Map<string, Prisma.InputJsonValue>();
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
            matched.set(areaCode, data as Prisma.InputJsonValue);
        }
        if (matched.size === 0) {
            throw new BadRequestException("Tidak ada baris yang cocok dengan Area pada level/versi terpilih");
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
                    data,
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
        };
    }

    async listDatasets(versionCode?: string, level?: string) {
        return this.prisma.thematicDataset.findMany({
            where: {
                ...(versionCode ? { version: { code: versionCode } } : {}),
                ...(level && LEVELS.has(level as AreaLevel) ? { level: level as AreaLevel } : {}),
            },
            include: { version: { select: { code: true, status: true } } },
            orderBy: { createdAt: "desc" },
        });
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

        const sorted = Object.values(values).sort((a, b) => a - b);
        if (sorted.length === 0) {
            throw new BadRequestException(`Kolom ${column} tidak berisi nilai numerik`);
        }

        // Quantile breaks 5 kelas: [min, p20, p40, p60, p80, max]
        const q = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
        const breaks = [sorted[0], q(0.2), q(0.4), q(0.6), q(0.8), sorted[sorted.length - 1]];

        return { values, breaks };
    }
}
