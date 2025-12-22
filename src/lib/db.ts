import Dexie, { Table } from "dexie";

export type Category = "UMK" | "UMB";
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
    category?: Category;
    kbli?: string;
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
    }
}

export const db = new AppDatabase();
