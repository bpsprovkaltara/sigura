"use client";

/**
 * BusinessList Component
 *
 * Menampilkan daftar usaha dalam bentuk tabel dengan fitur:
 * - Pencarian berdasarkan nama, pemilik, atau alamat
 * - Edit data usaha melalui dialog
 * - Hapus data usaha
 *
 * @component
 * @example
 * <BusinessList
 *   data={businesses}
 *   onDelete={handleDelete}
 *   onUpdate={handleUpdate}
 * />
 */

import { useState } from "react";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Edit, Trash2, MoreHorizontal, Search, Cloud, HardDrive, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Business } from "@/lib/db";
import { BusinessWithSyncStatus } from "@/app/businesses/page";
import { EditBusinessForm } from "./EditBusinessForm";

/** Props untuk BusinessList component */
interface BusinessListProps {
    /** Array data usaha yang akan ditampilkan */
    data: BusinessWithSyncStatus[];
    /** Callback saat tombol hapus ditekan */
    onDelete: (business: BusinessWithSyncStatus) => void;
    /** Callback saat data usaha diupdate */
    onUpdate: (business: BusinessWithSyncStatus, data: Record<string, unknown>) => Promise<void>;
    /** Callback after successful deletion for refreshing data */
    onDeleteSuccess?: () => void;
}

/**
 * Menampilkan status usaha dengan badge berwarna
 *
 * @param status - Status usaha (ACTIVE/INACTIVE/CLOSED)
 */
function StatusBadge({ status }: { status: string | undefined }) {
    const isActive = status === "ACTIVE";

    return (
        <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${isActive
                ? "bg-accent/20 text-primary-foreground border-accent"
                : "bg-red-50 text-red-600 border-red-100"
                }`}
        >
            <span
                className={`w-1.5 h-1.5 rounded-full ${isActive ? "bg-primary" : "bg-red-500"
                    }`}
            />
            {isActive ? "Aktif" : "Tutup"}
        </span>
    );
}

/**
 * Display sync status badge
 */
function SyncStatusBadge({ status }: { status: "synced" | "local" | "database" }) {
    const configs = {
        synced: {
            label: "Tersinkron",
            icon: CheckCircle2,
            className: "bg-green-50 text-green-700 border-green-200"
        },
        local: {
            label: "Lokal",
            icon: HardDrive,
            className: "bg-orange-50 text-orange-700 border-orange-200"
        },
        database: {
            label: "Database",
            icon: Cloud,
            className: "bg-blue-50 text-blue-700 border-blue-200"
        }
    };

    const config = configs[status];
    const Icon = config.icon;

    return (
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${config.className}`}>
            <Icon className="w-3 h-3" />
            {config.label}
        </span>
    );
}

export function BusinessList({ data, onDelete, onUpdate, onDeleteSuccess }: BusinessListProps) {
    const [searchTerm, setSearchTerm] = useState("");
    const [editingBusiness, setEditingBusiness] = useState<BusinessWithSyncStatus | null>(null);
    const [isEditOpen, setIsEditOpen] = useState(false);

    /**
     * Filter data berdasarkan search term
     * Mencari di: nama usaha, nama pemilik, alamat
     */
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    /**
     * Filter data based on search term
     */
    const filteredData = data.filter(
        (item) =>
            item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (item.ownerName || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
            item.address.toLowerCase().includes(searchTerm.toLowerCase())
    );

    /**
     * Pagination Logic
     */
    const totalPages = Math.ceil(filteredData.length / itemsPerPage);
    const paginatedData = filteredData.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    );

    const handlePreviousPage = () => {
        if (currentPage > 1) setCurrentPage(currentPage - 1);
    };

    const handleNextPage = () => {
        if (currentPage < totalPages) setCurrentPage(currentPage + 1);
    };

    /**
     * Handler to open edit sheet
     */
    const handleEdit = (business: BusinessWithSyncStatus) => {
        setEditingBusiness(business);
        setIsEditOpen(true);
    };

    /**
     * Handler to save changes
     */
    const handleSaveEdit = async (formData: Record<string, unknown>) => {
        if (editingBusiness) {
            try {
                await onUpdate(editingBusiness, formData);
                toast.success("Perubahan Disimpan", {
                    description: "Data usaha berhasil diperbarui.",
                });
                setIsEditOpen(false);
                setEditingBusiness(null);
            } catch (error) {
                console.error("Update failed:", error);
                toast.error("Gagal Menyimpan", {
                    description: "Terjadi kesalahan saat menyimpan perubahan."
                });
            }
        }
    };

    return (
        <div className="space-y-4">
            {/* Search Input */}
            <div className="flex items-center gap-4">
                <div className="relative flex-1 max-w-sm">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                    <Input
                        placeholder="Cari usaha, pemilik, atau alamat..."
                        value={searchTerm}
                        onChange={(e) => {
                            setSearchTerm(e.target.value);
                            setCurrentPage(1); // Reset to page 1 on search
                        }}
                        className="pl-10 rounded-full border-slate-200"
                    />
                </div>
            </div>

            {/* Data Table */}
            <div className="rounded-2xl border border-slate-100 overflow-hidden shadow-sm bg-white">
                <Table>
                    <TableHeader className="bg-slate-50">
                        <TableRow>
                            <TableHead className="font-semibold text-slate-600">Nama Usaha</TableHead>
                            <TableHead className="font-semibold text-slate-600">Pemilik</TableHead>
                            <TableHead className="font-semibold text-slate-600">Kategori</TableHead>
                            <TableHead className="font-semibold text-slate-600">Status Sync</TableHead>
                            <TableHead className="text-right font-semibold text-slate-600">Aksi</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {paginatedData.length === 0 ? (
                            <TableRow key="empty-row">
                                <TableCell colSpan={5} className="h-24 text-center text-slate-500">
                                    Tidak ada data usaha ditemukan.
                                </TableCell>
                            </TableRow>
                        ) : (
                            paginatedData.map((business) => (
                                <TableRow
                                    key={business.id ?? `server-${business.serverId}`}
                                    className="hover:bg-slate-50/50 transition-colors cursor-pointer"
                                    onClick={() => handleEdit(business)}
                                >
                                    <TableCell className="font-medium">
                                        <div className="flex flex-col">
                                            <span className="text-primary">{business.name}</span>
                                            <span className="text-xs text-slate-400 font-normal">
                                                {business.kbli}
                                            </span>
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-slate-600">{business.ownerName}</TableCell>
                                    <TableCell>
                                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
                                            {business.category || "-"}
                                        </span>
                                    </TableCell>
                                    <TableCell>
                                        <SyncStatusBadge status={business.syncStatus} />
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex items-center justify-end gap-2">
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleEdit(business);
                                                }}
                                                className="h-8 w-8 text-slate-500 hover:text-primary hover:bg-orange-50"
                                            >
                                                <Edit className="h-4 w-4" />
                                            </Button>

                                            <AlertDialog>
                                                <AlertDialogTrigger asChild onClick={(e) => e.stopPropagation()}>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8 text-slate-500 hover:text-red-600 hover:bg-red-50"
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                </AlertDialogTrigger>
                                                <AlertDialogContent
                                                    className="rounded-2xl border-l-4 border-l-red-500 bg-white"
                                                    onClick={(e) => e.stopPropagation()}
                                                >
                                                    <AlertDialogHeader>
                                                        <div className="flex items-center gap-3 mb-2">
                                                            <div className="p-2 bg-red-100 rounded-full">
                                                                <Trash2 className="w-6 h-6 text-red-600" />
                                                            </div>
                                                            <AlertDialogTitle className="text-xl text-red-600">Hapus Data Usaha?</AlertDialogTitle>
                                                        </div>
                                                        <AlertDialogDescription className="text-slate-600 text-base">
                                                            Anda akan menghapus data usaha <strong>{business.name}</strong> secara permanen.
                                                            <br />
                                                            <span className="text-sm text-red-500 mt-2 block bg-red-50 p-2 rounded-lg border border-red-100">
                                                                ⚠️ Tindakan ini tidak dapat dibatalkan!
                                                            </span>
                                                        </AlertDialogDescription>
                                                    </AlertDialogHeader>
                                                    <AlertDialogFooter className="mt-4 gap-2">
                                                        <AlertDialogCancel className="rounded-full h-11 border-slate-200 hover:bg-slate-50 flex-1">
                                                            Batal
                                                        </AlertDialogCancel>
                                                        <AlertDialogAction
                                                            onClick={async (e: React.MouseEvent) => {
                                                                e.stopPropagation();
                                                                try {
                                                                    await onDelete(business);
                                                                    // Close edit form if it's open for this business
                                                                    if (editingBusiness?.id === business.id ||
                                                                        editingBusiness?.serverId === business.serverId) {
                                                                        setIsEditOpen(false);
                                                                        setEditingBusiness(null);
                                                                    }
                                                                    toast.success("Data Berhasil Dihapus", {
                                                                        description: "Data usaha telah dihapus dari penyimpanan.",
                                                                        icon: <Trash2 className="w-5 h-5 text-red-500" />,
                                                                    });
                                                                    // Trigger refresh
                                                                    onDeleteSuccess?.();
                                                                } catch (error) {
                                                                    console.error("Delete failed:", error);
                                                                    toast.error("Gagal Menghapus", {
                                                                        description: "Terjadi kesalahan saat menghapus data."
                                                                    });
                                                                }
                                                            }}
                                                            className="bg-red-600 hover:bg-red-700 rounded-full h-11 flex-1 font-bold shadow-lg shadow-red-200"
                                                        >
                                                            Ya, Hapus
                                                        </AlertDialogAction>
                                                    </AlertDialogFooter>
                                                </AlertDialogContent>
                                            </AlertDialog>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>

                {/* Pagination Controls */}
                <div className="flex items-center justify-between px-4 py-4 border-t border-slate-100 bg-slate-50/50">
                    <div className="text-xs text-slate-500">
                        Menampilkan {paginatedData.length > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0} - {Math.min(currentPage * itemsPerPage, filteredData.length)} dari {filteredData.length} data
                    </div>
                    <div className="flex gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handlePreviousPage}
                            disabled={currentPage === 1}
                            className="h-8 text-xs"
                        >
                            Sebelumnya
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handleNextPage}
                            disabled={currentPage === totalPages || totalPages === 0}
                            className="h-8 text-xs"
                        >
                            Selanjutnya
                        </Button>
                    </div>
                </div>
            </div>

            {/* Edit Sheet (No Dialog Wrapper) */}
            {editingBusiness && (
                <EditBusinessForm
                    open={isEditOpen}
                    onOpenChange={setIsEditOpen}
                    initialData={editingBusiness}
                    onSubmit={(values) => handleSaveEdit(values as any)} // Cast safely as types align
                />
            )}
        </div>
    );
}
