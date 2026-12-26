import { describe, expect, it } from "bun:test";
import { NextRequest } from "next/server";
import proxy, { config } from "./proxy";

const visit = (path: string) => proxy(new NextRequest(`http://localhost${path}`));

describe("proxy matcher", () => {
  it("lets the base URL resolve through the root page", () => {
    expect(config.matcher).not.toContain("/");
  });
});

describe("proxy tanpa sesi", () => {
  it("membuka halaman depan", async () => {
    expect((await visit("/")).headers.get("location")).toBeNull();
  });

  it("mengarahkan halaman lain ke login", async () => {
    expect((await visit("/kegiatan")).headers.get("location")).toBe("http://localhost/login?callbackUrl=%2Fkegiatan");
  });
});
