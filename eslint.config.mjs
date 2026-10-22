import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

import {
  escapeGlob,
  LAYER_ALLOWLIST,
  LAYER_MAX,
  PRISMA_LEGACY_ALLOWLIST,
  PRISMA_LEGACY_MAX,
  SIZE_ALLOWLIST,
  SIZE_MAX,
} from "./eslint.legacy-allowlist.mjs";

function assertAllowlist(name, list, max) {
  if (list.length > max) {
    throw new Error(
      `${name}: ${list.length} entri melebihi batas ${max}. ` +
        "Pengecualian arsitektur hanya boleh menyusut.",
    );
  }
}

assertAllowlist("LAYER_ALLOWLIST", LAYER_ALLOWLIST, LAYER_MAX);
assertAllowlist("SIZE_ALLOWLIST", SIZE_ALLOWLIST, SIZE_MAX);
assertAllowlist("PRISMA_LEGACY_ALLOWLIST", PRISMA_LEGACY_ALLOWLIST, PRISMA_LEGACY_MAX);

const DYNAMIC_PRISMA = "ImportExpression[source.value='@/lib/prisma']";
const DYNAMIC_PRISMA_MESSAGE = "import() `@/lib/prisma` dilarang di kode produk; pakai application/composition.";

const FRAMEWORK_MODULES = [
  "next",
  "next/*",
  "next-auth*",
  "@prisma/client",
  "react",
  "react-dom",
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "next-env.d.ts",
    "**/.claude/**",
    ".codegraph/**",
    ".worktrees/**",
    "src/generated/**",
    "public/sw.js",
    "public/workbox-*.js",
    "public/fallback-*.js",
  ]),
  {
    name: "architecture/core-isolated",
    files: ["src/core/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "**/generated/**",
                "**/infrastructure/**",
                "**/application/**",
                "**/presentation/**",
                "**/interface-adapters/**",
              ],
              message: "core/ tidak boleh bergantung pada lapisan luar.",
            },
            {
              group: FRAMEWORK_MODULES,
              message: "core/ harus bebas dari framework dan Prisma.",
            },
          ],
        },
      ],
    },
  },
  {
    // infrastructure → core: adapter tidak boleh menarik lapisan luar, termasuk lewat konfigurasi NextAuth.
    name: "architecture/infrastructure-inward",
    files: ["src/infrastructure/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/application/**", "@/app/**", "@/presentation/**", "@/modules/**", "@/components/**", "@/lib/auth"],
              message: "infrastructure/ hanya bergantung ke core; suntikkan dependensi lewat composition.",
            },
          ],
        },
      ],
    },
  },
  {
    name: "architecture/app-through-composition",
    files: ["src/app/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/infrastructure/**", "**/generated/**"],
              message: "app/ harus memakai application/composition, bukan infrastruktur konkret.",
            },
            {
              group: ["@/core/use-cases/**"],
              allowTypeImports: true,
              message: "Use case dirakit melalui application/composition.",
            },
          ],
        },
      ],
    },
  },
  {
    name: "architecture/presentation-isolated",
    files: ["src/presentation/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/infrastructure/**", "**/generated/**"],
              message: "presentation/ tidak boleh mengimpor infrastruktur konkret.",
            },
            {
              group: ["@/core/use-cases/**"],
              allowTypeImports: true,
              message: "presentation/ tidak menjalankan use case langsung.",
            },
          ],
        },
      ],
    },
  },
  {
    name: "architecture-server-actions",
    files: ["src/**/actions.{ts,tsx}", "src/**/*.actions.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/infrastructure/database/**", "**/generated/**"],
              message: "Server Action harus memanggil composition, bukan database konkret.",
            },
          ],
        },
      ],
    },
  },
  {
    name: "architecture/no-direct-prisma",
    files: [
      "src/**/actions.{ts,tsx}",
      "src/**/*.actions.{ts,tsx}",
      "src/modules/**/*.{ts,tsx}",
      "src/app/**/*.{ts,tsx}",
      "src/lib/**/*.{ts,tsx}",
    ],
    ignores: PRISMA_LEGACY_ALLOWLIST.map(escapeGlob),
    rules: {
      // Separate rule id so this block cannot replace architecture/app-through-composition.
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/lib/prisma"],
              message:
                "Kode produk baru memakai composition; file yang sudah mengimpor `@/lib/prisma` harus dikeluarkan dari `PRISMA_LEGACY_ALLOWLIST`, bukan disalin.",
            },
          ],
        },
      ],
    },
  },
  {
    // no-restricted-imports tidak melihat import(); pagar yang sama untuk import dinamis.
    name: "architecture/no-dynamic-escape-app",
    files: ["src/app/**/*.{ts,tsx}", "src/presentation/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        { selector: DYNAMIC_PRISMA, message: DYNAMIC_PRISMA_MESSAGE },
        {
          selector: "ImportExpression[source.value=/^@\\/infrastructure\\//]",
          message: "import() infrastruktur dilarang di app/ dan presentation/; pakai application/composition.",
        },
      ],
    },
  },
  {
    name: "architecture/no-dynamic-prisma",
    files: ["src/modules/**/*.{ts,tsx}", "src/lib/**/*.{ts,tsx}", "src/**/actions.{ts,tsx}", "src/**/*.actions.{ts,tsx}"],
    ignores: ["src/app/**", "src/presentation/**"],
    rules: {
      "no-restricted-syntax": ["error", { selector: DYNAMIC_PRISMA, message: DYNAMIC_PRISMA_MESSAGE }],
    },
  },
  {
    name: "architecture-file-size",
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/components/ui/**", "src/generated/**"],
    rules: {
      "max-lines": ["error", { max: 600, skipBlankLines: true, skipComments: true }],
    },
  },
  ...(LAYER_ALLOWLIST.length
    ? [
        {
          name: "architecture-legacy-layer-exceptions",
          files: LAYER_ALLOWLIST.map(escapeGlob),
          rules: { "@typescript-eslint/no-restricted-imports": "off" },
        },
      ]
    : []),
  ...(SIZE_ALLOWLIST.length
    ? [
        {
          name: "architecture-legacy-size-exceptions",
          files: SIZE_ALLOWLIST.map(escapeGlob),
          rules: { "max-lines": "off" },
        },
      ]
    : []),
]);

export default eslintConfig;
