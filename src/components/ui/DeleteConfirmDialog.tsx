"use client";

/**
 * DeleteConfirmDialog Component
 *
 * Dialog konfirmasi untuk penghapusan data usaha.
 * Menggunakan AlertDialog dari shadcn/ui dengan design yang menarik dan informatif.
 *
 * @component
 * @example
 * <DeleteConfirmDialog
 *   open={isOpen}
 *   onOpenChange={setIsOpen}
 *   businessName="Warung Makan Bahagia"
 *   businessActivity="Penjualan makanan dan minuman"
 *   onConfirm={handleDelete}
 *   isLoading={false}
 * />
 */

import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AlertTriangle, Briefcase, Loader2 } from "lucide-react";

/** Props untuk DeleteConfirmDialog */
interface DeleteConfirmDialogProps {
    /** Status visibility dialog */
    open: boolean;
    /** Callback untuk mengubah visibility */
    onOpenChange: (open: boolean) => void;
    /** Nama usaha yang akan dihapus */
    businessName: string;
    /** Kegiatan usaha (opsional) */
    businessActivity?: string;
    /** Callback saat konfirmasi penghapusan */
    onConfirm: () => void;
    /** Status loading saat proses penghapusan */
    isLoading?: boolean;
}

export function DeleteConfirmDialog({
    open,
    onOpenChange,
    businessName,
    businessActivity,
    onConfirm,
    isLoading = false,
}: DeleteConfirmDialogProps) {
    return (
        <AlertDialog open={open} onOpenChange={onOpenChange}>
            <AlertDialogContent className="max-w-md">
                <AlertDialogHeader>
                    {/* Warning Icon */}
                    <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-50 ring-4 ring-red-100">
                        <AlertTriangle className="h-8 w-8 text-red-600" />
                    </div>

                    {/* Title */}
                    <AlertDialogTitle className="text-center text-xl">
                        Hapus Data Usaha?
                    </AlertDialogTitle>

                    {/* Description */}
                    <AlertDialogDescription className="text-center text-sm text-gray-600">
                        Tindakan ini tidak dapat dibatalkan. Data usaha akan dihapus secara permanen dari penyimpanan lokal.
                    </AlertDialogDescription>
                </AlertDialogHeader>

                {/* Business Information Card */}
                <div className="my-4 rounded-xl border-2 border-red-100 bg-red-50/30 p-4">
                    <div className="flex items-start gap-3">
                        <div className="mt-0.5 rounded-lg bg-white p-2 shadow-sm">
                            <Briefcase className="h-5 w-5 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="font-bold text-gray-900 text-base mb-1 break-words">
                                {businessName}
                            </p>
                            {businessActivity && (
                                <p className="text-xs text-gray-600 break-words">
                                    {businessActivity}
                                </p>
                            )}
                        </div>
                    </div>
                </div>

                {/* Action Buttons */}
                <AlertDialogFooter className="gap-2 sm:gap-2">
                    <AlertDialogCancel
                        disabled={isLoading}
                        className="flex-1 rounded-xl border-gray-300 hover:bg-gray-50"
                    >
                        Batal
                    </AlertDialogCancel>
                    <AlertDialogAction
                        onClick={(e) => {
                            e.preventDefault();
                            onConfirm();
                        }}
                        disabled={isLoading}
                        className="flex-1 rounded-xl bg-red-600 hover:bg-red-700 text-white shadow-lg shadow-red-600/20 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {isLoading ? (
                            <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Menghapus...
                            </>
                        ) : (
                            "Hapus"
                        )}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
