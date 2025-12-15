"use client";

import { Header } from "@/components/layout/Header";
import { Sidebar } from "@/components/layout/Sidebar";
import { BusinessList } from "@/components/businesses/BusinessList";
import { useLiveQuery } from "dexie-react-hooks";
import { db, Business } from "@/lib/db";
import Link from "next/link";

export default function BusinessesPage() {
    const businesses = useLiveQuery(() => db.businesses.toArray().then(items => items.reverse()), []);
    const handleDelete = async (id: number) => {
        if (confirm("Apakah Anda yakin ingin menghapus data usaha ini?")) {
            await db.businesses.delete(id);
        }
    };

    const handleUpdate = async (id: number, data: any) => {
        await db.businesses.update(id, data);
    };

    return (
        <div className="flex h-screen w-full bg-slate-50 overflow-hidden">
            <div className="flex flex-col flex-1 h-full w-full relative overflow-hidden">
                <Header />

                <main className="flex-1 overflow-y-auto p-6 pb-24">
                    <div className="max-w-7xl mx-auto space-y-8">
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
                </main>
            </div>

            <Sidebar />
        </div>
    );
}
