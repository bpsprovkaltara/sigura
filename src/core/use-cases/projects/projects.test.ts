import { describe, expect, test } from "bun:test";
import type { Actor } from "@/core/entities/actor";
import type { Project } from "@/core/entities/project";
import type { NewProject, ProjectListFilters, ProjectRepository } from "@/core/repositories/project-repository";
import { createProject } from "./create-project";
import { listProjects } from "./list-projects";

const admin: Actor = { id: "admin-1", role: "ADMIN" };

function fakeRepository(existingSlugs: string[] = []) {
  const created: NewProject[] = [];
  const listed: ProjectListFilters[] = [];
  const repository: ProjectRepository = {
    list: async (filters) => {
      listed.push(filters);
      return [];
    },
    findBySlug: async () => null,
    slugExists: async (slug) => existingSlugs.includes(slug),
    searchByName: async () => [],
    create: async (input) => {
      created.push(input);
      return { id: "p-1", ...input, description: input.description ?? null } as unknown as Project;
    },
  };
  return { repository, created, listed };
}

describe("createProject", () => {
  test("non-ADMIN ditolak FORBIDDEN tanpa menyentuh repository", async () => {
    const { repository, created } = fakeRepository();
    for (const role of ["SUPERVISOR", "ENUMERATOR"] as const) {
      await expect(createProject(repository, { id: "u", role }, { name: "Survei", slug: "survei" })).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    }
    expect(created).toHaveLength(0);
  });

  test("slug yang sudah dipakai → CONFLICT 'Slug sudah dipakai'", async () => {
    const { repository, created } = fakeRepository(["survei"]);
    await expect(createProject(repository, admin, { name: "Survei", slug: "survei" })).rejects.toMatchObject({
      code: "CONFLICT",
      message: "Slug sudah dipakai",
    });
    expect(created).toHaveLength(0);
  });

  test("ADMIN membuat project ACTIVE atas namanya sendiri", async () => {
    const { repository, created } = fakeRepository();
    await createProject(repository, admin, { name: "Survei", slug: "survei", description: "x" });
    expect(created).toEqual([{ name: "Survei", slug: "survei", description: "x", status: "ACTIVE", createdById: "admin-1" }]);
  });
});

describe("listProjects", () => {
  test("status yang dikenal diteruskan, status asing dan search kosong diabaikan", async () => {
    const { repository, listed } = fakeRepository();
    await listProjects(repository, { search: "", status: "CLOSED" });
    await listProjects(repository, { search: "sus", status: "toString" });
    await listProjects(repository);
    expect(listed).toEqual([
      { search: undefined, status: "CLOSED" },
      { search: "sus", status: undefined },
      { search: undefined, status: undefined },
    ]);
  });
});
