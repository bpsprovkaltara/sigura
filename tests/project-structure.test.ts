import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dir, "..");

const retiredPaths = [
  "public/landing",
  "public/quantam-assets",
  "src/components/businesses",
  "src/components/forms",
  "src/components/map",
  "src/components/sync",
  "src/store",
  "scripts/migrate-business-to-submission.ts",
  "scripts/migrate-sls-to-area.ts",
  "data/final_provbysls_20241.geojson",
  "src/components/camera/CameraCapture.tsx",
  "src/components/ui/calendar.tsx",
  "src/components/ui/popover.tsx",
];

const requiredPaths = [
  "public/images/login/image-place1.png",
  "public/images/login/image-place2.png",
  "public/images/login/image-place3.png",
  "public/images/login/image-place4.png",
  "src/modules/forms/components/FormRenderer.tsx",
];

describe("struktur project SIGURA v2", () => {
  test("artefak runtime dan migrasi v1 tidak kembali", () => {
    const remaining = retiredPaths.filter((path) => existsSync(resolve(root, path)));
    expect(remaining).toEqual([]);
  });

  test("aset aktif berada pada folder berbasis fitur", () => {
    const missing = requiredPaths.filter((path) => !existsSync(resolve(root, path)));
    expect(missing).toEqual([]);
  });

  test("entrypoint tidak menghidupkan kembali schema sync destruktif", () => {
    const entrypoint = readFileSync(resolve(root, "scripts/docker-entrypoint.sh"), "utf8");
    expect(entrypoint).not.toContain("prisma db push");
    expect(entrypoint).toContain("20260719000000_submission_idempotency_v1_retirement/migration.sql");
  });

  test("operational tooling tidak menyimpan credential default", () => {
    const operationalFiles = ["scripts/create-admin.ts", "prisma/seed.ts", ".env.production.example"];
    const bannedValues = ["admin123", "enumerator123", "sigura_password_2026", "mencatatekonomiindonesia"];
    const leaks = operationalFiles.flatMap((path) => {
      const content = readFileSync(resolve(root, path), "utf8");
      return bannedValues.filter((value) => content.includes(value)).map((value) => `${path}:${value}`);
    });
    expect(leaks).toEqual([]);
  });
});
