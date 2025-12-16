"use client";

/**
 * EditBusinessForm Component
 *
 * Form untuk mengedit data usaha yang sudah ada.
 * Digunakan dalam popup/dialog saat user menekan tombol Edit pada marker peta.
 *
 * @component
 * @example
 * <EditBusinessForm
 *   initialData={business}
 *   onSubmit={handleSave}
 *   onCancel={() => setIsOpen(false)}
 * />
 */

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Business } from "@/lib/db";
import { useEffect } from "react";

/**
 * Schema validasi form edit usaha
 * - name: Wajib, minimal 2 karakter
 * - ownerName, category, kbli: Opsional
 * - address: Wajib, minimal 5 karakter
 * - status: Wajib (ACTIVE/INACTIVE/CLOSED)
 */
const editBusinessSchema = z.object({
    name: z.string().min(2, "Nama usaha minimal 2 karakter"),
    ownerName: z.string().optional(),
    category: z.enum(["UMK", "UMB"] as const).optional(),
    kbli: z.string().optional(),
    address: z.string().min(5, "Alamat minimal 5 karakter"),
    status: z.enum(["ACTIVE", "INACTIVE", "CLOSED"] as const),
    latitude: z.number(),
    longitude: z.number(),
    photo: z.string().optional(),
});

/** Type inference dari schema validasi */
type EditBusinessFormValues = z.infer<typeof editBusinessSchema>;

/** Props untuk EditBusinessForm component */
interface EditBusinessFormProps {
    /** Data usaha yang akan diedit */
    initialData?: Business;
    /** Callback saat form disubmit */
    onSubmit: (data: EditBusinessFormValues) => void;
    /** Status loading untuk disable form */
    isLoading?: boolean;
    /** Callback saat tombol Batal ditekan */
    onCancel?: () => void;
}

export function EditBusinessForm({
    initialData,
    onSubmit,
    isLoading,
    onCancel,
}: EditBusinessFormProps) {
    const form = useForm<EditBusinessFormValues>({
        resolver: zodResolver(editBusinessSchema),
        defaultValues: {
            name: "",
            ownerName: "",
            category: undefined,
            kbli: "",
            address: "",
            status: "ACTIVE",
            latitude: 0,
            longitude: 0,
            photo: "",
            ...initialData,
        },
    });

    // Reset form ketika initialData berubah
    useEffect(() => {
        if (initialData) {
            form.reset({
                name: initialData.name,
                ownerName: initialData.ownerName,
                category: initialData.category || undefined,
                kbli: initialData.kbli || "",
                address: initialData.address,
                status: initialData.status,
                latitude: initialData.latitude,
                longitude: initialData.longitude,
                photo: initialData.photo || "",
            });
        }
    }, [initialData, form]);

    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                {/* Baris 1: Nama Usaha & Nama Pemilik */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                        control={form.control}
                        name="name"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Nama Usaha</FormLabel>
                                <FormControl>
                                    <Input placeholder="Contoh: Toko Sembako Jaya" {...field} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />

                    <FormField
                        control={form.control}
                        name="ownerName"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Nama Pemilik (opsional)</FormLabel>
                                <FormControl>
                                    <Input placeholder="Nama pemilik usaha" {...field} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </div>

                {/* Baris 2: Kategori & Status */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                        control={form.control}
                        name="category"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Kategori (opsional)</FormLabel>
                                <Select onValueChange={field.onChange} defaultValue={field.value} value={field.value}>
                                    <FormControl>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Pilih kategori" />
                                        </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                        <SelectItem value="UMK">UMK (Usaha Mikro Kecil)</SelectItem>
                                        <SelectItem value="UMB">UMB (Usaha Menengah Besar)</SelectItem>
                                    </SelectContent>
                                </Select>
                                <FormMessage />
                            </FormItem>
                        )}
                    />

                    <FormField
                        control={form.control}
                        name="status"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Status Operasional</FormLabel>
                                <Select onValueChange={field.onChange} defaultValue={field.value} value={field.value}>
                                    <FormControl>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Pilih status" />
                                        </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                        <SelectItem value="ACTIVE">Aktif Beroperasi</SelectItem>
                                        <SelectItem value="INACTIVE">Tutup Sementara</SelectItem>
                                        <SelectItem value="CLOSED">Tutup Permanen</SelectItem>
                                    </SelectContent>
                                </Select>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </div>

                {/* KBLI */}
                <FormField
                    control={form.control}
                    name="kbli"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>KBLI / Jenis Kegiatan (opsional)</FormLabel>
                            <FormControl>
                                <Input placeholder="Contoh: 47111 - Perdagangan Eceran..." {...field} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                {/* Alamat */}
                <FormField
                    control={form.control}
                    name="address"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>Alamat Lengkap</FormLabel>
                            <FormControl>
                                <Textarea placeholder="Alamat lengkap usaha..." className="resize-none" {...field} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                {/* Koordinat (readonly, hanya untuk referensi) */}
                <div className="grid grid-cols-2 gap-4">
                    <FormField
                        control={form.control}
                        name="latitude"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Latitude</FormLabel>
                                <FormControl>
                                    <Input
                                        type="number"
                                        step="any"
                                        {...field}
                                        onChange={e => field.onChange(parseFloat(e.target.value))}
                                    />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                    <FormField
                        control={form.control}
                        name="longitude"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Longitude</FormLabel>
                                <FormControl>
                                    <Input
                                        type="number"
                                        step="any"
                                        {...field}
                                        onChange={e => field.onChange(parseFloat(e.target.value))}
                                    />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </div>

                {/* Action Buttons */}
                <div className="flex justify-end gap-3 pt-4">
                    {onCancel && (
                        <Button type="button" variant="outline" onClick={onCancel} disabled={isLoading}>
                            Batal
                        </Button>
                    )}
                    <Button
                        type="submit"
                        className="bg-primary hover:bg-primary/90 text-primary-foreground"
                        disabled={isLoading}
                    >
                        {isLoading ? "Menyimpan..." : "Simpan Perubahan"}
                    </Button>
                </div>
            </form>
        </Form>
    );
}
