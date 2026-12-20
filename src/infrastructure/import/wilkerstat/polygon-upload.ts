import { createHash } from "node:crypto";
import type { JsonValue } from "@/core/entities/wilkerstat/types";
import { AppError } from "@/core/errors/app-error";
import { POLYGON_LAYERS } from "@/core/services/wilkerstat/datasets";
import { parseVersionCode } from "@/core/services/wilkerstat/version-code";
import type { ImportPolygonPackageInput } from "@/core/use-cases/wilkerstat/polygon-package";
import { WilkerstatPolygonParser } from "./polygon-parser";

export type PolygonUpload = Partial<Record<string, {
  buffer: Buffer;
  originalname: string;
  mimetype?: string;
}>>;

export function parsePolygonUpload(
  versionCode: string,
  scopeCode: string,
  files: PolygonUpload,
  importedById: string,
): ImportPolygonPackageInput {
  const version = parseVersionCode(versionCode);
  const parser = new WilkerstatPolygonParser();
  const layers = [];
  const sourceFiles = [];
  for (const spec of POLYGON_LAYERS) {
    const file = files[spec.field];
    if (!file?.buffer.length) {
      if (spec.required) {
        throw new AppError("VALIDATION", `File "${spec.field}" (${spec.label}) wajib diunggah`);
      }
      continue;
    }
    layers.push(parser.parse(file.buffer, spec, version, scopeCode));
    sourceFiles.push({
      originalName: file.originalname,
      mimeType: file.mimetype ?? "application/geo+json",
      byteSize: file.buffer.length,
      sha256: createHash("sha256").update(file.buffer).digest("hex"),
      bytes: new Uint8Array(file.buffer),
    });
  }

  const features = layers.flatMap((layer) => layer.features.map((feature) => ({
    layer: layer.layer,
    code: feature.code,
    properties: feature.props,
    geometry: feature.geometry as unknown as JsonValue,
  })));
  const layerStats = Object.fromEntries(
    layers.map((layer) => [layer.layer, { count: layer.features.length, codeSetHash: layer.codeSetHash }]),
  );
  const hash = createHash("sha256");
  for (const layer of [...layers].sort((left, right) => left.layer.localeCompare(right.layer))) {
    hash.update(`${layer.layer}:${layer.codeSetHash}\n`);
  }
  return {
    versionCode,
    scopeCode,
    importedById,
    features,
    rowCount: features.length,
    codeSetHash: hash.digest("hex"),
    stats: { featureCount: features.length, layers: layerStats },
    sourceFiles,
  };
}
