"use client";

import { BusinessList } from "@/components/businesses/BusinessList";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";

export default function BusinessesPage() {
    const businesses = useLiveQuery(() => db.businesses.toArray().then(items => items.reverse()), []);

    const handleDelete = async (id: number) => {
        // Get the business to check if it's synced
        const business = await db.businesses.get(id);

        if (business?.serverId) {
            // If synced, delete from server first
            const response = await fetch(`/api/businesses/${business.serverId}`, {
                method: "DELETE",
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || "Gagal menghapus dari server");
            }
        }

        // Delete from local IndexedDB
        await db.businesses.delete(id);
    };

    const handleUpdate = async (id: number, data: Record<string, unknown>) => {
        // Get the business to check if it's synced
        const business = await db.businesses.get(id);

        if (business?.serverId) {
            // If synced, update on server first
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

        // Update in local IndexedDB
        await db.businesses.update(id, data);
    };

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

            {businesses ? (
                <BusinessList
                    data={businesses}
                    onDelete={handleDelete}
                    onUpdate={handleUpdate}
                />
            ) : (
                <div className="p-8 text-center text-slate-500">Memuat data...</div>
            )}
        </div>
    );
}
