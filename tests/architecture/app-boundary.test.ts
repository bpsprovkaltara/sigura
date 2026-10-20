import { ESLint } from "eslint";
import { beforeAll, describe, expect, test } from "vitest";

const eslint = new ESLint();

async function boundaryErrors(code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: "src/app/api/fence-check/route.ts" });
  return result.messages
    .filter((message) => message.ruleId === "@typescript-eslint/no-restricted-imports")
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
});
