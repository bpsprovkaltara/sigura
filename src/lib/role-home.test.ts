import { describe, expect, it } from "bun:test";
import { homeForRole } from "./role-home";

describe("homeForRole", () => {
  it("routes administrators to project management", () => {
    expect(homeForRole("ADMIN")).toBe("/kegiatan");
  });

  it("routes enumerators to field collection", () => {
    expect(homeForRole("ENUMERATOR")).toBe("/lapangan");
  });

  it("routes supervisors to the thematic map", () => {
    expect(homeForRole("SUPERVISOR")).toBe("/peta-tematik");
  });

  it("uses field collection as the safe fallback", () => {
    expect(homeForRole(undefined)).toBe("/lapangan");
  });
});
