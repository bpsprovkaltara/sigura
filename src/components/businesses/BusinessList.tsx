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
import { Edit, Trash2, MoreHorizontal, Search } from "lucide-react";
import { Business } from "@/lib/db";
import { EditBusinessForm } from "./EditBusinessForm";

/** Props untuk BusinessList component */
interface BusinessListProps {
    /** Array data usaha yang akan ditampilkan */
    data: Business[];
    /** Callback saat tombol hapus ditekan */
    onDelete: (id: number) => void;
    /** Callback saat data usaha diupdate */
    onUpdate: (id: number, data: Record<string, unknown>) => Promise<void>;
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
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                isActive
                    ? "bg-accent/20 text-primary-foreground border-accent"
                    : "bg-red-50 text-red-600 border-red-100"
            }`}
        >
            <span
                className={`w-1.5 h-1.5 rounded-full ${
                    isActive ? "bg-primary" : "bg-red-500"
                }`}
            />
            {isActive ? "Aktif" : "Tutup"}
        </span>
    );
}

export function BusinessList({ data, onDelete, onUpdate }: BusinessListProps) {
    const [searchTerm, setSearchTerm] = useState("");
    const [editingBusiness, setEditingBusiness] = useState<Business | null>(null);
    const [isEditOpen, setIsEditOpen] = useState(false);

    /**
     * Filter data berdasarkan search term
     * Mencari di: nama usaha, nama pemilik, alamat
     */
    const filteredData = data.filter(
        (item) =>
            item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (item.ownerName || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
            item.address.toLowerCase().includes(searchTerm.toLowerCase())
    );

    /**
     * Handler untuk membuka dialog edit
     */
    const handleEdit = (business: Business) => {
        setEditingBusiness(business);
        setIsEditOpen(true);
    };

    /**
     * Handler untuk menyimpan perubahan data usaha
     */
    const handleSaveEdit = async (formData: Record<string, unknown>) => {
        if (editingBusiness?.id) {
            await onUpdate(editingBusiness.id, formData);
            setIsEditOpen(false);
            setEditingBusiness(null);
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
                        onChange={(e) => setSearchTerm(e.target.value)}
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
                            <TableHead className="font-semibold text-slate-600">Status</TableHead>
                            <TableHead className="text-right font-semibold text-slate-600">Aksi</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {filteredData.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={5} className="h-24 text-center text-slate-500">
                                    Tidak ada data usaha ditemukan.
                                </TableCell>
                            </TableRow>
                        ) : (
                            filteredData.map((business) => (
                                <TableRow key={business.id} className="hover:bg-slate-50/50 transition-colors">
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
                                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">
                                            {business.category || "-"}
                                        </span>
                                    </TableCell>
                                    <TableCell>
                                        <StatusBadge status={business.status} />
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-8 w-8 text-slate-400 hover:text-primary"
                                                >
                                                    <MoreHorizontal className="h-4 w-4" />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                <DropdownMenuItem onClick={() => handleEdit(business)}>
                                                    <Edit className="mr-2 h-4 w-4" />
                                                    Edit Data
                                                </DropdownMenuItem>
                                                <DropdownMenuItem
                                                    className="text-red-600 focus:text-red-600"
                                                    onClick={() => business.id && onDelete(business.id)}
                                                >
                                                    <Trash2 className="mr-2 h-4 w-4" />
                                                    Hapus
                                                </DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>

            {/* Edit Dialog */}
            <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl">
                    <DialogHeader>
                        <DialogTitle>Edit Data Usaha</DialogTitle>
                    </DialogHeader>
                    {editingBusiness && (
                        <EditBusinessForm
                            initialData={editingBusiness}
                            onSubmit={handleSaveEdit}
                            onCancel={() => setIsEditOpen(false)}
                        />
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}
