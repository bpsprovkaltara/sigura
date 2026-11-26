import { reportReadiness } from "@/core/use-cases/wilkerstat/readiness";
import { releaseVersion, rollbackVersion } from "@/core/use-cases/wilkerstat/release";
import { cancelVersion, createVersion, listVersions } from "@/core/use-cases/wilkerstat/version-lifecycle";
import { gisPrisma } from "@/infrastructure/database/gis-prisma";
import { PrismaWilkerstatRepository } from "@/infrastructure/database/repositories/spatial/prisma-wilkerstat-repository";

/** Lifecycle versi Wilkerstat; client GIS (pool kecil, URL direct) supaya rilis panjang tidak menahan pool web. */
export function wilkerstat() {
  const repository = new PrismaWilkerstatRepository(gisPrisma());
  return {
    listVersions: () => listVersions(repository),
    createVersion: (code: string) => createVersion(repository, code),
    report: (code: string) => reportReadiness(repository, code),
    cancelVersion: (code: string) => cancelVersion(repository, code),
    release: (code: string) => releaseVersion(repository, code),
    rollback: (code: string) => rollbackVersion(repository, code),
  };
}
