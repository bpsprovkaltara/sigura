import { AreaLevel } from "@prisma/client";

/**
 * Struktur kode idsls 14 digit hierarkis:
 *   kdprov(2) + kdkab(2) + kdkec(3) + kddesa(3) + kdsls(4)
 * → panjang prefix per level: PROVINSI 2, KABUPATEN 4, KECAMATAN 7, DESA 10, SLS 14.
 */
export const LEVEL_CODE_LENGTH: Record<Exclude<AreaLevel, "SUB_SLS">, number> = {
    PROVINSI: 2,
    KABUPATEN: 4,
    KECAMATAN: 7,
    DESA: 10,
    SLS: 14,
};

/** Level parent yang di-dissolve dari geometri SLS, urut bawah → atas. */
export const PARENT_LEVELS: {
    level: AreaLevel;
    codeLen: number;
    parentLen: number | null;
    nameProp: string;
}[] = [
    { level: "DESA", codeLen: 10, parentLen: 7, nameProp: "nmdesa" },
    { level: "KECAMATAN", codeLen: 7, parentLen: 4, nameProp: "nmkec" },
    { level: "KABUPATEN", codeLen: 4, parentLen: 2, nameProp: "nmkab" },
    { level: "PROVINSI", codeLen: 2, parentLen: null, nameProp: "nmprov" },
];

/** Toleransi ST_SimplifyPreserveTopology per level (derajat). */
export const SIMPLIFY_TOLERANCE: Record<Exclude<AreaLevel, "SUB_SLS">, number> = {
    SLS: 0.0001,
    DESA: 0.0003,
    KECAMATAN: 0.001,
    KABUPATEN: 0.002,
    PROVINSI: 0.005,
};
