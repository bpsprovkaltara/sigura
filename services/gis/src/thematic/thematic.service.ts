import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { AreaLevel } from "@prisma/client";
import * as XLSX from "xlsx";
import { commitThematicImport } from "@/core/use-cases/thematic/commit-import";
import { deleteThematicDataset } from "@/core/use-cases/thematic/delete-dataset";
import { dryRunThematicImport } from "@/core/use-cases/thematic/dry-run-import";
import { listDatasets } from "@/core/use-cases/thematic/list-datasets";
import { updateThematicDataset } from "@/core/use-cases/thematic/update-dataset";
import { PrismaThematicRepository } from "@/infrastructure/database/repositories/thematic/prisma-thematic-repository";
import { thematicImportStore } from "@/infrastructure/import/thematic/dry-run-store";
import { parseThematicSpreadsheet } from "@/infrastructure/import/thematic/parse-spreadsheet";
import { PrismaService } from "../prisma/prisma.service";

export { buildConcatCode, findSeparateCodeColumns } from "@/core/use-cases/thematic/join-code";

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

const LEVELS = new Set(Object.values(AreaLevel));
const TEMPLATE_MAX_ROWS = 20_000;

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


@Injectable()
export class ThematicService {
    constructor(private readonly prisma: PrismaService) {}

    /** Langkah 1 wizard: parse file, infer kolom, deteksi kandidat join (kode lengkap atau kode segmen). */
    dryRun(file: Buffer, versionCode: string) {
        const rows = parseThematicSpreadsheet(file);
        return dryRunThematicImport(this.thematicRepository(), thematicImportStore, { versionCode, rows });
    }

    /** Langkah 2 wizard: mapping final → insert dataset baru, atau upsert ke dataset existing (append). */
    commit(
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
        createdById: string,
    ) {
        return commitThematicImport(this.thematicRepository(), thematicImportStore, {
            importId,
            mapping,
            createdById,
        });
    }

    private thematicRepository() {
        return new PrismaThematicRepository(this.prisma);
    }

    listDatasets(versionCode?: string, level?: string) {
        return listDatasets(this.thematicRepository(), { versionCode, level });
    }

    deleteDataset(id: string) {
        return deleteThematicDataset(this.thematicRepository(), id);
    }

    updateDataset(
        id: string,
        body: {
            name?: string;
            description?: string;
            source?: string;
            columns?: { key: string; label?: string; unit?: string }[];
        },
    ) {
        return updateThematicDataset(this.thematicRepository(), { id, body });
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
