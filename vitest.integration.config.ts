import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  esbuild: { tsconfigRaw: { compilerOptions: { experimentalDecorators: true } } },
  test: {
    environment: "node",
    // Di runtime Bun, `import { z } from "zod"` yang di-externalize terbaca
    // undefined; inline zod agar ditransform vite.
    server: { deps: { inline: ["zod"] } },
    include: ["services/gis/src/**/*.integration.spec.ts", "services/gis/src/**/*.e2e.spec.ts", "tests/integration/**/*.test.ts"],
    sequence: { concurrent: false },
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
});
