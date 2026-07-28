import { AreaLevel } from "@prisma/client";

/**
 * Struktur kode idsls 14 digit hierarkis:
 *   kdprov(2) + kdkab(2) + kdkec(3) + kddesa(3) + kdsls(4)
 * → panjang prefix per level: PROVINSI 2, KABUPATEN 4, KECAMATAN 7, DESA 10, SLS 14.
 * SUB_SLS (16) = idsls(14) + kdsubsls(2).
 *
 * Blok Sensus TIDAK ada di sini: idbs bukan turunan idsls, dan idbs BS2010
 * bertabrakan dengan BS2020 (1588 dari 2780 pada 2025.2). BS hidup di registry
 * master + polygon feature, di-key per batch dengan dataset sebagai pembeda.
 */
export const LEVEL_CODE_LENGTH: Record<AreaLevel, number> = {
    PROVINSI: 2,
    KABUPATEN: 4,
    KECAMATAN: 7,
    DESA: 10,
    SLS: 14,
    SUB_SLS: 16,
};

/** Panjang idbs mentah dari master/peta BS (bukan AreaLevel). */
export const BS_CODE_LENGTH = 14;

export const PROVINCE_CODE = "65";

/**
 * 5 kab/kota Kaltara wajib lengkap dalam satu file master provinsi, dan wajib
 * punya paket polygon masing-masing sebelum rilis.
 */
export const REQUIRED_KABUPATEN_CODES = ["6501", "6502", "6503", "6504", "6571"] as const;

/** Toleransi ST_SimplifyPreserveTopology per level (derajat). */
export const SIMPLIFY_TOLERANCE: Record<AreaLevel, number> = {
    SLS: 0.0001,
    SUB_SLS: 0.0001,
    DESA: 0.0003,
    KECAMATAN: 0.001,
    KABUPATEN: 0.002,
    PROVINSI: 0.005,
};
