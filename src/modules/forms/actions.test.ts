import { beforeEach, describe, expect, test, vi } from "bun:test";
import { hoisted } from "../../../tests/support/bun-compat";
import { AppError } from "@/core/errors/app-error";

const { currentActorOrNull, composition, revalidatePath } = hoisted(() => ({
  currentActorOrNull: vi.fn(),
  revalidatePath: vi.fn(),
  composition: { create: vi.fn(), publish: vi.fn(), assign: vi.fn(), unassign: vi.fn() },
}));

vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/application/composition/auth", () => ({ currentActorOrNull }));
vi.mock("@/application/composition/forms", () => ({ forms: () => composition }));

import { createAssignment, createForm, deleteAssignment, publishFormVersion } from "./actions";

const admin = { id: "a", role: "ADMIN" };
const formInput = { projectId: "ckprojectid000000000000001", name: "Form Survei", slug: "form-survei" };

describe("forms actions", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    currentActorOrNull.mockResolvedValue(admin);
  });

  test("createForm: input tidak valid ditolak sebelum session dibaca", async () => {
    await expect(createForm({ ...formInput, name: "x" } as never)).resolves.toEqual({ success: false, error: "Nama minimal 3 karakter" });
    expect(currentActorOrNull).not.toHaveBeenCalled();
  });

  test("createForm: geoConfig/modes dibentuk dari default Zod dan path kegiatan direvalidasi", async () => {
    composition.create.mockResolvedValue({ form: { id: "f" }, projectSlug: "survei" });
    await expect(createForm(formInput as never)).resolves.toEqual({ success: true, form: { id: "f" } });
    expect(composition.create).toHaveBeenCalledWith(admin, {
      projectId: formInput.projectId,
      name: "Form Survei",
      slug: "form-survei",
      description: undefined,
      geoConfig: { location: "required", photos: { min: 0, max: 3 }, geotagPhoto: false, enforceArea: false },
      modes: { enumerator: false, selfSubmission: true },
    });
    expect(revalidatePath).toHaveBeenCalledWith("/kegiatan/survei");
  });

  test("AppError domain dipetakan ke pesan; error lain dilempar", async () => {
    composition.unassign.mockRejectedValueOnce(new AppError("FORBIDDEN", "Tidak diizinkan"));
    await expect(deleteAssignment("a1")).resolves.toEqual({ success: false, error: "Tidak diizinkan" });
    composition.unassign.mockRejectedValueOnce(new Error("db down"));
    await expect(deleteAssignment("a1")).rejects.toThrow("db down");
  });

  test("publishFormVersion: schema dibangun dari fields dan versi dikembalikan", async () => {
    composition.publish.mockResolvedValue({ version: { version: 3 }, projectSlug: "survei" });
    const fields = [{ key: "nama", type: "text", label: "Nama" }];
    const result = await publishFormVersion({ formId: "ckformid0000000000000000001", fields } as never);
    expect(result).toEqual({ success: true, version: { version: 3 } });
    const [, payload] = composition.publish.mock.calls[0];
    expect(payload).toMatchObject({ formId: "ckformid0000000000000000001", fieldKeys: ["nama"], builderConfig: fields });
    expect(payload.schema).toMatchObject({ properties: { nama: expect.any(Object) } });
  });

  test("createAssignment: path revalidate memakai formSlug halaman assignments", async () => {
    composition.assign.mockResolvedValue({ assignment: { id: "x" }, projectSlug: "survei", formSlug: "form-a" });
    await expect(createAssignment({ formId: "f1", userId: "u", areaCode: " 6501 " })).resolves.toEqual({ success: true, assignment: { id: "x" } });
    expect(composition.assign).toHaveBeenCalledWith(admin, { formId: "f1", userId: "u", areaCode: "6501" });
    expect(revalidatePath).toHaveBeenCalledWith("/kegiatan/survei/form-a/assignments");
  });

  test("createAssignment: input di luar kontrak ditolak di boundary tanpa memanggil core", async () => {
    const bad = [
      { formId: "", userId: "u", areaCode: "6501" },
      { formId: "f1", userId: 42, areaCode: "6501" },
      { formId: "f1", userId: "u", areaCode: "   " },
      { formId: "f1", userId: "u", areaCode: "6".repeat(65) },
      { formId: "f".repeat(65), userId: "u", areaCode: "6501" },
      null,
    ];
    for (const input of bad) {
      await expect(createAssignment(input as never)).resolves.toEqual({ success: false, error: "Input tidak valid" });
    }
    expect(composition.assign).not.toHaveBeenCalled();
  });
});
