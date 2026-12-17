import { describe, expect, it } from "bun:test";
import { parseUsernames, resolveSeedSource } from "../scripts/seed-bps-users";

describe("resolveSeedSource", () => {
    it("memakai akun sintetis tanpa env", () => {
        const source = resolveSeedSource({});
        expect(source).toMatchObject({ kind: "synthetic", password: "Test1234!", emailDomain: "@test.local" });
        if (source.kind !== "synthetic") throw new Error("unreachable");
        expect(source.usernames).toHaveLength(5);
        expect(source.usernames.every((u) => u.startsWith("uji."))).toBe(true);
    });

    it("tidak membuat akun sintetis di production", () => {
        expect(resolveSeedSource({ NODE_ENV: "production" }).kind).toBe("skip");
    });

    it("membaca daftar nyata dan password dari env", () => {
        const source = resolveSeedSource(
            { NODE_ENV: "production", BPS_USERNAMES_FILE: "/secret/list.txt", BPS_USER_PASSWORD: "panjang-sekali-123" },
            (path) => (path === "/secret/list.txt" ? "a.b\n\n  c.d  \n" : ""),
        );
        expect(source).toEqual({
            kind: "real",
            usernames: ["a.b", "c.d"],
            password: "panjang-sekali-123",
            emailDomain: "@bps.go.id",
        });
    });

    it("menolak daftar nyata tanpa password yang cukup panjang", () => {
        expect(() => resolveSeedSource({ BPS_USERNAMES_FILE: "/x" }, () => "a")).toThrow(/BPS_USER_PASSWORD/);
        expect(() => resolveSeedSource({ BPS_USERNAMES_FILE: "/x", BPS_USER_PASSWORD: "pendek" }, () => "a")).toThrow();
    });
});

describe("parseUsernames", () => {
    it("membuang baris kosong dan spasi", () => {
        expect(parseUsernames("x\n \ny\n")).toEqual(["x", "y"]);
    });
});
