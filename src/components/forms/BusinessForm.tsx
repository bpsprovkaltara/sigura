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
import { Textarea } from "@/components/ui/textarea";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from "@/components/ui/sheet";
import { db } from "@/lib/db";
import { useMapStore } from "@/store/useMapStore";
import { useSLSDetection } from "@/hooks/useSLSDetection";
import { MapPin, CheckCircle2, Loader2, AlertCircle, Save, X } from "lucide-react";

// Updated Schema based on new requirements
const formSchema = z.object({
    name: z.string().min(1, "Nama usaha wajib diisi"),
    commercialName: z.string().min(1, "Nama komersial wajib diisi"),
    ownerName: z.string().min(1, "Nama pemilik wajib diisi"),
    address: z.string().min(1, "Alamat wajib diisi"),

    // Optional contact fields
    phone: z.string().optional(),
    whatsapp: z.string().optional(),
    email: z.string().email("Format email tidak valid").optional().or(z.literal("")),
    website: z.string().optional(),

    // Business details
    businessActivity: z.string().min(1, "Kegiatan usaha wajib diisi"),
    products: z.string().min(1, "Produk utama wajib diisi"),
    nib: z.string().optional(),

    // Optional category and KBLI
    category: z.enum(["UMK", "UMB"]).optional(),
    kbli: z.string().optional(),

    status: z.enum(["ACTIVE", "INACTIVE", "CLOSED"], {
        message: "Status wajib dipilih",
    }),
});

interface BusinessFormProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    photoData: string;
}

export function BusinessForm({ open, onOpenChange, photoData }: BusinessFormProps) {
    const { currentLocation, currentAccuracy, addBusiness } = useMapStore();

    // Auto-detect SLS based on current location
    const { slsInfo, loading: slsLoading, error: slsError } = useSLSDetection(
        currentLocation?.lat ?? null,
        currentLocation?.lng ?? null
    );

    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            name: "",
            commercialName: "",
            ownerName: "",
            address: "",
            phone: "",
            whatsapp: "",
            email: "",
            website: "",
            businessActivity: "",
            products: "",
            nib: "",
            category: undefined,
            kbli: "",
            status: "ACTIVE",
        },
    });

    const onSubmit = async (values: z.infer<typeof formSchema>) => {
        if (!currentLocation) {
            alert("Lokasi tidak tersedia");
            return;
        }

        const businessData = {
            ...values,
            latitude: currentLocation.lat,
            longitude: currentLocation.lng,
            accuracy: currentAccuracy || 0,
            photoBlob: photoData,
            slsCode: slsInfo?.slsCode,
        };

        try {
            // 1. Save to backend database
            const response = await fetch("/api/businesses", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(businessData),
            });

            if (!response.ok) {
                const errorData = await response.json();
                console.error("❌ API Error:", errorData);
                throw new Error(errorData.error || "Gagal menyimpan ke database");
            }

            const savedBusiness = await response.json();
            console.log("✅ Business saved to database:", savedBusiness);

            // 2. Save to IndexedDB (local storage) with synced flag
            const localBusiness = {
                ...businessData,
                photo: photoData, // Dexie uses 'photo' field
                createdAt: new Date(),
                isSynced: true,
            };

            const id = await db.businesses.add(localBusiness);
            // @ts-ignore - id is number/string mismatch in types sometimes
            addBusiness({ ...localBusiness, id: Number(id) });

            form.reset();
            onOpenChange(false);

            // Show success message
            alert("✅ Data berhasil disimpan ke database!");
        } catch (error) {
            console.error("Error saving business:", error);

            // If backend save fails, save to IndexedDB only (offline mode)
            try {
                const localBusiness = {
                    ...businessData,
                    photo: photoData,
                    createdAt: new Date(),
                    isSynced: false,
                };

                const id = await db.businesses.add(localBusiness);
                // @ts-ignore
                addBusiness({ ...localBusiness, id: Number(id) });

                form.reset();
                onOpenChange(false);
                alert("⚠️ Tersimpan secara lokal. Data akan disinkronkan saat online.");
            } catch (localError) {
                console.error("Error saving to IndexedDB:", localError);
                alert("❌ Gagal menyimpan data");
            }
        }
    };

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent side="bottom" className="h-[95vh] sm:h-[90vh] overflow-y-auto rounded-t-3xl p-0 border-0 shadow-2xl">
                {/* Header */}
                <div className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-gray-100 px-6 py-4 flex items-center justify-between">
                    <div>
                        <SheetTitle className="text-xl font-heading font-bold text-teal-900">Data Usaha</SheetTitle>
                        <SheetDescription className="text-gray-500 text-xs">
                            Lengkapi informasi detail usaha
                        </SheetDescription>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => onOpenChange(false)} className="rounded-full hover:bg-gray-100">
                        <X className="w-5 h-5 text-gray-500" />
                    </Button>
                </div>

                <div className="p-6 pb-32 bg-gray-50 min-h-full">
                    {/* Photo Preview */}
                    <div className="relative rounded-2xl overflow-hidden shadow-lg mb-8 group ring-4 ring-white">
                        <img
                            src={photoData}
                            alt="Business"
                            className="w-full h-48 object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-teal-900/80 to-transparent"></div>

                        {currentLocation && (
                            <div className="absolute bottom-4 left-4 right-4 text-white">
                                <div className="flex items-center justify-between mb-2">
                                    <div className="flex items-center gap-2 bg-black/20 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10">
                                        <MapPin className="h-4 w-4 text-lime-400" />
                                        <span className="text-xs font-mono">
                                            {currentLocation.lat.toFixed(6)}, {currentLocation.lng.toFixed(6)}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-1 bg-lime-500 text-teal-900 px-2 py-1 rounded-md text-[10px] font-bold shadow-sm">
                                        <span>±{currentAccuracy?.toFixed(0)}m</span>
                                    </div>
                                </div>

                                {/* SLS Detection Status */}
                                {slsInfo ? (
                                    <div className="flex items-start gap-2 text-xs opacity-90">
                                        <CheckCircle2 className="h-4 w-4 text-lime-400 mt-0.5" />
                                        <div>
                                            <p className="font-bold">{slsInfo.slsName}</p>
                                            <p className="font-light opacity-80">{slsInfo.desa}, {slsInfo.kecamatan}, {slsInfo.kabupaten}</p>
                                        </div>
                                    </div>
                                ) : slsLoading ? (
                                    <div className="flex items-center gap-2 text-xs">
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        <span>Mendeteksi wilayah...</span>
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-2 text-xs text-yellow-200">
                                        <AlertCircle className="h-3.5 w-3.5" />
                                        <span>Wilayah SLS tidak terdeteksi</span>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">

                            {/* Identitas Usaha Section */}
                            <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
                                <h3 className="font-bold text-teal-900 mb-4 flex items-center gap-2">
                                    <div className="w-1 h-4 bg-lime-500 rounded-full"></div>
                                    Identitas Usaha
                                </h3>
                                <div className="grid grid-cols-1 gap-4">
                                    <FormField control={form.control} name="name" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Nama Usaha</FormLabel>
                                            <FormControl>
                                                <Input placeholder="Nama usaha di plang/spanduk" {...field} className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-lime-500/50" />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )} />

                                    <FormField control={form.control} name="commercialName" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Nama Komersial</FormLabel>
                                            <FormControl>
                                                <Input placeholder="Nama komersial/brand popular" {...field} className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-lime-500/50" />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )} />

                                    <FormField control={form.control} name="ownerName" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Nama Pemilik</FormLabel>
                                            <FormControl>
                                                <Input placeholder="Nama lengkap pemilik" {...field} className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-lime-500/50" />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )} />

                                    <FormField control={form.control} name="address" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Alamat Lengkap</FormLabel>
                                            <FormControl>
                                                <Textarea placeholder="Nama jalan, RT/RW, No. Rumah" {...field} className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-lime-500/50 resize-none" />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )} />
                                </div>
                            </div>

                            {/* Kontak Section */}
                            <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
                                <h3 className="font-bold text-teal-900 mb-4 flex items-center gap-2">
                                    <div className="w-1 h-4 bg-lime-500 rounded-full"></div>
                                    Kontak (Opsional)
                                </h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <FormField control={form.control} name="phone" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>No. Telepon</FormLabel>
                                            <FormControl>
                                                <Input type="tel" placeholder="08..." {...field} className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-lime-500/50" />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )} />

                                    <FormField control={form.control} name="whatsapp" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>WhatsApp</FormLabel>
                                            <FormControl>
                                                <Input type="tel" placeholder="08..." {...field} className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-lime-500/50" />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )} />

                                    <FormField control={form.control} name="email" render={({ field }) => (
                                        <FormItem className="sm:col-span-2">
                                            <FormLabel>Email</FormLabel>
                                            <FormControl>
                                                <Input type="email" placeholder="contoh@email.com" {...field} className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-lime-500/50" />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )} />

                                    <FormField control={form.control} name="website" render={({ field }) => (
                                        <FormItem className="sm:col-span-2">
                                            <FormLabel>Website/Sosmed</FormLabel>
                                            <FormControl>
                                                <Input placeholder="facebook.com/toko atau website" {...field} className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-lime-500/50" />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )} />
                                </div>
                            </div>

                            {/* Detail Kegiatan Section */}
                            <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
                                <h3 className="font-bold text-teal-900 mb-4 flex items-center gap-2">
                                    <div className="w-1 h-4 bg-lime-500 rounded-full"></div>
                                    Detail Kegiatan
                                </h3>
                                <div className="grid grid-cols-1 gap-4">
                                    <FormField control={form.control} name="businessActivity" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Kegiatan Usaha Utama</FormLabel>
                                            <FormControl>
                                                <Textarea placeholder="Jelaskan kegiatan utama usaha ini..." {...field} className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-lime-500/50" />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )} />

                                    <FormField control={form.control} name="products" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Produk Utama</FormLabel>
                                            <FormControl>
                                                <Input placeholder="Barang/Jasa yang dijual" {...field} className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-lime-500/50" />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )} />

                                    <div className="grid grid-cols-2 gap-4">
                                        <FormField control={form.control} name="category" render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Kategori</FormLabel>
                                                <Select onValueChange={field.onChange} defaultValue={field.value}>
                                                    <FormControl>
                                                        <SelectTrigger className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-lime-500/50">
                                                            <SelectValue placeholder="Pilih..." />
                                                        </SelectTrigger>
                                                    </FormControl>
                                                    <SelectContent>
                                                        <SelectItem value="UMK">UMK</SelectItem>
                                                        <SelectItem value="UMB">UMB</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                                <FormMessage />
                                            </FormItem>
                                        )} />

                                        <FormField control={form.control} name="status" render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Status</FormLabel>
                                                <Select onValueChange={field.onChange} defaultValue={field.value}>
                                                    <FormControl>
                                                        <SelectTrigger className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-lime-500/50">
                                                            <SelectValue placeholder="Pilih..." />
                                                        </SelectTrigger>
                                                    </FormControl>
                                                    <SelectContent>
                                                        <SelectItem value="ACTIVE">Aktif</SelectItem>
                                                        <SelectItem value="INACTIVE">Tidak Aktif</SelectItem>
                                                        <SelectItem value="CLOSED">Tutup</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                                <FormMessage />
                                            </FormItem>
                                        )} />
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <FormField control={form.control} name="kbli" render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>KBLI (Opsional)</FormLabel>
                                                <FormControl>
                                                    <Input placeholder="Kode KBLI" {...field} className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-lime-500/50" />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )} />

                                        <FormField control={form.control} name="nib" render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>NIB (Opsional)</FormLabel>
                                                <FormControl>
                                                    <Input placeholder="Nomor Induk Berusaha" {...field} className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-lime-500/50" />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )} />
                                    </div>
                                </div>
                            </div>

                            {/* Submit Button */}
                            <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t border-gray-100 flex gap-3 sm:static sm:border-0 sm:p-0 sm:pt-4 z-30">
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="flex-1 h-12 rounded-full border-gray-300 text-gray-700 hover:bg-gray-50 font-medium"
                                    onClick={() => onOpenChange(false)}
                                >
                                    Batal
                                </Button>
                                <Button
                                    type="submit"
                                    className="flex-1 h-12 rounded-full bg-teal-900 hover:bg-teal-800 text-white shadow-lg shadow-teal-900/20 font-bold flex items-center gap-2 justify-center"
                                >
                                    <Save className="w-5 h-5" />
                                    Simpan Data
                                </Button>
                            </div>
                        </form>
                    </Form>
                </div>
            </SheetContent>
        </Sheet>
    );
}

