import { Prisma } from "@prisma/client";

export const WILKERSTAT_TRANSACTION_OPTIONS = {
    maxWait: 10_000,
    timeout: 15 * 60_000,
} as const;

export async function tryAcquireWilkerstatLock(tx: Prisma.TransactionClient): Promise<boolean> {
    const rows = await tx.$queryRaw<Array<{ locked: boolean }>>`
        SELECT pg_try_advisory_xact_lock(hashtext('sigura:wilkerstat-import')) AS locked`;
    return rows[0]?.locked === true;
}
