import type {
    GeoJsonFeatureCollection,
    JsonObject,
    JsonValue,
    ProjectedWilkerstatArea,
    WilkerstatDataset,
    WilkerstatPolygonLayer,
} from "@/core/entities/wilkerstat/types";
import type { BatchFacts } from "@/core/services/wilkerstat/evaluate-readiness";

export type WilkerstatVersionStatus = "DRAFT" | "ACTIVE" | "ARCHIVED" | "CANCELLED";

export interface WilkerstatVersion {
    id: string;
    code: string;
    year: number;
    semester: number;
    status: WilkerstatVersionStatus;
    legacy: boolean;
    importedAt: Date | null;
}

export interface NewWilkerstatVersion {
    code: string;
    year: number;
    semester: number;
}

/** Opaque transaction context owned and implemented only by the persistence adapter. */
export interface WilkerstatTransaction {
    readonly __wilkerstatTransaction?: never;
}

export interface BatchSlot {
    versionId: string;
    dataset: WilkerstatDataset;
    scopeCode: string;
}

export interface PolygonSlot {
    versionCode: string;
    scopeCode: string;
}

export interface ImportBatch extends BatchSlot {
    id: string;
    rowCount: number;
    codeSetHash: string;
    stats: JsonObject;
    importedAt: Date;
    supersededAt: Date | null;
    files?: SourceFileMetadata[];
}

export interface SourceFileMetadata {
    id: string;
    originalName: string;
    byteSize: number;
    sha256: string;
}

export interface SourceFile extends SourceFileMetadata {
    bytes: Uint8Array | null;
    mimeType: string;
    fileName: string;
}

export interface NewSourceFile {
    originalName: string;
    mimeType: string;
    byteSize: number;
    sha256: string;
    bytes: Uint8Array;
}

export interface NewMasterBatch extends BatchSlot {
    importedById: string;
    rowCount: number;
    codeSetHash: string;
    stats: JsonObject;
    sourceFile: NewSourceFile;
}

export interface NewPolygonBatch extends Omit<NewMasterBatch, "dataset" | "sourceFile"> {
    dataset: "POLYGON";
    sourceFiles: NewSourceFile[];
}

export interface MasterRow {
    code: string;
    kdkab: string;
    kdkec: string;
    kddesa: string;
    name: string;
    data: JsonObject;
}

export interface MasterRowQuery {
    versionCode: string;
    dataset: WilkerstatDataset;
    page: number;
    pageSize: number;
    q?: string;
    kdkab?: string;
    kdkec?: string;
    kddesa?: string;
}

export interface MasterRowsPage {
    batchId: string;
    dataset: WilkerstatDataset;
    page: number;
    pageSize: number;
    total: number;
    rows: MasterRow[];
}

export interface PolygonFeature {
    layer: WilkerstatPolygonLayer;
    code: string;
    properties: JsonObject;
    geometry: JsonValue;
}

export interface PolygonPreviewQuery {
    versionCode: string;
    scopeCode: string;
    layer: WilkerstatPolygonLayer;
}

export interface MaterializeAreasInput {
    versionId: string;
    areas: ProjectedWilkerstatArea[];
}

export interface CorrespondenceInput {
    versionId: string;
    versionCode: string;
    fromVersionId: string;
}

export interface WilkerstatRepository {
    transaction<T>(work: (tx: WilkerstatTransaction) => Promise<T>): Promise<T>;
    tryAcquireLock(tx: WilkerstatTransaction): Promise<boolean>;
    findVersionByCode(code: string, tx?: WilkerstatTransaction): Promise<WilkerstatVersion | null>;
    findOpenDraft(tx?: WilkerstatTransaction): Promise<WilkerstatVersion | null>;
    listVersions(): Promise<WilkerstatVersion[]>;
    createVersion(input: NewWilkerstatVersion): Promise<WilkerstatVersion>;
    cancelVersion(versionId: string, tx: WilkerstatTransaction): Promise<WilkerstatVersion>;
    findCurrentBatch(input: BatchSlot, tx?: WilkerstatTransaction): Promise<ImportBatch | null>;
    supersedeCurrentBatch(input: BatchSlot, tx: WilkerstatTransaction): Promise<void>;
    createMasterBatch(input: NewMasterBatch, tx: WilkerstatTransaction): Promise<ImportBatch>;
    createPolygonBatch(input: NewPolygonBatch, tx: WilkerstatTransaction): Promise<ImportBatch>;
    listMasterRows(input: MasterRowQuery): Promise<MasterRowsPage>;
    listBatches(input: BatchSlot): Promise<ImportBatch[]>;
    findSourceFile(batchId: string, fileId: string): Promise<SourceFile | null>;
    saveMasterRows(batchId: string, rows: MasterRow[], tx: WilkerstatTransaction): Promise<void>;
    savePolygonFeatures(batchId: string, rows: PolygonFeature[], tx: WilkerstatTransaction): Promise<void>;
    countPolygonOverlaps(
        batchId: string,
        tx: WilkerstatTransaction
    ): Promise<Array<{ layer: WilkerstatPolygonLayer; pairs: number }>>;
    replaceBatchStats(batchId: string, stats: JsonObject, tx: WilkerstatTransaction): Promise<void>;
    listCurrentMasterRows(
        versionId: string,
        dataset: WilkerstatDataset,
        tx: WilkerstatTransaction
    ): Promise<Array<{ code: string; name: string; data: JsonObject }>>;
    finalizeProvince(versionId: string, tx: WilkerstatTransaction): Promise<void>;
    assertSnapshotUsable(
        versionId: string,
        code: string,
        legacy: boolean,
        tx: WilkerstatTransaction
    ): Promise<void>;
    polygonStatus(input: PolygonSlot): Promise<ImportBatch | null>;
    polygonPreview(input: PolygonPreviewQuery): Promise<GeoJsonFeatureCollection>;
    listReadinessBatches(versionId: string): Promise<BatchFacts[]>;
    materializeAreas(input: MaterializeAreasInput, tx: WilkerstatTransaction): Promise<Record<string, number>>;
    writeCorrespondences(input: CorrespondenceInput, tx: WilkerstatTransaction): Promise<number>;
    activateVersion(versionId: string, tx: WilkerstatTransaction): Promise<void>;
    restoreActiveVersion(versionId: string, tx: WilkerstatTransaction): Promise<void>;
    archiveActiveVersion(tx: WilkerstatTransaction): Promise<WilkerstatVersion | null>;
}
