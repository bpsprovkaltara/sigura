import { AppError } from "@/core/errors/app-error";
import type { ThematicCommitColumn, ThematicCommitMapping, ThematicDatasetUpdate } from "@/core/entities/thematic";

const VALUE_MAX = 100;

function asObject(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AppError("VALIDATION", "Body JSON tidak valid");
  }
  return body as Record<string, unknown>;
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== "string") throw new AppError("VALIDATION", `Field '${field}' wajib diisi`);
  return value;
}

function optionalString(value: unknown, field: string): string | undefined {
  if (value === undefined) return undefined;
  return requiredString(value, field);
}

/** Nest `@IsOptional()` menerima null; pada update, null mengosongkan description/source. */
function optionalNullableString(value: unknown, field: string): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return requiredString(value, field);
}

export function parseThematicImportId(id: string | undefined): string {
  if (!id || id.length > VALUE_MAX) {
    throw new AppError("NOT_FOUND", "Import tidak ditemukan atau kedaluwarsa — ulangi upload");
  }
  return id;
}

export function parseThematicCommitBody(body: unknown): ThematicCommitMapping {
  const rec = asObject(body);
  if (!Array.isArray(rec.columns)) {
    throw new AppError("VALIDATION", "Field 'columns' wajib berupa array");
  }
  const columns: ThematicCommitColumn[] = rec.columns.map((column, index) => {
    if (!column || typeof column !== "object" || Array.isArray(column)) {
      throw new AppError("VALIDATION", `columns[${index}] tidak valid`);
    }
    const item = column as Record<string, unknown>;
    if (item.type !== "number" && item.type !== "string") {
      throw new AppError("VALIDATION", `columns[${index}].type harus number atau string`);
    }
    const unit = optionalString(item.unit, `columns[${index}].unit`);
    return {
      key: requiredString(item.key, `columns[${index}].key`),
      label: requiredString(item.label, `columns[${index}].label`),
      type: item.type,
      ...(unit !== undefined ? { unit } : {}),
    };
  });

  let mode: "new" | "append" | undefined;
  if (rec.mode !== undefined) {
    if (rec.mode !== "new" && rec.mode !== "append") {
      throw new AppError("VALIDATION", "Field 'mode' harus new atau append");
    }
    mode = rec.mode;
  }

  const description = optionalString(rec.description, "description");
  const source = optionalString(rec.source, "source");
  const targetDatasetId = optionalString(rec.targetDatasetId, "targetDatasetId");
  return {
    name: requiredString(rec.name, "name"),
    joinColumn: requiredString(rec.joinColumn, "joinColumn"),
    level: requiredString(rec.level, "level"),
    columns,
    ...(description !== undefined ? { description } : {}),
    ...(source !== undefined ? { source } : {}),
    ...(mode !== undefined ? { mode } : {}),
    ...(targetDatasetId !== undefined ? { targetDatasetId } : {}),
  };
}

export function parseThematicUpdateBody(body: unknown): ThematicDatasetUpdate {
  const rec = asObject(body);
  let columns: ThematicDatasetUpdate["columns"];
  if (rec.columns !== undefined) {
    if (!Array.isArray(rec.columns)) {
      throw new AppError("VALIDATION", "Field 'columns' wajib berupa array");
    }
    columns = rec.columns.map((column, index) => {
      if (!column || typeof column !== "object" || Array.isArray(column)) {
        throw new AppError("VALIDATION", `columns[${index}] tidak valid`);
      }
      const item = column as Record<string, unknown>;
      return {
        key: requiredString(item.key, `columns[${index}].key`),
        label: optionalString(item.label, `columns[${index}].label`),
        unit: optionalString(item.unit, `columns[${index}].unit`),
      };
    });
  }

  const name = optionalString(rec.name, "name");
  const description = optionalNullableString(rec.description, "description");
  const source = optionalNullableString(rec.source, "source");
  return {
    ...(name !== undefined ? { name } : {}),
    ...(description !== undefined ? { description } : {}),
    ...(source !== undefined ? { source } : {}),
    ...(columns !== undefined ? { columns } : {}),
  };
}
