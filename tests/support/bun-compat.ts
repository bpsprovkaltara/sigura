/**
 * Padanan helper Vitest yang tidak ada di `bun:test` Bun 1.3.x/1.4.x (pola sama
 * dengan menara, ADR 0003 project-rules). Impor eksplisit, bukan monkeypatch
 * `vi`, supaya TypeScript dan pembaca tahu asalnya. Hapus berkas ini begitu
 * Bun stabil menyediakan `vi.hoisted`/`vi.mocked`/`vi.stubEnv`/`expect.fail` sendiri.
 */
import { vi, type Mock } from "bun:test";

/** Padanan `vi.hoisted`: `mock.module` Bun memakai live binding, jadi cukup dijalankan. */
export const hoisted = <T>(fn: () => T): T => fn();

/** Padanan `vi.mocked`: hanya penyempitan tipe, tanpa efek runtime. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- batasan generik fungsi, sama seperti tipe vi.mocked
export const mocked = <T extends (...args: any[]) => any>(fn: T): Mock<T> => fn as unknown as Mock<T>;

/** Padanan `expect.fail`. */
export function fail(pesan: string): never {
  throw new Error(pesan);
}

const envAsli = new Map<string, string | undefined>();
/** Padanan `vi.stubEnv`; pulihkan dengan `unstubAllEnvs()`. */
export function stubEnv(nama: string, nilai: string | undefined): void {
  if (!envAsli.has(nama)) envAsli.set(nama, process.env[nama]);
  if (nilai === undefined) delete process.env[nama];
  else process.env[nama] = nilai;
}
/** Padanan `vi.unstubAllEnvs`. */
export function unstubAllEnvs(): void {
  for (const [nama, asli] of envAsli) {
    if (asli === undefined) delete process.env[nama];
    else process.env[nama] = asli;
  }
  envAsli.clear();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- batasan generik fungsi, sama seperti tipe vi.spyOn
type Fungsi = (...args: any[]) => any;
/**
 * Padanan `vi.spyOn` untuk objek proxy seperti client dan delegate model Prisma:
 * `vi.spyOn` Bun tidak terpasang di sana, sehingga metode asli tetap berjalan.
 * Spy meneruskan ke metode asli kecuali di-mock; `mockRestore()` memasang aslinya kembali.
 */
export function spyOnProxy<T extends object, K extends keyof T & string>(
  obj: T,
  kunci: K,
): Mock<T[K] extends Fungsi ? T[K] : Fungsi> {
  const asli = obj[kunci] as unknown as Fungsi;
  const spy = vi.fn((...args: unknown[]) => asli.apply(obj, args));
  Object.defineProperty(obj, kunci, { value: spy, configurable: true, writable: true, enumerable: true });
  Object.defineProperty(spy, "mockRestore", {
    value: () => Object.defineProperty(obj, kunci, { value: asli, configurable: true, writable: true, enumerable: true }),
    configurable: true,
  });
  return spy as unknown as Mock<T[K] extends Fungsi ? T[K] : Fungsi>;
}
