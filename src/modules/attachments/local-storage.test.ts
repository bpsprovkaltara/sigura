import { existsSync } from "fs";
import path from "path";
import { describe, expect, test } from "bun:test";
import { deleteSavedImage, saveDataUrlImage } from "./local-storage";

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "photos");

describe("deleteSavedImage", () => {
  test("menghapus foto yang ditulis saveDataUrlImage; hapus ulang tidak error", async () => {
    const url = await saveDataUrlImage("data:image/jpeg;base64,AA==");
    const file = path.join(UPLOAD_DIR, path.basename(url));
    expect(existsSync(file)).toBe(true);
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
