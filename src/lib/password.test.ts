import { describe, expect, test } from "bun:test";
import { hashPassword, verifyPassword } from "./password";

// Dibuat dengan library `bcrypt` 6 (Node), cost 10, sebelum migrasi ke Bun.
const fixtures = [
  ["rahasia", "$2b$10$ARW1V8/noZkmxE1gbRkwNePzF.IxgxaU70tiHHUNyfme1Tv8jNZ6G"],
  ["rahasia", "$2a$10$kUJuz5RlQrVx022S6kT0ZO5SWMh0DUsfjta1AAKwcEFOy.OcpwfSu"],
  ["kata sandi ünïcödé 🔐", "$2b$10$KAGuAclIV/Rt6/9zgacQV.e8avOZe164TIxptZwsmuOyordikz/Sm"],
  ["a".repeat(80), "$2b$10$kfzE2pb3iccWrS1fKDU8a./gVZb/n8dXTw1dgmsm0dsW7Vr3vGQ82"],
] as const;

describe("password", () => {
  test.each(fixtures)("memverifikasi hash bcrypt lama untuk %j", async (password, hash) => {
    await expect(verifyPassword(password, hash)).resolves.toBe(true);
    await expect(verifyPassword("salah", hash)).resolves.toBe(false);
  });

  test("hanya 72 byte pertama yang dihitung, seperti library bcrypt", async () => {
    const hash = fixtures[3][1];
    await expect(verifyPassword("a".repeat(72), hash)).resolves.toBe(true);
    await expect(verifyPassword("a".repeat(71), hash)).resolves.toBe(false);
  });

  test("hash baru berformat bcrypt dan terverifikasi", async () => {
    const hash = await hashPassword("rahasia", 4);
    expect(hash).toMatch(/^\$2[ab]\$04\$/);
    await expect(verifyPassword("rahasia", hash)).resolves.toBe(true);
    await expect(verifyPassword("salah", hash)).resolves.toBe(false);
  });
});
