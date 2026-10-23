import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    // Di runtime Bun, `import { z } from "zod"` yang di-externalize terbaca
    // undefined; inline zod agar ditransform vite.
    server: { deps: { inline: ["zod"] } },
    include: ["src/**/*.test.ts", "tests/**/*.test.ts", "services/gis/src/**/*.spec.ts"],
    exclude: ["**/*.integration.spec.ts", "**/*.e2e.spec.ts", "tests/integration/**"],
    coverage: {
      provider: "v8",
    },
  },
});
