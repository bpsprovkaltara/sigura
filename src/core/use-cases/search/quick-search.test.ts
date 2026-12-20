import { describe, expect, test } from "bun:test";
import type { Actor } from "@/core/entities/actor";
import { quickSearch, type QuickSearchDeps } from "./quick-search";

function fakeDeps() {
  const queries: [string, number][] = [];
  const deps: QuickSearchDeps = {
    projects: {
      searchByName: async (q, take) => {
        queries.push([q, take]);
        return [{ name: "Survei Sawit", slug: "sawit" }];
      },
    },
    forms: { searchByName: async () => [{ name: "Form Kebun", slug: "kebun", project: { name: "Survei Sawit", slug: "sawit" } }] },
  };
  return { deps, queries };
}

const admin: Actor = { id: "a", role: "ADMIN" };

describe("quickSearch", () => {
  test("kegiatan lalu form, dengan href halaman tujuan", async () => {
    const { deps, queries } = fakeDeps();
    await expect(quickSearch(deps, admin, "  sawit ")).resolves.toEqual([
      { type: "project", label: "Survei Sawit", sublabel: "Kegiatan", href: "/kegiatan/sawit" },
      { type: "form", label: "Form Kebun", sublabel: "Survei Sawit", href: "/kegiatan/sawit/kebun/builder" },
    ]);
    expect(queries).toEqual([["sawit", 6]]);
  });

  test("query kosong atau < 2 karakter tidak menyentuh repository", async () => {
    const { deps, queries } = fakeDeps();
    for (const q of [null, "", " a "]) await expect(quickSearch(deps, admin, q)).resolves.toEqual([]);
    expect(queries).toHaveLength(0);
  });

  test("selain ADMIN → FORBIDDEN, bahkan untuk query pendek", async () => {
    const { deps } = fakeDeps();
    for (const actor of [null, { id: "s", role: "SUPERVISOR" } as Actor]) {
      await expect(quickSearch(deps, actor, "a")).rejects.toMatchObject({ code: "FORBIDDEN", message: "Tidak diizinkan" });
    }
  });
});
