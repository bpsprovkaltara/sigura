export interface OutboxPolicyRow {
  clientSubmissionId?: string;
  ownerUserId?: string;
  formVersionId?: string;
  projectSlug: string;
  formSlug: string;
  answers: Record<string, unknown>;
  areaVersionCode?: string;
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  syncStatus: "pending" | "error" | "blocked";
}

export type OutboxDecision =
  | { action: "send" }
  | { action: "skip"; code: "OWNER_MISMATCH" | "ALREADY_BLOCKED" }
  | { action: "block"; code: "FORM_VERSION_REQUIRED" | "CLIENT_ID_REQUIRED" | "OWNER_REQUIRED" };

export function classifyOutboxRow(row: OutboxPolicyRow, activeUserId: string): OutboxDecision {
  if (row.syncStatus === "blocked") return { action: "skip", code: "ALREADY_BLOCKED" };
  if (!row.formVersionId) return { action: "block", code: "FORM_VERSION_REQUIRED" };
  if (!row.clientSubmissionId) return { action: "block", code: "CLIENT_ID_REQUIRED" };
  if (!row.ownerUserId) return { action: "block", code: "OWNER_REQUIRED" };
  if (row.ownerUserId !== activeUserId) return { action: "skip", code: "OWNER_MISMATCH" };
  return { action: "send" };
}

export function toSyncPayload(row: OutboxPolicyRow) {
  if (!row.clientSubmissionId || !row.formVersionId) {
    throw new Error("Outbox row belum memiliki identitas sync lengkap");
  }

  return {
    clientSubmissionId: row.clientSubmissionId,
    formVersionId: row.formVersionId,
    projectSlug: row.projectSlug,
    formSlug: row.formSlug,
    answers: row.answers,
    ...(row.areaVersionCode ? { areaVersionCode: row.areaVersionCode } : {}),
    ...(row.latitude != null ? { latitude: row.latitude } : {}),
    ...(row.longitude != null ? { longitude: row.longitude } : {}),
    ...(row.accuracy != null ? { accuracy: row.accuracy } : {}),
  };
}
