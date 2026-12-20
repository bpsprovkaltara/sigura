import type { ThematicCommitMapping, ThematicDatasetUpdate } from "@/core/entities/thematic";
import { buildThematicTemplate } from "@/core/use-cases/thematic/build-thematic-template";
import { commitThematicImport } from "@/core/use-cases/thematic/commit-import";
import { deleteThematicDataset } from "@/core/use-cases/thematic/delete-dataset";
import { dryRunThematicImport } from "@/core/use-cases/thematic/dry-run-import";
import { getDatasetChoropleth } from "@/core/use-cases/thematic/get-dataset-choropleth";
import { getDatasetRows } from "@/core/use-cases/thematic/get-dataset-rows";
import { getMasterChoropleth } from "@/core/use-cases/thematic/get-master-choropleth";
import { listDatasets } from "@/core/use-cases/thematic/list-datasets";
import { listMasterColumns } from "@/core/use-cases/thematic/list-master-columns";
import { updateThematicDataset } from "@/core/use-cases/thematic/update-dataset";
import { gisPrisma } from "@/infrastructure/database/gis-prisma";
import { PrismaThematicRepository } from "@/infrastructure/database/repositories/thematic/prisma-thematic-repository";
import { thematicImportStore } from "@/infrastructure/import/thematic/dry-run-store";
import { parseThematicSpreadsheet } from "@/infrastructure/import/thematic/parse-spreadsheet";
import { TEMPLATE_CONTENT_TYPE, renderTemplateWorkbook } from "@/infrastructure/import/thematic/template-workbook";

/** Use case tematik GIS; memakai client GIS (pool kecil, URL direct) alih-alih pool web. */
export function thematic() {
  const repository = new PrismaThematicRepository(gisPrisma());
  return {
    listDatasets: (input: Parameters<typeof listDatasets>[1]) => listDatasets(repository, input),
    datasetRows: (input: Parameters<typeof getDatasetRows>[1]) => getDatasetRows(repository, input),
    datasetChoropleth: (input: Parameters<typeof getDatasetChoropleth>[1]) =>
      getDatasetChoropleth(repository, input),
    masterColumns: listMasterColumns,
    masterChoropleth: (input: Parameters<typeof getMasterChoropleth>[1]) =>
      getMasterChoropleth(repository, input),
    /** Baris template dari use case, lalu render xlsx di infrastructure → siap dikirim sebagai unduhan. */
    buildTemplate: async (input: Parameters<typeof buildThematicTemplate>[1]) => {
      const { filename, rows } = await buildThematicTemplate(repository, input);
      return { filename, contentType: TEMPLATE_CONTENT_TYPE, buffer: renderTemplateWorkbook(rows) };
    },
    dryRun: async (file: Buffer, versionCode: string) => {
      const rows = parseThematicSpreadsheet(file);
      return dryRunThematicImport(repository, thematicImportStore, { versionCode, rows });
    },
    commit: (importId: string, mapping: ThematicCommitMapping, createdById: string) =>
      commitThematicImport(repository, thematicImportStore, { importId, mapping, createdById }),
    updateDataset: (id: string, body: ThematicDatasetUpdate) => updateThematicDataset(repository, { id, body }),
    deleteDataset: (id: string) => deleteThematicDataset(repository, id),
  };
}
