"use client";

/**
 * BusinessList Component
 *
 * Menampilkan daftar usaha dalam bentuk tabel dengan fitur:
 * - Pencarian berdasarkan nama, pemilik, atau alamat
 * - Filter berdasarkan Kategori, Status, dan Pengguna
 * - Edit data usaha melalui dialog (Sheet)
 * - Hapus data usaha dengan konfirmasi
 * - Indikator status sinkronisasi
 *
 * @component
 * @example
 * <BusinessList
 *   data={businesses}
 *   onDelete={handleDelete}
 *   onUpdate={handleUpdate}
 * />
 */

import { useState, useMemo } from "react";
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
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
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
import { Edit, Trash2, Search, Cloud, HardDrive, CheckCircle2, Filter, X } from "lucide-react";
import { toast } from "sonner";
import { BusinessWithSyncStatus } from "@/app/businesses/page";
import { EditBusinessForm } from "./EditBusinessForm";

// KBLI Categories
const KBLI_CATEGORIES = [
    { value: "A", label: "A - Pertanian" },
    { value: "B", label: "B - Pertambangan" },
    { value: "C", label: "C - Industri Pengolahan" },
    { value: "D", label: "D - Pengadaan Listrik" },
    { value: "E", label: "E - Air & Limbah" },
    { value: "F", label: "F - Konstruksi" },
    { value: "G", label: "G - Perdagangan" },
    { value: "H", label: "H - Transportasi" },
    { value: "I", label: "I - Akomodasi & Makan" },
    { value: "J", label: "J - Informasi & Komunikasi" },
    { value: "K", label: "K - Keuangan" },
    { value: "L", label: "L - Real Estat" },
    { value: "M", label: "M - Profesional & Ilmiah" },
    { value: "N", label: "N - Penyewaan" },
    { value: "O", label: "O - Administrasi Pemerintahan" },
    { value: "P", label: "P - Pendidikan" },
    { value: "Q", label: "Q - Kesehatan" },
    { value: "R", label: "R - Kesenian & Hiburan" },
    { value: "S", label: "S - Jasa Lainnya" },
    { value: "T", label: "T - Rumah Tangga" },
    { value: "U", label: "U - Badan Internasional" },
];

const STATUS_OPTIONS = [
    { value: "ACTIVE", label: "Aktif" },
    { value: "INACTIVE", label: "Tidak Aktif" },
    { value: "CLOSED", label: "Tutup" },
];

/** Props untuk BusinessList component */
interface BusinessListProps {
    /** Array data usaha yang akan ditampilkan (Local + Server merged) */
    data: BusinessWithSyncStatus[];
    /** Callback saat tombol hapus ditekan */
    onDelete: (business: BusinessWithSyncStatus) => void;
    /** Callback saat data usaha diupdate */
    onUpdate: (business: BusinessWithSyncStatus, data: Record<string, unknown>) => Promise<void>;
    /** Callback setelah berhasil menghapus data (untuk refresh) */
    onDeleteSuccess?: () => void;
}

/**
 * Menampilkan status sinkronisasi data dengan badge.
 * - Tersinkron (Hijau): Data ada di lokal dan server.
 * - Lokal (Orange): Data hanya ada di lokal (belum di-sync).
 * - Database (Biru): Data hanya ada di server (belum di-cache lokal).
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

    // Filter states
    const [categoryFilter, setCategoryFilter] = useState<string>("");
    const [statusFilter, setStatusFilter] = useState<string>("");
    const [userFilter, setUserFilter] = useState<string>("");

    // -- Pagination State --
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    // Extract unique users from data for filter dropdown
    const uniqueUsers = useMemo(() => {
        const userMap = new Map<string, { id: string; name: string; email: string }>();
        data.forEach(item => {
            const user = (item as any).user;
            if (user?.id) {
                userMap.set(user.id, { id: user.id, name: user.name || user.email, email: user.email });
            }
        });
        return Array.from(userMap.values());
    }, [data]);

    // Check if any filter is active
    const hasActiveFilters = categoryFilter || statusFilter || userFilter;

    // Clear all filters
    const clearFilters = () => {
        setCategoryFilter("");
        setStatusFilter("");
        setUserFilter("");
        setCurrentPage(1);
    };

    /**
     * Filter data berdasarkan search term dan filters
     */
    const filteredData = useMemo(() => {
        return data.filter((item) => {
            // Search filter
            const matchesSearch =
                item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                (item.ownerName || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
                item.address.toLowerCase().includes(searchTerm.toLowerCase());

            // Category filter
            const matchesCategory = !categoryFilter || item.category === categoryFilter;

            // Status filter
            const matchesStatus = !statusFilter || item.status === statusFilter;

            // User filter
            const user = (item as any).user;
            const matchesUser = !userFilter || user?.id === userFilter;

            return matchesSearch && matchesCategory && matchesStatus && matchesUser;
        });
    }, [data, searchTerm, categoryFilter, statusFilter, userFilter]);

    // -- Pagination Logic --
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
     * Membuka form edit untuk usaha yang dipilih
     */
    const handleEdit = (business: BusinessWithSyncStatus) => {
        setEditingBusiness(business);
        setIsEditOpen(true);
    };

    /**
     * Menyimpan perubahan dari form edit.
     * Memanggil prop `onUpdate` dan menampilkan notifikasi toast.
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
            {/* Search and Filter Controls */}
            <div className="flex flex-col gap-4">
                {/* Search Input */}
                <div className="flex items-center gap-4">
                    <div className="relative flex-1 max-w-sm">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                        <Input
                            placeholder="Cari usaha, pemilik, atau alamat..."
                            value={searchTerm}
                            onChange={(e) => {
                                setSearchTerm(e.target.value);
                                setCurrentPage(1);
                            }}
                            className="pl-10 rounded-full border-slate-200"
                        />
                    </div>
                </div>

                {/* Filter Dropdowns */}
                <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2 text-sm text-slate-500">
                        <Filter className="h-4 w-4" />
                        <span>Filter:</span>
                    </div>

                    {/* Category Filter */}
                    <Select value={categoryFilter} onValueChange={(v) => { setCategoryFilter(v); setCurrentPage(1); }}>
                        <SelectTrigger className="w-[180px] h-9 text-sm rounded-full border-slate-200">
                            <SelectValue placeholder="Semua Kategori" />
                        </SelectTrigger>
                        <SelectContent>
                            {KBLI_CATEGORIES.map(cat => (
                                <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    {/* Status Filter */}
                    <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setCurrentPage(1); }}>
                        <SelectTrigger className="w-[140px] h-9 text-sm rounded-full border-slate-200">
                            <SelectValue placeholder="Semua Status" />
                        </SelectTrigger>
                        <SelectContent>
                            {STATUS_OPTIONS.map(opt => (
                                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    {/* User Filter */}
                    <Select value={userFilter} onValueChange={(v) => { setUserFilter(v); setCurrentPage(1); }}>
                        <SelectTrigger className="w-[180px] h-9 text-sm rounded-full border-slate-200">
                            <SelectValue placeholder="Semua Pengguna" />
                        </SelectTrigger>
                        <SelectContent>
                            {uniqueUsers.map(user => (
                                <SelectItem key={user.id} value={user.id}>{user.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    {/* Clear Filters Button */}
                    {hasActiveFilters && (
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={clearFilters}
                            className="h-9 px-3 text-sm text-slate-500 hover:text-red-600"
                        >
                            <X className="h-4 w-4 mr-1" />
                            Hapus Filter
                        </Button>
                    )}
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
                            <TableHead className="font-semibold text-slate-600">Pengguna</TableHead>
                            <TableHead className="font-semibold text-slate-600">Status Sync</TableHead>
                            <TableHead className="text-right font-semibold text-slate-600">Aksi</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {paginatedData.length === 0 ? (
                            <TableRow key="empty-row">
                                <TableCell colSpan={6} className="h-24 text-center text-slate-500">
                                    Tidak ada data usaha ditemukan.
                                </TableCell>
                            </TableRow>
                        ) : (
                            paginatedData.map((business) => {
                                const user = (business as any).user;
                                return (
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
                                            <span className="text-sm text-slate-600">
                                                {user?.name || user?.email || "-"}
                                            </span>
                                        </TableCell>
                                        <TableCell>
                                            <SyncStatusBadge status={business.syncStatus} />
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex items-center justify-end gap-2">
                                                {/* Edit Button */}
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

                                                {/* Delete Button with Confirmation Dialog */}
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
                                                                        // Tutup form edit jika sedang terbuka untuk bisnis yang dihapus
                                                                        if (editingBusiness?.id === business.id ||
                                                                            editingBusiness?.serverId === business.serverId) {
                                                                            setIsEditOpen(false);
                                                                            setEditingBusiness(null);
                                                                        }
                                                                        toast.success("Data Berhasil Dihapus", {
                                                                            description: "Data usaha telah dihapus dari penyimpanan.",
                                                                            icon: <Trash2 className="w-5 h-5 text-red-500" />,
                                                                        });
                                                                        // Trigger refresh data parent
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
                                );
                            })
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

            {/* Edit Sheet */}
            {editingBusiness && (
                <EditBusinessForm
                    open={isEditOpen}
                    onOpenChange={setIsEditOpen}
                    initialData={editingBusiness}
                    onSubmit={(values) => handleSaveEdit(values as any)}
                />
            )}
        </div>
    );
}
