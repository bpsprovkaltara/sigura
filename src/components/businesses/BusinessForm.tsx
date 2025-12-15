"use client";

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
import { Business, Category, BusinessStatus } from "@/lib/db";
import { useEffect } from "react";

const formSchema = z.object({
    name: z.string().min(2, "Nama usaha minimal 2 karakter"),
    ownerName: z.string().optional(), // Opsional
    category: z.enum(["UMK", "UMB"] as const).optional(), // Opsional
    kbli: z.string().optional(), // Opsional
    address: z.string().min(5, "Alamat minimal 5 karakter"),
    status: z.enum(["ACTIVE", "INACTIVE", "CLOSED"] as const),
    latitude: z.number(),
    longitude: z.number(),
    photo: z.string().optional(),
});

type BusinessFormValues = z.infer<typeof formSchema>;

interface BusinessFormProps {
    initialData?: Business;
    onSubmit: (data: BusinessFormValues) => void;
    isLoading?: boolean;
    onCancel?: () => void;
}

export function BusinessForm({
    initialData,
    onSubmit,
    isLoading,
    onCancel,
}: BusinessFormProps) {
    const form = useForm<BusinessFormValues>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            name: "",
            ownerName: "",
            category: undefined, // Optional
            kbli: "",
            address: "",
            status: "ACTIVE",
            latitude: 0,
            longitude: 0,
            photo: "",
            ...initialData,
        },
    });

    // Reset form when initialData changes
    useEffect(() => {
        if (initialData) {
            form.reset({
                name: initialData.name,
                ownerName: initialData.ownerName,
                category: initialData.category || "UMK",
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

                <div className="grid grid-cols-2 gap-4">
                    <FormField
                        control={form.control}
                        name="latitude"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Latitude</FormLabel>
                                <FormControl>
                                    <Input type="number" step="any" {...field} onChange={e => field.onChange(parseFloat(e.target.value))} />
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
                                    <Input type="number" step="any" {...field} onChange={e => field.onChange(parseFloat(e.target.value))} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </div>

                <div className="flex justify-end gap-3 pt-4">
                    {onCancel && (
                        <Button type="button" variant="outline" onClick={onCancel} disabled={isLoading}>
                            Batal
                        </Button>
                    )}
                    <Button type="submit" className="bg-primary hover:bg-primary/90 text-primary-foreground" disabled={isLoading}>
                        {isLoading ? "Menyimpan..." : "Simpan Perubahan"}
                    </Button>
                </div>
            </form>
        </Form>
    );
}
