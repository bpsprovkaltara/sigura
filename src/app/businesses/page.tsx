"use client";

import { Header } from "@/components/layout/Header";
import { Sidebar } from "@/components/layout/Sidebar";
import { BusinessList } from "@/components/businesses/BusinessList";
import { useLiveQuery } from "dexie-react-hooks";
import { db, Business } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import Link from "next/link";
import { Dialog, DialogContent, DialogTrigger, DialogTitle, DialogHeader } from "@/components/ui/dialog";
import { BusinessForm } from "@/components/businesses/BusinessForm";
import { useState } from "react";

export default function BusinessesPage() {
    const businesses = useLiveQuery(() => db.businesses.toArray().then(items => items.reverse()), []);
    const [isCreateOpen, setIsCreateOpen] = useState(false);

    const handleDelete = async (id: number) => {
        if (confirm("Apakah Anda yakin ingin menghapus data usaha ini?")) {
            await db.businesses.delete(id);
        }
    };

    const handleUpdate = async (id: number, data: any) => {
        await db.businesses.update(id, data);
    };

    const handleCreate = async (data: any) => {
        await db.businesses.add({
            ...data,
            createdAt: new Date(),
            isSynced: false,
            accuracy: 0 // Default or form value
        });
        setIsCreateOpen(false);
    };

    return (
        <div className="flex h-screen w-full bg-slate-50 overflow-hidden">
            <div className="flex flex-col flex-1 h-full w-full relative overflow-hidden">
                <Header />

                <main className="flex-1 overflow-y-auto p-6 pb-24">
                    <div className="max-w-7xl mx-auto space-y-8">
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                            <div>
                                <h1 className="text-3xl font-bold text-teal-900 tracking-tight">Data Usaha</h1>
                                <p className="text-slate-500 mt-1">
                                    Kelola seluruh data hasil tagging lapangan
                                </p>
                            </div>

                            <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
                                <DialogTrigger asChild>
                                    <Button className="rounded-full bg-teal-900 hover:bg-lime-500 hover:text-teal-900 transition-colors">
                                        <Plus className="h-4 w-4 mr-2" />
                                        Tambah Manual
                                    </Button>
                                </DialogTrigger>
                                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl">
                                    <DialogHeader>
                                        <DialogTitle>Tambah Data Usaha Baru</DialogTitle>
                                    </DialogHeader>
                                    <BusinessForm
                                        onSubmit={handleCreate}
                                        onCancel={() => setIsCreateOpen(false)}
                                    />
                                </DialogContent>
                            </Dialog>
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
