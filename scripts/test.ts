/**
 * Pembungkus `bun test`: lane unit/integration dan batas waktu luar (pola
 * menara, ADR 0003 project-rules).
 *
 *   bun scripts/test.ts unit [-- argumen bun test]
 *   bun scripts/test.ts integration [-- argumen bun test]
 *
 * Kenapa pembungkus: `bun test` tidak punya project terpisah seperti Vitest, dan
 * mode gagalnya adalah hang tanpa error (mock factory async), jadi run dibatasi
 * waktu dari luar. Schema DB integrasi disiapkan `test:integration:setup`.
 */
const BATAS_MS = Number(process.env.SIGURA_TEST_TIMEOUT_MS ?? 10 * 60 * 1000);
const POLA_INTEGRASI = "tests/integration/**";

async function jalankan(args: string[]): Promise<number> {
  const proc = Bun.spawn(["bun", "test", "--isolate", ...args], {
    stdio: ["inherit", "inherit", "inherit"],
    timeout: BATAS_MS,
    killSignal: "SIGKILL",
  });
  const kode = await proc.exited;
  if (proc.signalCode) {
    console.error(`[test] dihentikan setelah ${BATAS_MS}ms (${proc.signalCode}); kemungkinan berkas hang.`);
    return 124;
  }
  return kode;
}

/** Argumen berawalan `-` adalah opsi (bentuk `--opsi=nilai`); sisanya path berkas. */
const adaPath = (extra: string[]) => extra.some((a) => !a.startsWith("-"));

const lanes: Record<string, (extra: string[]) => Promise<number>> = {
  unit: (extra) =>
    jalankan(["--path-ignore-patterns", POLA_INTEGRASI, ...extra, ...(adaPath(extra) ? [] : ["src/", "tests/"])]),
  // Rilis, rollback dan readiness Wilkerstat berbagi state versi di PostGIS: bun test
  // menjalankan berkas berurutan, jadi cukup menaikkan batas waktu per test.
  integration: (extra) => jalankan(["--timeout", "120000", ...extra, ...(adaPath(extra) ? [] : ["tests/integration/"])]),
};

const [lane, ...sisa] = process.argv.slice(2);
const extra = sisa[0] === "--" ? sisa.slice(1) : sisa;
if (!lane || !(lane in lanes)) {
  console.error("pemakaian: bun scripts/test.ts <unit|integration> [-- argumen bun test]");
  process.exit(2);
}
process.exit(await lanes[lane](extra));
