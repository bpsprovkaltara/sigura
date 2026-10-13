import { listAreas } from "@/core/use-cases/areas/list-areas";
import { listAreasPage } from "@/core/use-cases/areas/list-areas-page";
import { getAreaGeojson } from "@/core/use-cases/areas/get-area-geojson";
import { listActiveAreaSnapshot } from "@/core/use-cases/areas/list-active-snapshot";
import { PrismaAreaRepository } from "@/infrastructure/database/repositories/spatial/prisma-area-repository";
import { prisma } from "@/lib/prisma";

const repository = new PrismaAreaRepository(prisma);

export function areas() {
  return {
    list: (input: Parameters<typeof listAreas>[1]) => listAreas(repository, input),
    listPage: (input: Parameters<typeof listAreasPage>[1]) => listAreasPage(repository, input),
    geojson: (input: Parameters<typeof getAreaGeojson>[1]) => getAreaGeojson(repository, input),
    activeSnapshot: () => listActiveAreaSnapshot(repository),
  };
}
