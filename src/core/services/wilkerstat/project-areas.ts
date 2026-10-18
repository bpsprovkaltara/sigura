import { LEVEL_CODE_LENGTH, PROVINCE_CODE } from "@/core/entities/wilkerstat/levels";
import type { JsonObject, JsonValue, ProjectedWilkerstatArea } from "@/core/entities/wilkerstat/types";

export interface RegistryAreaRow {
    code: string;
    name: string;
    data: JsonValue | null;
}

/** Hierarki PROVINSI→SUB_SLS dari msubsls. MFD hanya menyumbang atribut desa. */
export function projectAreas(subSls: RegistryAreaRow[], desa: RegistryAreaRow[]): ProjectedWilkerstatArea[] {
    const desaAttrs = new Map(desa.map((row) => [row.code, asObject(row.data)]));
    const areas = new Map<string, ProjectedWilkerstatArea>();
    const put = (area: ProjectedWilkerstatArea) => {
        if (!areas.has(`${area.level}:${area.code}`)) areas.set(`${area.level}:${area.code}`, area);
    };

    for (const row of subSls) {
        const data = asObject(row.data) ?? {};
        const code = row.code;
        const kabCode = code.slice(0, LEVEL_CODE_LENGTH.KABUPATEN);
        const kecCode = code.slice(0, LEVEL_CODE_LENGTH.KECAMATAN);
        const desaCode = code.slice(0, LEVEL_CODE_LENGTH.DESA);
        const slsCode = code.slice(0, LEVEL_CODE_LENGTH.SLS);
        const subSlsSuffix = code.slice(LEVEL_CODE_LENGTH.SLS);

        put({ level: "PROVINSI", code: PROVINCE_CODE, parentCode: null, name: text(data.nmprov, "KALIMANTAN UTARA") });
        put({ level: "KABUPATEN", code: kabCode, parentCode: PROVINCE_CODE, name: text(data.nmkab, kabCode) });
        put({ level: "KECAMATAN", code: kecCode, parentCode: kabCode, name: text(data.nmkec, kecCode) });
        put({
            level: "DESA",
            code: desaCode,
            parentCode: kecCode,
            name: text(data.nmdesa, desaCode),
            attrs: desaAttrs.get(desaCode),
        });
        put({ level: "SLS", code: slsCode, parentCode: desaCode, name: row.name });
        put({
            level: "SUB_SLS",
            code,
            parentCode: slsCode,
            name: subSlsSuffix === "00" ? row.name : `${row.name} (Sub ${subSlsSuffix})`,
            attrs: data,
        });
    }

    return [...areas.values()];
}

function asObject(value: JsonValue | null | undefined): JsonObject | undefined {
    if (value && typeof value === "object" && !Array.isArray(value)) return value;
    return undefined;
}

function text(value: JsonValue | undefined, fallback: string): string {
    const result = String(value ?? "").trim();
    return result === "" ? fallback : result;
}
