import { describe, expect, it } from "bun:test";
import { NextRequest } from "next/server";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import proxy, { config } from "./proxy";

const visit = (path: string) => proxy(new NextRequest(`http://localhost${path}`));

describe("proxy matcher", () => {
  it("lets the base URL resolve through the root page", () => {
    expect(config.matcher).not.toContain("/");
  });

  const guarded = (url: string) => unstable_doesMiddlewareMatch({ config, url });

  it.each(["/sw.js", "/workbox-58cdce56.js", "/fallback-k4jT_ODx-1.js", "/manifest.json", "/icon-192x192.png", "/favicon.ico"])(
    "membiarkan berkas PWA %s terbuka tanpa sesi",
    (path) => expect(guarded(path)).toBe(false),
  );

  it.each(["/", "/kegiatan", "/lapangan", "/lapangan/kegiatan/formulir.js", "/peta-tematik"])("tetap menjaga %s", (path) =>
    expect(guarded(path)).toBe(true),
  );
});

describe("proxy tanpa sesi", () => {
  it("membuka halaman depan", async () => {
    expect((await visit("/")).headers.get("location")).toBeNull();
  });

  it("mengarahkan halaman lain ke login", async () => {
    expect((await visit("/kegiatan")).headers.get("location")).toBe("http://localhost/login?callbackUrl=%2Fkegiatan");
  });
});
