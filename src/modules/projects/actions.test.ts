import { beforeEach, describe, expect, test, vi } from "bun:test";
import { hoisted } from "../../../tests/support/bun-compat";
import { AppError } from "@/core/errors/app-error";

const { currentActor, create } = hoisted(() => ({ currentActor: vi.fn(), create: vi.fn() }));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/application/composition/auth", () => ({ currentActor }));
vi.mock("@/application/composition/projects", () => ({ projects: () => ({ create }) }));

import { createProject } from "./actions";

const valid = { name: "Survei Ekonomi", slug: "survei-ekonomi" };
const invalid = { name: "x", slug: "Bad Slug" };

describe("createProject action", () => {
  beforeEach(() => vi.resetAllMocks());

  test("tanpa session → 'Tidak diizinkan'", async () => {
    currentActor.mockRejectedValue(new AppError("UNAUTHORIZED", "Session internal tidak valid"));
    await expect(createProject(valid)).resolves.toEqual({ success: false, error: "Tidak diizinkan" });
  });

  test("non-ADMIN ditolak sebelum validasi input, seperti sebelumnya", async () => {
    currentActor.mockResolvedValue({ id: "u", role: "SUPERVISOR" });
    await expect(createProject(invalid)).resolves.toEqual({ success: false, error: "Tidak diizinkan" });
    expect(create).not.toHaveBeenCalled();
  });

  test("input tidak valid → pesan Zod pertama", async () => {
    currentActor.mockResolvedValue({ id: "a", role: "ADMIN" });
    await expect(createProject(invalid)).resolves.toEqual({ success: false, error: "Nama minimal 3 karakter" });
  });

  test("slug konflik → 'Slug sudah dipakai'", async () => {
    currentActor.mockResolvedValue({ id: "a", role: "ADMIN" });
    create.mockRejectedValue(new AppError("CONFLICT", "Slug sudah dipakai"));
    await expect(createProject(valid)).resolves.toEqual({ success: false, error: "Slug sudah dipakai" });
  });

  test("sukses → project dikembalikan", async () => {
    currentActor.mockResolvedValue({ id: "a", role: "ADMIN" });
    create.mockResolvedValue({ id: "p-1", slug: "survei-ekonomi" });
    await expect(createProject(valid)).resolves.toEqual({ success: true, project: { id: "p-1", slug: "survei-ekonomi" } });
    expect(create).toHaveBeenCalledWith({ id: "a", role: "ADMIN" }, valid);
  });
});
