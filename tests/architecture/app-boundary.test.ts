import { ESLint } from "eslint";
import { beforeAll, describe, expect, test } from "bun:test";

const eslint = new ESLint();

async function boundaryErrors(code: string, filePath = "src/app/api/fence-check/route.ts"): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages
    .filter((message) => ["@typescript-eslint/no-restricted-imports", "no-restricted-imports", "no-restricted-syntax"].includes(message.ruleId ?? ""))
    .map((message) => message.message);
}

describe("app boundary", () => {
  // Memuat konfigurasi ESLint (plugin Next/TS) lambat saat cold start.
  beforeAll(() => boundaryErrors(""), 60_000);

  test("menolak import infrastruktur apa pun dari src/app", async () => {
    const errors = await boundaryErrors(
      'import { requireInternalUser } from "@/infrastructure/auth/require-internal-user";\nexport const x = requireInternalUser;\n',
    );
    expect(errors).toHaveLength(1);
  });

  test("mengizinkan actor lewat composition", async () => {
    const errors = await boundaryErrors(
      'import { currentActor } from "@/application/composition/auth";\nexport const x = currentActor;\n',
    );
    expect(errors).toHaveLength(0);
  });

  test("menolak import() dinamis prisma dan infrastruktur dari src/app", async () => {
    const errors = await boundaryErrors(
      'export async function GET() {\n  const { prisma } = await import("@/lib/prisma");\n  const auth = await import("@/infrastructure/auth/require-internal-user");\n  return [prisma, auth];\n}\n',
    );
    expect(errors).toHaveLength(2);
  });

  test("menolak import() dinamis prisma dari modules, tetapi composition boleh", async () => {
    const code = 'export const load = () => import("@/lib/prisma");\n';
    await expect(boundaryErrors(code, "src/modules/fence-check/load.ts")).resolves.toHaveLength(1);
    await expect(boundaryErrors(code, "src/application/composition/fence-check.ts")).resolves.toHaveLength(0);
  });

  test("menolak prisma statis maupun import() dari src/lib", async () => {
    const file = "src/lib/fence-check.ts";
    await expect(boundaryErrors('import { prisma } from "@/lib/prisma";\nexport const x = prisma;\n', file)).resolves.toHaveLength(1);
    await expect(boundaryErrors('export const load = () => import("@/lib/prisma");\n', file)).resolves.toHaveLength(1);
  });

  test("infrastructure tidak boleh mengimpor composition atau konfigurasi NextAuth", async () => {
    const file = "src/infrastructure/fence-check/adapter.ts";
    await expect(boundaryErrors('import { authOptions } from "@/lib/auth";\nexport const x = authOptions;\n', file)).resolves.toHaveLength(1);
    await expect(boundaryErrors('import { users } from "@/application/composition/users";\nexport const x = users;\n', file)).resolves.toHaveLength(1);
    await expect(boundaryErrors('import { AppError } from "@/core/errors/app-error";\nexport const x = AppError;\n', file)).resolves.toHaveLength(0);
  });
});
