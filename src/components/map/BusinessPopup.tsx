"use client";

/**
 * BusinessPopup Component
 *
 * Popup yang ditampilkan saat user mengklik marker usaha di peta.
 * Menampilkan informasi singkat usaha dan tombol aksi (Edit/Hapus).
 *
 * @component
 * @example
 * <BusinessPopup
 *   business={businessData}
 *   onEdit={() => handleEdit(businessData)}
 *   onDelete={() => handleDelete(businessData.id)}
 * />
 */

import { Business } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Briefcase, Calendar, Edit, Trash2 } from "lucide-react";
import { getPhotoUrl } from "@/lib/photo-utils";

/** Props untuk BusinessPopup component */
interface BusinessPopupProps {
    /** Data usaha yang akan ditampilkan */
    business: Business;
    /** Callback saat tombol Edit ditekan */
    onEdit?: () => void;
    /** Callback saat tombol Hapus ditekan */
    onDelete?: () => void;
    /** Mode hanya baca (sembunyikan tombol aksi) */
    readonly?: boolean;
}

export function BusinessPopup({ business, onEdit, onDelete, readonly = false }: BusinessPopupProps) {
    // Prioritaskan photoUrl (server) dibanding photo (local base64)
    // Gunakan getPhotoUrl untuk handle berbagai format URL
    const photoSrc = getPhotoUrl(business.photoUrl) || getPhotoUrl(business.photo);

    return (
        <div className="p-0 overflow-hidden rounded-2xl shadow-xl font-sans w-[280px] border border-orange-100 bg-white">
            {/* Header dengan Foto atau Placeholder */}
            {photoSrc ? (
                <div className="relative h-40 w-full group overflow-hidden">
                    <img
                        src={photoSrc}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                        alt={business.name}
                    />
                    {/* Gradient overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#FE6D00]/90 via-[#FE6D00]/20 to-transparent z-10 pointer-events-none" />
                    <div className="absolute bottom-3 left-4 right-4 text-white z-20 pointer-events-none">
                        <h3 className="font-bold text-lg leading-tight tracking-tight drop-shadow-md">
                            {business.name}
                        </h3>
                    </div>
                </div>
            ) : (
                // Placeholder jika tidak ada foto
                <div className="bg-[#FEBD26] h-24 flex items-end justify-start p-4 relative overflow-hidden">
                    <div className="absolute -top-4 -right-4 w-24 h-24 bg-white/20 rounded-full blur-xl" />
                    <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-[#FE6D00]/20 to-transparent" />
                    <h3 className="font-bold text-lg text-[#3f2e10] leading-tight z-10 tracking-tight">
                        {business.name}
                    </h3>
                </div>
            )}

            {/* Content */}
            <div className="p-4 space-y-3 bg-white">
                {/* Kegiatan Usaha */}
                <div className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full bg-orange-50 flex items-center justify-center shrink-0 border border-orange-100">
                        <Briefcase className="w-3 h-3 text-primary" />
                    </div>
                    <div>
                        <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider mb-0.5">
                            Kegiatan Usaha
                        </p>
                        <p className="text-xs text-zinc-700 font-medium leading-snug">
                            {business.businessActivity}
                        </p>
                    </div>
                </div>

                {/* Tahun Berdiri */}
                <div className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full bg-orange-50 flex items-center justify-center shrink-0 border border-orange-100">
                        <Calendar className="w-3 h-3 text-primary" />
                    </div>
                    <div>
                        <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider mb-0.5">
                            Tahun Berdiri
                        </p>
                        <p className="text-xs text-zinc-700 font-medium">
                            {business.yearEstablished || "-"}
                        </p>
                    </div>
                </div>

                {/* Action Buttons */}
                {!readonly && (
                    <div className="flex items-center gap-2 mt-4 pt-3 border-t border-slate-100">
                        <Button
                            size="sm"
                            variant="outline"
                            className="flex-1 h-9 text-xs rounded-xl border-orange-200 text-orange-700 hover:bg-orange-50 hover:text-orange-800 transition-colors"
                            onClick={onEdit}
                        >
                            <Edit className="h-3.5 w-3.5 mr-1.5" />
                            Edit Data
                        </Button>
                        <Button
                            size="sm"
                            variant="ghost"
                            className="h-9 w-9 rounded-xl text-red-500 hover:bg-red-50 hover:text-red-600 transition-colors"
                            onClick={onDelete}
                        >
                            <Trash2 className="h-4 w-4" />
                        </Button>
                    </div>
                )}
            </div>
        </div>
    );
}
