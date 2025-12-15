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

// Updated Schema - 5 required fields + 3 optional visible fields
const formSchema = z.object({
    name: z.string().min(1, "Nama usaha wajib diisi"),
    businessActivity: z.string().min(1, "Kegiatan usaha wajib diisi"),
    yearEstablished: z.number().min(1900, "Tahun harus valid").max(new Date().getFullYear(), "Tahun tidak boleh melebihi tahun sekarang"),
    address: z.string().min(1, "Alamat wajib diisi"),
    phone: z.string().min(1, "Nomor telepon wajib diisi"),

    // Optional visible fields
    ownerName: z.string().optional(),
    category: z.enum(["UMK", "UMB"]).optional(),
    kbli: z.string().optional(),

    // Hidden fields - set with defaults
    commercialName: z.string().optional(),
    whatsapp: z.string().optional(),
    email: z.string().optional(),
    website: z.string().optional(),
    products: z.string().optional(),
    nib: z.string().optional(),
    status: z.enum(["ACTIVE", "INACTIVE", "CLOSED"]).optional(),
});

const kbliCategories = [
    { code: "A", name: "Pertanian, Kehutanan dan Perikanan" },
    { code: "B", name: "Pertambangan dan Penggalian" },
    { code: "C", name: "Industri Pengolahan" },
    { code: "D", name: "Pengadaan Listrik, Gas, Uap/Air Panas dan Udara Dingin" },
    { code: "E", name: "Pengadaan Air, Pengelolaan Sampah dan Daur Ulang, Pembuangan dan Pembersihan Limbah dan Sampah" },
    { code: "F", name: "Konstruksi" },
    { code: "G", name: "Perdagangan Besar dan Eceran; Reparasi dan Perawatan Mobil dan Sepeda Motor" },
    { code: "H", name: "Pengangkutan dan Pergudangan" },
    { code: "I", name: "Penyediaan Akomodasi dan Penyediaan Makan Minum" },
    { code: "J", name: "Informasi dan Komunikasi" },
    { code: "K", name: "Aktivitas Keuangan dan Asuransi" },
    { code: "L", name: "Real Estat" },
    { code: "M", name: "Aktivitas Profesional, Ilmiah dan Teknis" },
    { code: "N", name: "Aktivitas Penyewaan dan Sewa Guna Usaha Tanpa Hak Opsi, Ketenagakerjaan, Agen Perjalanan dan Penunjang Usaha Lainnya" },
    { code: "O", name: "Administrasi Pemerintahan, Pertahanan dan Jaminan Sosial Wajib" },
    { code: "P", name: "Pendidikan" },
    { code: "Q", name: "Aktivitas Kesehatan Manusia dan Aktivitas Sosial" },
    { code: "R", name: "Kesenian, Hiburan dan Rekreasi" },
    { code: "S", name: "Aktivitas Jasa Lainnya" },
    { code: "T", name: "Aktivitas Rumah Tangga Sebagai Pemberi Kerja; Aktivitas Yang Menghasilkan Barang dan Jasa Oleh Rumah Tangga yang Digunakan untuk Memenuhi Kebutuhan Sendiri" },
    { code: "U", name: "Aktivitas Badan Internasional dan Badan Ekstra Internasional Lainnya" },
];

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
            businessActivity: "",
            yearEstablished: new Date().getFullYear(),
            address: "",
            phone: "",
            // Optional visible fields
            ownerName: "",
            category: undefined,
            kbli: "",
            // Hidden fields with defaults
            commercialName: "-",
            whatsapp: "",
            email: "",
            website: "",
            products: "-",
            nib: "",
            status: "ACTIVE",
        },
    });

    const onSubmit = async (values: z.infer<typeof formSchema>) => {
        if (!currentLocation) {
            alert("Lokasi tidak tersedia");
            return;
        }

        try {
            // 1. Upload photo to server first
            let photoUrl: string | undefined;

            try {
                console.log("📤 Uploading photo...");
                const uploadResponse = await fetch("/api/upload", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ imageData: photoData }),
                });

                if (uploadResponse.ok) {
                    const uploadResult = await uploadResponse.json();
                    photoUrl = uploadResult.photoUrl;
                    console.log(`✅ Photo uploaded: ${photoUrl} (${Math.round(uploadResult.fileSize / 1024)}KB)`);
                } else {
                    console.warn("⚠️ Photo upload failed, will store locally");
                }
            } catch (uploadError) {
                console.warn("⚠️ Photo upload error (offline?):", uploadError);
            }

            const businessData = {
                ...values,
                ownerName: values.ownerName || "-",
                category: values.category || undefined,
                kbli: values.kbli || undefined,
                latitude: currentLocation.lat,
                longitude: currentLocation.lng,
                accuracy: currentAccuracy || 0,
                photoUrl: photoUrl, // Use photoUrl instead of photoBlob
                photoBlob: photoUrl ? undefined : photoData, // Only send blob if no URL
                slsCode: slsInfo?.slsCode,
            };

            // 2. Save to backend database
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

            // 3. Save to IndexedDB (local storage) with synced flag
            const localBusiness = {
                ...businessData,
                photo: photoUrl ? "" : photoData, // Clear blob if uploaded successfully
                photoUrl: photoUrl,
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
                    ...values,
                    ownerName: values.ownerName || "-",
                    latitude: currentLocation.lat,
                    longitude: currentLocation.lng,
                    accuracy: currentAccuracy || 0,
                    slsCode: slsInfo?.slsCode,
                    photo: photoData, // Keep photo blob for offline
                    photoUrl: undefined, // No URL yet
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
            <SheetContent side="bottom" className="h-[95vh] sm:h-[90vh] flex flex-col rounded-t-3xl p-0 border-0 shadow-2xl gap-0">
                {/* Header */}
                <div className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-gray-100 px-6 py-4 flex items-center justify-between">
                    <div>
                        <SheetTitle className="text-xl font-heading font-bold text-primary">Data Usaha</SheetTitle>
                        <SheetDescription className="text-gray-500 text-xs">
                            5 field wajib + 3 field opsional
                        </SheetDescription>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => onOpenChange(false)} className="rounded-full hover:bg-gray-100">
                        <X className="w-5 h-5 text-gray-500" />
                    </Button>
                </div>

                <div className="flex-1 overflow-y-auto p-6 bg-gray-50">
                    {/* Photo Preview */}
                    <div className="relative rounded-2xl overflow-hidden shadow-lg mb-8 group ring-4 ring-white">
                        <img
                            src={photoData}
                            alt="Business"
                            className="w-full h-48 object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-primary/80 to-transparent"></div>

                        {currentLocation && (
                            <div className="absolute bottom-4 left-4 right-4 text-white">
                                <div className="flex items-center justify-between mb-2">
                                    <div className="flex items-center gap-2 bg-black/20 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10">
                                        <MapPin className="h-4 w-4 text-accent" />
                                        <span className="text-xs font-mono">
                                            {currentLocation.lat.toFixed(6)}, {currentLocation.lng.toFixed(6)}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-1 bg-accent text-accent-foreground px-2 py-1 rounded-md text-[10px] font-bold shadow-sm">
                                        <span>±{currentAccuracy?.toFixed(0)}m</span>
                                    </div>
                                </div>

                                {/* SLS Detection Status */}
                                {slsInfo ? (
                                    <div className="flex items-start gap-2 text-xs opacity-90">
                                        <CheckCircle2 className="h-4 w-4 text-accent mt-0.5" />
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
                        <form id="business-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">

                            {/* Form - 5 Required Fields + 3 Optional Fields */}
                            <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
                                <h3 className="font-bold text-primary mb-4 flex items-center gap-2">
                                    <div className="w-1 h-4 bg-accent rounded-full"></div>
                                    Informasi Usaha
                                </h3>
                                <p className="text-xs text-gray-500 mb-4">* Wajib diisi</p>
                                <div className="grid grid-cols-1 gap-4">
                                    <FormField control={form.control} name="name" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Nama Usaha *</FormLabel>
                                            <FormControl>
                                                <Input placeholder="Nama usaha" {...field} className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-primary/50" />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )} />

                                    <FormField control={form.control} name="businessActivity" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Kegiatan Usaha *</FormLabel>
                                            <FormControl>
                                                <Textarea placeholder="Jelaskan kegiatan usaha utama..." {...field} className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-primary/50" />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )} />

                                    <FormField control={form.control} name="yearEstablished" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Tahun Usaha Berdiri *</FormLabel>
                                            <FormControl>
                                                <Input
                                                    type="number"
                                                    placeholder="Contoh: 2020"
                                                    {...field}
                                                    onChange={e => field.onChange(parseInt(e.target.value) || new Date().getFullYear())}
                                                    className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-primary/50"
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )} />

                                    <FormField control={form.control} name="address" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Alamat Lengkap *</FormLabel>
                                            <FormControl>
                                                <Textarea placeholder="Nama jalan, RT/RW, No. Rumah" {...field} className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-primary/50 resize-none" />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )} />

                                    <FormField control={form.control} name="phone" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Nomor Telepon *</FormLabel>
                                            <FormControl>
                                                <Input type="tel" placeholder="08..." {...field} className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-primary/50" />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )} />

                                    <FormField control={form.control} name="ownerName" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Nama Pemilik (opsional)</FormLabel>
                                            <FormControl>
                                                <Input placeholder="Nama pemilik usaha" {...field} className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-primary/50" />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )} />

                                    <FormField control={form.control} name="category" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Kategori (opsional)</FormLabel>
                                            <Select onValueChange={field.onChange} value={field.value}>
                                                <FormControl>
                                                    <SelectTrigger className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-primary/50">
                                                        <SelectValue placeholder="Pilih kategori usaha" />
                                                    </SelectTrigger>
                                                </FormControl>
                                                <SelectContent>
                                                    <SelectItem value="UMK">UMK (Usaha Mikro dan Kecil)</SelectItem>
                                                    <SelectItem value="UMB">UMB (Usaha Menengah dan Besar)</SelectItem>
                                                </SelectContent>
                                            </Select>
                                            <FormMessage />
                                        </FormItem>
                                    )} />

                                    <FormField control={form.control} name="kbli" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>KBLI (opsional)</FormLabel>
                                            <Select onValueChange={field.onChange} value={field.value}>
                                                <FormControl>
                                                    <SelectTrigger className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-primary/50">
                                                        <SelectValue placeholder="Pilih kategori KBLI" />
                                                    </SelectTrigger>
                                                </FormControl>
                                                <SelectContent>
                                                    {kbliCategories.map((category) => (
                                                        <SelectItem key={category.code} value={category.code}>
                                                            {category.code} - {category.name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <FormMessage />
                                        </FormItem>
                                    )} />
                                </div>
                            </div>

                            {/* Submit Button */}
                        </form>
                    </Form>
                </div>

                {/* Submit Button - Fixed Footer */}
                <div className="p-4 bg-white border-t border-gray-100 flex gap-3 z-30 flex-none shadow-[0_-4px_20px_-10px_rgba(0,0,0,0.1)]">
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
                        form="business-form"
                        className="flex-1 h-12 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/20 font-bold flex items-center gap-2 justify-center"
                    >
                        <Save className="w-5 h-5" />
                        Simpan Data
                    </Button>
                </div>
            </SheetContent>
        </Sheet>
    );
}

