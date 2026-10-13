import type { JsonObject } from "@/core/entities/wilkerstat/types";
import { hierarchyPreviousColumn } from "./datasets";
import { parseVersionCode, previousVersionCode } from "./version-code";

export type CorrespondenceKind = "SPLIT" | "MERGE" | "RENAME" | "NEW" | "DELETED";

const CORRESPONDENCE_BY_LABEL: Record<string, CorrespondenceKind> = {
    PECAH: "SPLIT",
    GABUNG: "MERGE",
    UBAH_TINGKATAN: "RENAME",
    UBAH_NAMA: "RENAME",
    BARU: "NEW",
    HAPUS: "DELETED",
};

export interface CorrespondenceEntry {
    fromVersionId: string;
    toVersionId: string;
    fromCode: string;
    toCode: string;
    type: CorrespondenceKind;
}

export function correspondenceEntries(
    rows: Array<{ code: string; data: JsonObject }>,
    versionId: string,
    versionCode: string,
    fromVersionId: string
): CorrespondenceEntry[] {
    const previousColumn = hierarchyPreviousColumn(previousVersionCode(parseVersionCode(versionCode)));
    return rows.flatMap((row) => {
        const fromCode = String(row.data[previousColumn] ?? "").trim();
        const label = String(row.data.ket_perub ?? "").trim().toUpperCase();
        const type = CORRESPONDENCE_BY_LABEL[label];
        if (!fromCode) {
            return [{ fromVersionId, toVersionId: versionId, fromCode: "", toCode: row.code, type: "NEW" as const }];
        }
        if (!type && fromCode === row.code) return [];
        return [
            {
                fromVersionId,
                toVersionId: versionId,
                fromCode,
                toCode: row.code,
                type: type ?? "RENAME",
            },
        ];
    });
}
