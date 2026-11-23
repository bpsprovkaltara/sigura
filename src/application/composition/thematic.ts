import { listDatasets } from "@/core/use-cases/thematic/list-datasets";
import { gisPrisma } from "@/infrastructure/database/gis-prisma";
import { PrismaThematicRepository } from "@/infrastructure/database/repositories/thematic/prisma-thematic-repository";

/** Use case tematik GIS; memakai client GIS (pool kecil, URL direct) alih-alih pool web. */
export function thematic() {
  const repository = new PrismaThematicRepository(gisPrisma());
  return {
    listDatasets: (input: Parameters<typeof listDatasets>[1]) => listDatasets(repository, input),
  };
}
