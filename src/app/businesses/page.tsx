"use client";

import { BusinessList } from "@/components/businesses/BusinessList";
import { useLiveQuery } from "dexie-react-hooks";
import { db, Business } from "@/lib/db";
import { useEffect, useState } from "react";

/**
 * Extended Business type that includes synchronization status.
 * This type is used to unify data from local IndexedDB and the remote server.
 */
export type BusinessWithSyncStatus = Business & {
    /**
     * The synchronization status of the business record:
     * - `synced`: Exists in both local DB and Server (and is marked synced locally).
     * - `local`: Exists only in local DB (or is unsynced modifications).
     * - `database`: Exists only on the Server (fetched via API, not yet in local DB).
     */
    syncStatus: "synced" | "local" | "database";
};

/**
 * BusinessesPage Component
 *
 * The main page for managing business data. It implements a "Hybrid Data Strategy":
 * 1. fetches local data from IndexedDB (offline-first).
 * 2. fetches remote data from the API (online-only).
 * 3. Merges them into a unified list, handling duplicates and determining sync status.
 *
 * It also handles the "Delete" and "Update" logic, which differs based on the sync status
 * of the record (e.g., deleting from server vs deleting locally).
 *
 * @page
 */
export default function BusinessesPage() {
    // 1. Live Query to IndexedDB: Automatically updates when local data changes
    const localBusinesses = useLiveQuery(() => db.businesses.toArray().then(items => items.reverse()), []);

    // 2. React State for Server Data and Merged Data
    const [serverBusinesses, setServerBusinesses] = useState<any[]>([]);
    const [mergedBusinesses, setMergedBusinesses] = useState<BusinessWithSyncStatus[]>([]);
    const [isLoadingServer, setIsLoadingServer] = useState(true);

    /**
     * Fetch all businesses from the server API.
     * This is an expensive operation and happens on mount or after actions.
     */
    const fetchServerBusinesses = async () => {
        try {
            setIsLoadingServer(true);
            const response = await fetch("/api/businesses");
            if (response.ok) {
                const data = await response.json();
                setServerBusinesses(data);
            }
        } catch (error) {
            console.error("Error fetching server businesses:", error);
        } finally {
            setIsLoadingServer(false);
        }
    };

    // Initial fetch on mount
    useEffect(() => {
        fetchServerBusinesses();
    }, []);

    /**
     * HYBRID MERGING LOGIC
     *
     * This effect runs whenever `localBusinesses` or `serverBusinesses` change.
     * It combines them into a single list (`mergedBusinesses`), prioritizing local data
     * but enriching it with server status.
     */
    useEffect(() => {
        if (!localBusinesses) return;

        const merged: BusinessWithSyncStatus[] = [];
        const processedServerIds = new Set<string>();

        // Step 1: Process ALL Local Businesses first
        localBusinesses.forEach(localBusiness => {
            if (localBusiness.isSynced && localBusiness.serverId) {
                // If local claims to be synced, check if it really exists on server
                const serverBusiness = serverBusinesses.find(sb => sb.id === localBusiness.serverId);
                if (serverBusiness) {
                    // Match found! It is effectively "Synced".
                    processedServerIds.add(serverBusiness.id);
                    merged.push({
                        ...localBusiness,
                        syncStatus: "synced"
                    });
                } else {
                    // Edge case: Local says synced, but server doesn't have it (maybe deleted on server?)
                    // Treat as "local" so user sees it exists locally.
                    merged.push({
                        ...localBusiness,
                        syncStatus: "local"
                    });
                }
            } else {
                // Not marked synced, so it is purely "Local" (unsynced changes or new item)
                merged.push({
                    ...localBusiness,
                    syncStatus: "local"
                });
            }
        });

        // Step 2: process Server-Only Businesses
        // These are records that exist on the server but are NOT in the user's local DB yet.
        serverBusinesses.forEach(serverBusiness => {
            if (!processedServerIds.has(serverBusiness.id)) {
                // Convert server response format to internal Business format
                // Note: We set `id` (local ID) to undefined/special value since it's not in Dexie.
                merged.push({
                    id: undefined, // No local ID
                    serverId: serverBusiness.id,
                    name: serverBusiness.name,
                    commercialName: serverBusiness.commercialName,
                    ownerName: serverBusiness.ownerName,
                    address: serverBusiness.address,
                    phone: serverBusiness.phone,
                    whatsapp: serverBusiness.whatsapp,
                    email: serverBusiness.email,
                    website: serverBusiness.website,
                    businessActivity: serverBusiness.businessActivity,
                    yearEstablished: serverBusiness.yearEstablished,
                    products: serverBusiness.products,
                    nib: serverBusiness.nib,
                    category: serverBusiness.category,
                    kbli: serverBusiness.kbli,
                    status: serverBusiness.status,
                    latitude: serverBusiness.latitude,
                    longitude: serverBusiness.longitude,
                    accuracy: serverBusiness.accuracy,
                    photo: "", // Server data only has photoUrl, no local blob
                    photoUrl: serverBusiness.photoUrl,
                    slsCode: serverBusiness.slsCode,
                    createdAt: new Date(serverBusiness.createdAt),
                    syncedAt: serverBusiness.syncedAt ? new Date(serverBusiness.syncedAt) : undefined,
                    isSynced: true,
                    syncStatus: "database" // Key indicator that this is server-only
                });
            }
        });

        setMergedBusinesses(merged);
    }, [localBusinesses, serverBusinesses]);

    /**
     * Handles deletion of a business.
     * Logic varies depending on whether the data is Local, Synced, or Server-only.
     *
     * @param business The business object to delete
     */
    const handleDelete = async (business: BusinessWithSyncStatus) => {
        console.log("🗑️  DELETE OPERATION START", business.name);

        // Case 1: Server-only business (exists only in Database)
        // Action: Delete directly from API.
        if (business.syncStatus === "database" && business.serverId) {
            console.log("   🌐 Server-only business, deleting from server...");
            const response = await fetch(`/api/businesses/${business.serverId}`, {
                method: "DELETE",
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || "Gagal menghapus dari server");
            }
            console.log("   ✅ Deleted from server successfully");
            return;
        }

        // Case 2: Local or Synced business (exists in IndexedDB)
        if (!business.id) {
            throw new Error("Business ID tidak ditemukan");
        }

        // Sub-case: If it WAS synced, we must ALSO delete it from the server
        if (business.isSynced && business.serverId) {
            console.log("   ✅ Synced business, deleting from server first...");
            const response = await fetch(`/api/businesses/${business.serverId}`, {
                method: "DELETE",
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || "Gagal menghapus dari server");
            }
        }

        // Final Step: Always delete from Local DB (IndexedDB)
        console.log("   🔄 Deleting from IndexedDB...");
        await db.businesses.delete(business.id);
        console.log("   ✅ Deleted from IndexedDB");
    };

    /**
     * Handles updates to a business.
     * Similar to delete, logic varies by sync status.
     *
     * @param business The original business object
     * @param data The new data fields to update
     */
    const handleUpdate = async (business: BusinessWithSyncStatus, data: Record<string, unknown>) => {
        console.log("✏️  UPDATE OPERATION START", business.name);

        // Case 1: Server-only business
        // Action: Update directly via API.
        if (business.syncStatus === "database" && business.serverId) {
            console.log("   🌐 Server-only business, updating on server...");
            const response = await fetch(`/api/businesses/${business.serverId}`, {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(data),
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || "Gagal memperbarui di server");
            }
            return;
        }

        // Case 2: Local or Synced business
        if (!business.id) {
            throw new Error("Business ID tidak ditemukan");
        }

        // Sub-case: If synced, update Server first
        if (business.isSynced && business.serverId) {
            console.log("   ✅ Synced business, updating on server first...");
            const response = await fetch(`/api/businesses/${business.serverId}`, {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(data),
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || "Gagal memperbarui di server");
            }
        }

        // Final Step: Update Local DB
        console.log("   🔄 Updating in IndexedDB...");
        await db.businesses.update(business.id, data);
        console.log("   ✅ Updated in IndexedDB");
    };

    const isLoading = !localBusinesses || isLoadingServer;

    return (
        <div className="h-full w-full overflow-y-auto max-w-7xl mx-auto space-y-8 p-6 pb-32 md:pb-24">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-primary tracking-tight">Data Usaha</h1>
                    <p className="text-slate-500 mt-1">
                        Kelola seluruh data hasil tagging lapangan
                    </p>
                </div>
            </div>

            {isLoading ? (
                <div className="p-8 text-center text-slate-500">Memuat data...</div>
            ) : (
                <BusinessList
                    data={mergedBusinesses}
                    onDelete={handleDelete}
                    onUpdate={handleUpdate}
                    onDeleteSuccess={fetchServerBusinesses}
                />
            )}
        </div>
    );
}
