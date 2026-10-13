import { describe, expect, it, vi } from "vitest";
import { AppError } from "@/core/errors/app-error";
import { AreasController } from "./areas.controller";

function controllerWith(areas: {
    listPaginated: ReturnType<typeof vi.fn>;
    list: ReturnType<typeof vi.fn>;
    geojson: ReturnType<typeof vi.fn>;
}) {
    return new AreasController(areas as never);
}

function expectValidation(run: () => unknown) {
    try {
        run();
    } catch (error) {
        expect(error).toBeInstanceOf(AppError);
        expect(error).toMatchObject({ code: "VALIDATION" });
        return;
    }
    expect.fail("expected VALIDATION AppError");
}

describe("AreasController", () => {
    it("rejects invalid paginated queries without calling listPaginated", () => {
        const listPaginated = vi.fn();
        const controller = controllerWith({ listPaginated, list: vi.fn(), geojson: vi.fn() });

        expectValidation(() =>
            controller.paginated("2026.1", undefined, undefined, "x".repeat(101), undefined, undefined)
        );
        expectValidation(() => controller.paginated("2026.1", undefined, undefined, undefined, "0", undefined));
        expectValidation(() => controller.paginated("2026.1", undefined, undefined, undefined, "abc", undefined));
        expect(listPaginated).not.toHaveBeenCalled();
    });

    it("forwards parsed page and pageSize to listPaginated", () => {
        const listPaginated = vi.fn();
        const controller = controllerWith({ listPaginated, list: vi.fn(), geojson: vi.fn() });

        controller.paginated("2026.1", undefined, undefined, undefined, "2", "50");

        expect(listPaginated).toHaveBeenCalledWith({
            version: "2026.1",
            level: undefined,
            parent: undefined,
            q: undefined,
            page: 2,
            pageSize: 50,
        });
    });

    it("rejects an invalid list level without calling list", () => {
        const list = vi.fn();
        const controller = controllerWith({ listPaginated: vi.fn(), list, geojson: vi.fn() });

        expectValidation(() => controller.list("2026.1", "INVALID"));
        expect(list).not.toHaveBeenCalled();
    });
});
