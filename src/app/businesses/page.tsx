"use client";

import { BusinessList } from "@/components/businesses/BusinessList";
import { useLiveQuery } from "dexie-react-hooks";
import { db, Business } from "@/lib/db";
import { useEffect, useState } from "react";

// Extended Business type with sync status
export type BusinessWithSyncStatus = Business & {
    syncStatus: "synced" | "local" | "database";
};

export default function BusinessesPage() {
    const localBusinesses = useLiveQuery(() => db.businesses.toArray().then(items => items.reverse()), []);
    const [serverBusinesses, setServerBusinesses] = useState<any[]>([]);
    const [mergedBusinesses, setMergedBusinesses] = useState<BusinessWithSyncStatus[]>([]);
    const [isLoadingServer, setIsLoadingServer] = useState(true);

    // Fetch server data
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

    useEffect(() => {
        fetchServerBusinesses();
    }, []);

    // Merge local and server data
    useEffect(() => {
        if (!localBusinesses) return;

        const merged: BusinessWithSyncStatus[] = [];
        const processedServerIds = new Set<string>();

        // Process local businesses
        localBusinesses.forEach(localBusiness => {
            if (localBusiness.isSynced && localBusiness.serverId) {
                // Find matching server business
                const serverBusiness = serverBusinesses.find(sb => sb.id === localBusiness.serverId);
                if (serverBusiness) {
                    processedServerIds.add(serverBusiness.id);
                    merged.push({
                        ...localBusiness,
                        syncStatus: "synced"
                    });
                } else {
                    // Synced but not found on server (edge case)
                    merged.push({
                        ...localBusiness,
                        syncStatus: "local"
                    });
                }
            } else {
                // Not synced, local only
                merged.push({
                    ...localBusiness,
                    syncStatus: "local"
                });
            }
        });

        // Add server-only businesses (not in local IndexedDB)
        serverBusinesses.forEach(serverBusiness => {
            if (!processedServerIds.has(serverBusiness.id)) {
                // Convert server business to local format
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
                    photo: "", // No local photo
                    photoUrl: serverBusiness.photoUrl,
                    slsCode: serverBusiness.slsCode,
                    createdAt: new Date(serverBusiness.createdAt),
                    syncedAt: serverBusiness.syncedAt ? new Date(serverBusiness.syncedAt) : undefined,
                    isSynced: true,
                    syncStatus: "database"
                });
            }
        });

        setMergedBusinesses(merged);
    }, [localBusinesses, serverBusinesses]);

    const handleDelete = async (business: BusinessWithSyncStatus) => {
        console.log("🗑️  DELETE OPERATION START");
        console.log("   Business:", {
            localId: business.id,
            serverId: business.serverId,
            name: business.name,
            syncStatus: business.syncStatus,
        });

        // Server-only business (database status)
        if (business.syncStatus === "database" && business.serverId) {
            console.log("   🌐 Server-only business, deleting from server...");
            const response = await fetch(`/api/businesses/${business.serverId}`, {
                method: "DELETE",
            });

            if (!response.ok) {
                const error = await response.json();
                console.error("   ❌ API DELETE failed:", error);
                throw new Error(error.error || "Gagal menghapus dari server");
            }
            console.log("   ✅ Deleted from server successfully");
            console.log("🗑️  DELETE OPERATION COMPLETE\n");
            return;
        }

        // Local or synced business
        if (!business.id) {
            console.error("   ❌ No local ID found");
            throw new Error("Business ID tidak ditemukan");
        }

        // If synced with server, delete from server first
        if (business.isSynced && business.serverId) {
            console.log("   ✅ Synced business, deleting from server first...");
            const response = await fetch(`/api/businesses/${business.serverId}`, {
                method: "DELETE",
            });

            if (!response.ok) {
                const error = await response.json();
                console.error("   ❌ API DELETE failed:", error);
                throw new Error(error.error || "Gagal menghapus dari server");
            }
            console.log("   ✅ Deleted from server successfully");
        }

        // Delete from local IndexedDB
        console.log("   🔄 Deleting from IndexedDB...");
        await db.businesses.delete(business.id);
        console.log("   ✅ Deleted from IndexedDB");
        console.log("🗑️  DELETE OPERATION COMPLETE\n");
    };

    const handleUpdate = async (business: BusinessWithSyncStatus, data: Record<string, unknown>) => {
        console.log("✏️  UPDATE OPERATION START");
        console.log("   Business:", {
            localId: business.id,
            serverId: business.serverId,
            syncStatus: business.syncStatus,
        });

        // Server-only business (database status)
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
            console.log("   ✅ Updated on server successfully");
            console.log("✏️  UPDATE OPERATION COMPLETE\n");
            return;
        }

        // Local or synced business
        if (!business.id) {
            throw new Error("Business ID tidak ditemukan");
        }

        // If synced with server, update on server first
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
            console.log("   ✅ Updated on server successfully");
        }

        // Update in local IndexedDB
        console.log("   🔄 Updating in IndexedDB...");
        await db.businesses.update(business.id, data);
        console.log("   ✅ Updated in IndexedDB");
        console.log("✏️  UPDATE OPERATION COMPLETE\n");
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
