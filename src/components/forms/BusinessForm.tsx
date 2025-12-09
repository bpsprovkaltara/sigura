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
import { MapPin, CheckCircle2, Loader2, AlertCircle } from "lucide-react";

const formSchema = z.object({
    name: z.string().min(1, "Nama usaha wajib diisi"),
    ownerName: z.string().min(1, "Nama pemilik wajib diisi"),
    address: z.string().min(1, "Alamat wajib diisi"),
    category: z.enum(["UMK", "UMB"], {
        message: "Kategori wajib dipilih",
    }),
    kbli: z.string().min(1, "Kode KBLI wajib diisi"),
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
            ownerName: "",
            address: "",
            category: "UMK",
            kbli: "",
            status: "ACTIVE",
        },
    });

    const onSubmit = async (values: z.infer<typeof formSchema>) => {
        if (!currentLocation) {
            alert("Lokasi tidak tersedia");
            return;
        }

        const business = {
            ...values,
            latitude: currentLocation.lat,
            longitude: currentLocation.lng,
            accuracy: currentAccuracy || 0,
            photo: photoData,
            slsCode: slsInfo?.slsCode, // Auto-populate SLS code
            createdAt: new Date(),
            isSynced: false,
        };

        try {
            // 1. Save to backend database
            const response = await fetch("/api/businesses", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    name: values.name,
                    ownerName: values.ownerName,
                    address: values.address,
                    category: values.category,
                    kbli: values.kbli,
                    status: values.status,
                    latitude: currentLocation.lat,
                    longitude: currentLocation.lng,
                    accuracy: currentAccuracy || 0,
                    photoBlob: photoData, // base64 image
                    slsCode: slsInfo?.slsCode,
                }),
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
                ...business,
                isSynced: true, // Mark as synced since we saved to backend
            };
            const id = await db.businesses.add(localBusiness);
            addBusiness({ ...localBusiness, id: Number(id) });

            form.reset();
            onOpenChange(false);

            // Show success message
            alert("✅ Data berhasil disimpan ke database!");
        } catch (error) {
            console.error("Error saving business:", error);

            // If backend save fails, save to IndexedDB only (offline mode)
            try {
                const id = await db.businesses.add(business);
                addBusiness({ ...business, id: Number(id) });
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
            <SheetContent side="bottom" className="h-[95vh] sm:h-[90vh] overflow-y-auto rounded-t-2xl p-0">
                <div className="sticky top-0 z-10 bg-white/80 backdrop-blur-md border-b px-6 py-4 flex items-center justify-between">
                    <div>
                        <SheetTitle className="text-xl font-bold text-slate-800">Data Usaha</SheetTitle>
                        <SheetDescription className="text-slate-500 text-xs">
                            Lengkapi informasi usaha yang telah difoto
                        </SheetDescription>
                    </div>
                    <div className="h-1 w-12 bg-slate-200 rounded-full absolute top-2 left-1/2 -translate-x-1/2 sm:hidden"></div>
                </div>

                <div className="p-6 space-y-6 pb-24">
                    <div className="relative rounded-xl overflow-hidden shadow-md group">
                        <img
                            src={photoData}
                            alt="Business"
                            className="w-full h-56 object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent"></div>

                        {currentLocation && (
                            <div className="absolute bottom-3 left-3 right-3 space-y-2">
                                <div className="flex items-center justify-between text-white">
                                    <div className="flex items-center gap-2 text-xs font-medium bg-black/30 backdrop-blur-sm px-2 py-1 rounded-lg border border-white/10">
                                        <MapPin className="h-3.5 w-3.5 text-blue-400" />
                                        <span>
                                            {currentLocation.lat.toFixed(6)}, {currentLocation.lng.toFixed(6)}
                                        </span>
                                    </div>
                                    {currentAccuracy && (
                                        <div className="text-[10px] bg-green-500/80 px-2 py-1 rounded-full font-bold">
                                            ±{currentAccuracy.toFixed(0)}m
                                        </div>
                                    )}
                                </div>

                                {/* SLS Detection Status */}
                                {slsLoading && (
                                    <div className="flex items-center gap-2 text-xs bg-blue-500/90 backdrop-blur-sm px-3 py-2 rounded-lg">
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        <span className="text-white font-medium">Mendeteksi wilayah SLS...</span>
                                    </div>
                                )}

                                {slsInfo && !slsLoading && (
                                    <div className="bg-green-500/90 backdrop-blur-sm px-3 py-2 rounded-lg border border-green-400/20">
                                        <div className="flex items-center gap-2 mb-1">
                                            <CheckCircle2 className="h-3.5 w-3.5 text-white" />
                                            <span className="text-white font-bold text-xs">SLS Terdeteksi</span>
                                        </div>
                                        <div className="text-white text-[10px] space-y-0.5">
                                            <div className="font-bold">{slsInfo.slsCode} - {slsInfo.slsName}</div>
                                            <div>{slsInfo.kecamatan}, {slsInfo.kabupaten}</div>
                                        </div>
                                    </div>
                                )}

                                {slsError && !slsLoading && (
                                    <div className="bg-yellow-500/90 backdrop-blur-sm px-3 py-2 rounded-lg border border-yellow-400/20">
                                        <div className="flex items-center gap-2">
                                            <AlertCircle className="h-3.5 w-3.5 text-white" />
                                            <span className="text-white text-[10px] font-medium">{slsError}</span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                <FormField
                                    control={form.control}
                                    name="name"
                                    render={({ field }) => (
                                        <FormItem className="col-span-1 sm:col-span-2">
                                            <FormLabel className="text-slate-700 font-semibold">Nama Usaha/Perusahaan</FormLabel>
                                            <FormControl>
                                                <Input placeholder="Contoh: Toko Sari Rasa" {...field} className="h-11 bg-slate-50 border-slate-200 focus:bg-white transition-colors" />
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
                                            <FormLabel className="text-slate-700 font-semibold">Nama Pemilik</FormLabel>
                                            <FormControl>
                                                <Input placeholder="Nama lengkap pemilik" {...field} className="h-11 bg-slate-50 border-slate-200 focus:bg-white transition-colors" />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />

                                <FormField
                                    control={form.control}
                                    name="kbli"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="text-slate-700 font-semibold">Kode KBLI</FormLabel>
                                            <FormControl>
                                                <Input placeholder="Contoh: 47111" {...field} className="h-11 bg-slate-50 border-slate-200 focus:bg-white transition-colors" />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />

                                <FormField
                                    control={form.control}
                                    name="category"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="text-slate-700 font-semibold">Kategori</FormLabel>
                                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                                                <FormControl>
                                                    <SelectTrigger className="h-11 bg-slate-50 border-slate-200 focus:bg-white transition-colors">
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
                                            <FormLabel className="text-slate-700 font-semibold">Status Keaktifan</FormLabel>
                                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                                                <FormControl>
                                                    <SelectTrigger className="h-11 bg-slate-50 border-slate-200 focus:bg-white transition-colors">
                                                        <SelectValue placeholder="Pilih status" />
                                                    </SelectTrigger>
                                                </FormControl>
                                                <SelectContent>
                                                    <SelectItem value="ACTIVE">
                                                        <span className="flex items-center gap-2">
                                                            <span className="h-2 w-2 rounded-full bg-green-500"></span>
                                                            Aktif
                                                        </span>
                                                    </SelectItem>
                                                    <SelectItem value="INACTIVE">
                                                        <span className="flex items-center gap-2">
                                                            <span className="h-2 w-2 rounded-full bg-yellow-500"></span>
                                                            Tidak Aktif
                                                        </span>
                                                    </SelectItem>
                                                    <SelectItem value="CLOSED">
                                                        <span className="flex items-center gap-2">
                                                            <span className="h-2 w-2 rounded-full bg-red-500"></span>
                                                            Tutup
                                                        </span>
                                                    </SelectItem>
                                                </SelectContent>
                                            </Select>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />

                                <FormField
                                    control={form.control}
                                    name="address"
                                    render={({ field }) => (
                                        <FormItem className="col-span-1 sm:col-span-2">
                                            <FormLabel className="text-slate-700 font-semibold">Alamat Lengkap</FormLabel>
                                            <FormControl>
                                                <Textarea
                                                    placeholder="Alamat lengkap usaha"
                                                    className="resize-none min-h-[100px] bg-slate-50 border-slate-200 focus:bg-white transition-colors"
                                                    {...field}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            </div>

                            <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t flex gap-3 sm:static sm:bg-transparent sm:border-0 sm:p-0 sm:pt-4">
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="flex-1 h-12 border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-800"
                                    onClick={() => onOpenChange(false)}
                                >
                                    Batal
                                </Button>
                                <Button type="submit" className="flex-1 h-12 bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/20">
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
