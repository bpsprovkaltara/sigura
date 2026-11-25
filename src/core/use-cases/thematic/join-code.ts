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
      if (seg.prefixes.some((prefix) => norm.startsWith(prefix))) {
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
  provFallback: string,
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
  return code.length >= 4 ? code : null;
}
