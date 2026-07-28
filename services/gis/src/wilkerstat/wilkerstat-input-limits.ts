import { BadRequestException } from "@nestjs/common";
import { GeoJsonGeometry } from "./wilkerstat.types";

export const MAX_IMPORT_FILE_BYTES = 20 * 1024 * 1024;
/** Satu paket polygon per kabupaten: Sub-SLS + BS 2020 + BS 2010 opsional. */
export const MAX_PACKAGE_TOTAL_BYTES = 50 * 1024 * 1024;
export const MAX_GEOJSON_FEATURES = 20_000;
export const MAX_XLSX_ROWS = 50_000;
export const MAX_COORDINATE_POSITIONS_PER_FEATURE = 250_000;
export const MAX_COORDINATE_POSITIONS_PER_FILE = 1_000_000;

const MAX_ARCHIVE_ENTRIES = 1_000;
const MAX_ARCHIVE_UNCOMPRESSED_BYTES = 128 * 1024 * 1024;
const MAX_ARCHIVE_ENTRY_BYTES = 64 * 1024 * 1024;
const MAX_COMPRESSION_RATIO = 200;
const END_OF_CENTRAL_DIRECTORY = 0x06054b50;
const CENTRAL_DIRECTORY_ENTRY = 0x02014b50;

export function assertPackageBufferLimits(files: Record<string, Buffer | undefined>): void {
    const entries = Object.entries(files).filter(
        (entry): entry is [string, Buffer] => Buffer.isBuffer(entry[1])
    );
    for (const [label, buffer] of entries) {
        if (buffer.length > MAX_IMPORT_FILE_BYTES) {
            throw new BadRequestException(`File "${label}" melebihi batas 20MB`);
        }
    }
    const totalBytes = entries.reduce((total, [, buffer]) => total + buffer.length, 0);
    if (totalBytes > MAX_PACKAGE_TOTAL_BYTES) {
        throw new BadRequestException("Total ukuran paket melebihi 50MB");
    }
}

export function assertSpreadsheetArchiveLimits(buffer: Buffer, label: string): void {
    if (buffer.length < 4 || buffer.readUInt32LE(0) !== 0x04034b50) {
        return;
    }

    const eocdOffset = findEndOfCentralDirectory(buffer);
    if (eocdOffset < 0) {
        throw invalidArchive(label);
    }
    const entryCount = buffer.readUInt16LE(eocdOffset + 10);
    const directorySize = buffer.readUInt32LE(eocdOffset + 12);
    const directoryOffset = buffer.readUInt32LE(eocdOffset + 16);
    if (entryCount === 0xffff || directorySize === 0xffffffff || directoryOffset === 0xffffffff) {
        throw new BadRequestException(`File "${label}" memakai ZIP64 yang tidak didukung`);
    }
    if (entryCount > MAX_ARCHIVE_ENTRIES || directoryOffset + directorySize > eocdOffset) {
        throw invalidArchive(label);
    }

    inspectCentralDirectory(buffer, label, directoryOffset, directorySize, entryCount);
}

export function countGeometryPositions(
    geometry: GeoJsonGeometry,
    label: string,
    code: string
): number {
    const polygons: unknown[] =
        geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
    if (polygons.length === 0) {
        throw invalidCoordinates(label, code);
    }

    let positions = 0;
    for (const polygonValue of polygons) {
        if (!Array.isArray(polygonValue) || polygonValue.length === 0) {
            throw invalidCoordinates(label, code);
        }
        for (const ringValue of polygonValue) {
            positions += validateRing(ringValue, label, code);
            if (positions > MAX_COORDINATE_POSITIONS_PER_FEATURE) {
                throw new BadRequestException(
                    `Geometri "${code}" di "${label}" melebihi batas kompleksitas`
                );
            }
        }
    }
    return positions;
}

function findEndOfCentralDirectory(buffer: Buffer): number {
    const minimumOffset = Math.max(0, buffer.length - 65_557);
    for (let offset = buffer.length - 22; offset >= minimumOffset; offset -= 1) {
        if (buffer.readUInt32LE(offset) === END_OF_CENTRAL_DIRECTORY) {
            return offset;
        }
    }
    return -1;
}

function inspectCentralDirectory(
    buffer: Buffer,
    label: string,
    offset: number,
    size: number,
    expectedEntries: number
): void {
    const end = offset + size;
    let cursor = offset;
    let entries = 0;
    let totalUncompressed = 0;
    while (cursor < end && entries < expectedEntries) {
        if (cursor + 46 > end || buffer.readUInt32LE(cursor) !== CENTRAL_DIRECTORY_ENTRY) {
            throw invalidArchive(label);
        }
        const flags = buffer.readUInt16LE(cursor + 8);
        const compressedSize = buffer.readUInt32LE(cursor + 20);
        const uncompressedSize = buffer.readUInt32LE(cursor + 24);
        const nameLength = buffer.readUInt16LE(cursor + 28);
        const extraLength = buffer.readUInt16LE(cursor + 30);
        const commentLength = buffer.readUInt16LE(cursor + 32);
        assertArchiveEntrySafe(label, flags, compressedSize, uncompressedSize);
        totalUncompressed += uncompressedSize;
        if (totalUncompressed > MAX_ARCHIVE_UNCOMPRESSED_BYTES) {
            throw new BadRequestException(`File "${label}" memiliki isi terkompresi terlalu besar`);
        }
        cursor += 46 + nameLength + extraLength + commentLength;
        entries += 1;
    }
    if (entries !== expectedEntries || cursor !== end) {
        throw invalidArchive(label);
    }
}

function assertArchiveEntrySafe(
    label: string,
    flags: number,
    compressedSize: number,
    uncompressedSize: number
): void {
    const ratio = compressedSize === 0 ? Number.POSITIVE_INFINITY : uncompressedSize / compressedSize;
    if (
        (flags & 1) !== 0 ||
        uncompressedSize === 0xffffffff ||
        compressedSize === 0xffffffff ||
        uncompressedSize > MAX_ARCHIVE_ENTRY_BYTES ||
        (uncompressedSize > 0 && ratio > MAX_COMPRESSION_RATIO)
    ) {
        throw new BadRequestException(`File spreadsheet memiliki arsip berisiko: "${label}"`);
    }
}

function validateRing(value: unknown, label: string, code: string): number {
    if (!Array.isArray(value) || value.length < 4) {
        throw invalidCoordinates(label, code);
    }
    const positions = value.map((position) => validatePosition(position, label, code));
    const first = positions[0];
    const last = positions[positions.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) {
        throw new BadRequestException(`Ring geometri "${code}" di "${label}" tidak tertutup`);
    }
    return positions.length;
}

function validatePosition(value: unknown, label: string, code: string): [number, number] {
    if (!Array.isArray(value) || value.length < 2) {
        throw invalidCoordinates(label, code);
    }
    const longitude = value[0];
    const latitude = value[1];
    if (
        typeof longitude !== "number" ||
        typeof latitude !== "number" ||
        !Number.isFinite(longitude) ||
        !Number.isFinite(latitude) ||
        longitude < -180 ||
        longitude > 180 ||
        latitude < -90 ||
        latitude > 90
    ) {
        throw invalidCoordinates(label, code);
    }
    return [longitude, latitude];
}

function invalidArchive(label: string): BadRequestException {
    return new BadRequestException(`Struktur arsip spreadsheet "${label}" tidak valid`);
}

function invalidCoordinates(label: string, code: string): BadRequestException {
    return new BadRequestException(`Koordinat geometri "${code}" di "${label}" tidak valid`);
}
