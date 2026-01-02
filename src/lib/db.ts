import Dexie, { Table } from "dexie";

// Kategori KBLI 2025 (A-U)
export type Category = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I" | "J" | "K" | "L" | "M" | "N" | "O" | "P" | "Q" | "R" | "S" | "T" | "U";
export type BusinessStatus = "ACTIVE" | "INACTIVE" | "CLOSED";

export interface Business {
    id?: number;
    serverId?: string; // PostgreSQL ID after sync (cuid)
    name: string;
    commercialName?: string;
    ownerName?: string;
    address: string;
    phone?: string;
    whatsapp?: string;
    email?: string;
    website?: string;
    businessActivity: string;
    yearEstablished?: number;
    products?: string;
    nib?: string;
    category?: Category; // Kategori KBLI 2025 (A-U)
    kbli?: string; // Kode KBLI 5 digit
    status?: BusinessStatus;
    latitude: number;
    longitude: number;
    accuracy: number;
    photo: string; // base64 for offline storage (cleared after sync)
    photoUrl?: string; // Server URL after upload
    slsCode?: string; // SLS code auto-detected from coordinates
    createdAt: Date;
    syncedAt?: Date;
    isSynced: boolean;
    userId?: string; // User ID who created this business (populated after sync)
}

export class AppDatabase extends Dexie {
    businesses!: Table<Business>;

    constructor() {
        super("SiguraDB");
        this.version(1).stores({
            businesses: "++id, name, category, status, isSynced, createdAt",
        });
        // Version 2: Add serverId field for tracking synced records
        this.version(2).stores({
            businesses: "++id, serverId, name, category, status, isSynced, createdAt",
        });
        // Version 3: Category now uses KBLI 2025 (A-U) instead of UMK/UMB
        this.version(3).stores({
            businesses: "++id, serverId, name, category, status, isSynced, createdAt",
        });
    }
}

export const db = new AppDatabase();
