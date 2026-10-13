export interface AreaHit {
  areaCode: string;
  areaName: string;
  versionCode: string;
}

/** Opaque transaction context owned and implemented only by the persistence adapter. */
export interface SubmissionGeometryTransaction {
  readonly __submissionGeometryTransaction?: never;
}

export interface SubmissionGeometryRepository {
  findActiveVersion(): Promise<{ id: string; code: string } | null>;
  findContainingSls(
    versionId: string,
    latitude: number,
    longitude: number,
  ): Promise<{ code: string; name: string } | null>;
  writeSubmissionPoint(
    tx: SubmissionGeometryTransaction,
    submissionId: string,
    longitude: number,
    latitude: number,
  ): Promise<void>;
  writeAttachmentPoint(
    tx: SubmissionGeometryTransaction,
    attachmentId: string,
    longitude: number,
    latitude: number,
  ): Promise<void>;
}
