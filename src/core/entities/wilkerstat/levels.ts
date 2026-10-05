import type { AreaLevel } from "./types";

export const LEVEL_CODE_LENGTH: Record<AreaLevel, number> = {
  PROVINSI: 2,
  KABUPATEN: 4,
  KECAMATAN: 7,
  DESA: 10,
  SLS: 14,
  SUB_SLS: 16,
};

export const BS_CODE_LENGTH = 14;
export const PROVINCE_CODE = "65";
export const REQUIRED_KABUPATEN_CODES = ["6501", "6502", "6503", "6504", "6571"] as const;

export const SIMPLIFY_TOLERANCE: Record<AreaLevel, number> = {
  SLS: 0.0001,
  SUB_SLS: 0.0001,
  DESA: 0.0003,
  KECAMATAN: 0.001,
  KABUPATEN: 0.002,
  PROVINSI: 0.005,
};
