import { existsSync } from "fs";
import path from "path";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { deleteSavedImage, readPhoto, saveDataUrlImage } from "./photo-storage";

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "photos");

describe("deleteSavedImage", () => {
  test("menghapus foto yang ditulis saveDataUrlImage; hapus ulang tidak error", async () => {
    const url = await saveDataUrlImage("data:image/jpeg;base64,AA==");
    const file = path.join(UPLOAD_DIR, path.basename(url));
    expect(existsSync(file)).toBe(true);
    expect(await readPhoto(path.basename(url))).toEqual(new Uint8Array([0]));
    await deleteSavedImage(url);
    expect(existsSync(file)).toBe(false);
    await expect(deleteSavedImage(url)).resolves.toBeUndefined();
  });

  test("URL di luar pola foto diabaikan: tidak bisa keluar dari folder upload", async () => {
    for (const url of ["/api/photos/../../package.json", "/api/photos/x.jpg", "../package.json", "/etc/passwd"]) {
      await expect(deleteSavedImage(url)).resolves.toBeUndefined();
    }
    expect(existsSync(path.join(process.cwd(), "package.json"))).toBe(true);
  });
});

test("readPhoto tidak keluar dari folder upload", async () => {
  expect(await readPhoto("../../../package.json")).toBeNull();
  expect(await readPhoto("tidak-ada.jpg")).toBeNull();
});

describe("Garage", () => {
  const objects = new Map<string, Uint8Array>();
  let down = false;
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const key = new URL(request.url).pathname;
      if (down) return new Response("<Error><Code>InternalError</Code></Error>", { status: 500 });
      if (request.method === "PUT") objects.set(key, await request.bytes());
      else if (request.method === "DELETE") objects.delete(key);
      else {
        const body = objects.get(key);
        return body
          ? new Response(new Uint8Array(body))
          : new Response("<Error><Code>NoSuchKey</Code></Error>", { status: 404 });
      }
      return new Response();
    },
  });
  const env = {
    S3_BUCKET: "uji",
    S3_ENDPOINT: `http://127.0.0.1:${server.port}`,
    S3_REGION: "garage",
    S3_ACCESS_KEY_ID: "uji",
    S3_SECRET_ACCESS_KEY: "uji",
  };
  const before = Object.fromEntries(Object.keys(env).map((name) => [name, process.env[name]]));

  beforeAll(() => void Object.assign(process.env, env));
  afterAll(async () => {
    for (const [name, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    await server.stop(true);
  });

  test("simpan, baca dan hapus lewat bucket, bukan disk lokal", async () => {
    const url = await saveDataUrlImage("data:image/jpeg;base64,AAEC");
    const name = path.basename(url);
    expect([...objects.keys()]).toEqual([`/uji/photos/${name}`]);
    expect(existsSync(path.join(UPLOAD_DIR, name))).toBe(false);
    expect(await readPhoto(name)).toEqual(new Uint8Array([0, 1, 2]));
    await deleteSavedImage(url);
    expect(objects.size).toBe(0);
    expect(await readPhoto(name)).toBeNull();
  });

  test("gangguan Garage dilempar agar submission gagal dan bisa dikirim ulang", async () => {
    down = true;
    await expect(saveDataUrlImage("data:image/jpeg;base64,AA==")).rejects.toThrow();
    await expect(readPhoto("a.jpg")).rejects.toThrow();
    down = false;
  });

  test("bucket tanpa endpoint ditolak", async () => {
    delete process.env.S3_ENDPOINT;
    await expect(saveDataUrlImage("data:image/jpeg;base64,AA==")).rejects.toThrow("S3_ENDPOINT");
    process.env.S3_ENDPOINT = env.S3_ENDPOINT;
  });
});
