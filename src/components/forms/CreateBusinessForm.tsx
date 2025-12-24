"use client";

/**
 * CreateBusinessForm Component
 *
 * Form lengkap untuk membuat data usaha baru saat geotagging.
 * Ditampilkan sebagai Sheet bottom drawer setelah user mengambil foto.
 * Termasuk preview foto, deteksi SLS otomatis, dan upload ke server.
 *
 * @component
 * @example
 * <CreateBusinessForm
 *   open={showForm}
 *   onOpenChange={setShowForm}
 *   photoData={capturedPhoto}
 * />
 */

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useState } from "react";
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
import { db, Category } from "@/lib/db";
import { useMapStore } from "@/store/useMapStore";
import { useSLSDetection } from "@/hooks/useSLSDetection";
import { MapPin, CheckCircle2, Loader2, AlertCircle, Save, X, ChevronDown } from "lucide-react";
import { toast } from "sonner";

/** Kategori KBLI 2025 */
const KBLI_CATEGORIES = [
    { value: "A", label: "A - Pertanian, Kehutanan dan Perikanan" },
    { value: "B", label: "B - Pertambangan dan Penggalian" },
    { value: "C", label: "C - Industri Pengolahan" },
    { value: "D", label: "D - Pengadaan Listrik, Gas, Uap/Air Panas dan Udara Dingin" },
    { value: "E", label: "E - Treatment Air, Air Limbah, Sampah dan Remediasi" },
    { value: "F", label: "F - Konstruksi" },
    { value: "G", label: "G - Perdagangan Besar dan Eceran; Reparasi Mobil dan Motor" },
    { value: "H", label: "H - Pengangkutan dan Pergudangan" },
    { value: "I", label: "I - Penyediaan Akomodasi dan Makan Minum" },
    { value: "J", label: "J - Informasi dan Komunikasi" },
    { value: "K", label: "K - Aktivitas Keuangan dan Asuransi" },
    { value: "L", label: "L - Real Estat" },
    { value: "M", label: "M - Aktivitas Profesional, Ilmiah dan Teknis" },
    { value: "N", label: "N - Aktivitas Penyewaan, Ketenagakerjaan, Agen Perjalanan" },
    { value: "O", label: "O - Administrasi Pemerintahan dan Jaminan Sosial" },
    { value: "P", label: "P - Pendidikan" },
    { value: "Q", label: "Q - Aktivitas Kesehatan dan Sosial" },
    { value: "R", label: "R - Kesenian, Hiburan dan Rekreasi" },
    { value: "S", label: "S - Aktivitas Jasa Lainnya" },
    { value: "T", label: "T - Aktivitas Rumah Tangga" },
    { value: "U", label: "U - Aktivitas Badan Internasional" },
] as const;

/**
 * Schema validasi form pembuatan usaha baru
 *
 * Field Wajib (5):
 * - name: Nama usaha
 * - businessActivity: Kegiatan usaha utama
 * - yearEstablished: Tahun berdiri
 * - address: Alamat lengkap
 * - phone: Nomor telepon
 *
 * Field Opsional (3 visible):
 * - ownerName: Nama pemilik
 * - category: UMK/UMB
 * - kbli: Kode KBLI
 *
 * Field Hidden (default values):
 * - commercialName, whatsapp, email, website, products, nib, status
 */
const createBusinessSchema = z.object({
    // 5 Field Wajib
    name: z.string().min(1, "Nama usaha wajib diisi"),
    businessActivity: z.string().min(1, "Kegiatan usaha wajib diisi"),
    yearEstablished: z.number()
        .min(1900, "Tahun harus valid")
        .max(new Date().getFullYear(), "Tahun tidak boleh melebihi tahun sekarang"),
    address: z.string().min(1, "Alamat wajib diisi"),
    phone: z.string().min(1, "Nomor telepon wajib diisi"),

    // Field Opsional (visible) - Detail Tambahan
    ownerName: z.string().optional(),
    category: z.string().optional(), // Kategori KBLI 2025 (A-U)
    kbli: z.string().optional(), // Kode KBLI 5 digit

    // Field Hidden (dengan default)
    commercialName: z.string().optional(),
    whatsapp: z.string().optional(),
    email: z.string().optional(),
    website: z.string().optional(),
    products: z.string().optional(),
    nib: z.string().optional(),
    status: z.enum(["ACTIVE", "INACTIVE", "CLOSED"]).optional(),
});

/** Type inference dari schema */
type CreateBusinessFormValues = z.infer<typeof createBusinessSchema>;

/** Props untuk CreateBusinessForm */
interface CreateBusinessFormProps {
    /** Status visibility sheet */
    open: boolean;
    /** Callback untuk mengubah visibility */
    onOpenChange: (open: boolean) => void;
    /** Data foto dalam format base64 */
    photoData: string;
}

export function CreateBusinessForm({ open, onOpenChange, photoData }: CreateBusinessFormProps) {
    const { currentLocation, currentAccuracy, addBusiness } = useMapStore();
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Auto-detect SLS berdasarkan lokasi saat ini
    const { slsInfo, loading: slsLoading } = useSLSDetection(
        currentLocation?.lat ?? null,
        currentLocation?.lng ?? null
    );

    const form = useForm<CreateBusinessFormValues>({
        resolver: zodResolver(createBusinessSchema),
        defaultValues: {
            name: "",
            businessActivity: "",
            yearEstablished: new Date().getFullYear(),
            address: "",
            phone: "",
            // Field opsional visible - Detail Tambahan
            ownerName: "",
            category: undefined, // Kategori KBLI 2025 (A-U)
            kbli: "",
            // Field hidden dengan default
            commercialName: "-",
            whatsapp: "",
            email: "",
            website: "",
            products: "-",
            nib: "",
            status: "ACTIVE",
        },
    });

    /**
     * Handler submit form
     * 1. Upload foto ke server (jika online)
     * 2. Simpan ke database backend
     * 3. Simpan ke IndexedDB (local storage)
     * 4. Handle offline mode dengan menyimpan hanya ke local
     */
    const onSubmit = async (values: CreateBusinessFormValues) => {
        if (!currentLocation) {
            toast.error("Lokasi Tidak Tersedia", {
                description: "Pastikan GPS aktif dan izin lokasi diberikan.",
            });
            return;
        }

        if (isSubmitting) {
            return; // Prevent double submission
        }

        setIsSubmitting(true);

        try {
            // Step 1: Upload foto ke server
            let photoUrl: string | undefined;

            try {
                console.log("📤 Uploading photo...");
                const uploadResponse = await fetch("/api/upload", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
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

            // Step 2: Siapkan data untuk disimpan
            const businessData = {
                ...values,
                ownerName: values.ownerName || "-",
                category: values.category || undefined,
                kbli: values.kbli || undefined,
                latitude: currentLocation.lat,
                longitude: currentLocation.lng,
                accuracy: currentAccuracy || 0,
                photoUrl: photoUrl,
                photoBlob: photoUrl ? undefined : photoData,
                slsCode: slsInfo?.slsCode,
            };

            // Step 3: Simpan ke database backend
            const response = await fetch("/api/businesses", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(businessData),
            });

            if (!response.ok) {
                console.error("❌ API Error Status:", response.status, response.statusText);
                const errorData = await response.json();
                console.error("❌ API Error Body:", errorData);
                throw new Error(errorData.error || "Gagal menyimpan ke database");
            }

            const savedBusiness = await response.json();
            console.log("✅ Business saved to database:", savedBusiness);
            console.log("   Server ID (CUID):", savedBusiness.id);

            // Step 4: Simpan ke IndexedDB dengan flag synced dan serverId
            const localBusiness = {
                ...businessData,
                serverId: savedBusiness.id, // ✅ Simpan server ID dari response
                category: businessData.category as Category | undefined,
                photo: photoUrl ? "" : photoData,
                photoUrl: photoUrl,
                createdAt: new Date(),
                isSynced: true,
                syncedAt: new Date(),
            };

            console.log("💾 Saving to IndexedDB with serverId:", localBusiness.serverId);
            const id = await db.businesses.add(localBusiness);
            addBusiness({ ...localBusiness, id: Number(id) });
            console.log("✅ Saved to IndexedDB with local ID:", id);

            form.reset();
            onOpenChange(false);
            toast.success("Data Berhasil Disimpan", {
                description: "Data usaha baru telah berhasil ditambahkan.",
                duration: 4000,
                icon: <CheckCircle2 className="w-5 h-5 text-green-500" />,
            });

        } catch (error) {
            console.error("Error saving business:", error);

            // Fallback: Simpan ke IndexedDB saja (offline mode)
            try {
                const localBusiness = {
                    ...values,
                    ownerName: values.ownerName || "-",
                    category: values.category as Category | undefined,
                    latitude: currentLocation.lat,
                    longitude: currentLocation.lng,
                    accuracy: currentAccuracy || 0,
                    slsCode: slsInfo?.slsCode,
                    photo: photoData,
                    photoUrl: undefined,
                    createdAt: new Date(),
                    isSynced: false,
                };

                const id = await db.businesses.add(localBusiness);
                addBusiness({ ...localBusiness, id: Number(id) });

                form.reset();
                onOpenChange(false);
                toast.warning("Tersimpan Secara Lokal", {
                    description: "Data tersimpan di perangkat dan akan disinkronkan saat online.",
                    duration: 5000,
                    action: {
                        label: "Info",
                        onClick: () => console.log("Offline storage info clicked"),
                    }
                });
            } catch (localError) {
                console.error("Error saving to IndexedDB:", localError);
                toast.error("Gagal Menyimpan Data", {
                    description: "Terjadi kesalahan saat menyimpan data ke penyimpanan lokal.",
                });
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent
                side="bottom"
                className="h-[95dvh] sm:h-[90vh] flex flex-col rounded-t-3xl p-0 border-0 shadow-2xl gap-0"
            >
                {/* Header */}
                <div className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-gray-100 px-6 py-4 flex items-center justify-between">
                    <div>
                        <SheetTitle className="text-xl font-heading font-bold text-primary">
                            Data Usaha
                        </SheetTitle>
                        <SheetDescription className="text-gray-500 text-xs">
                            5 field wajib + 3 field opsional
                        </SheetDescription>
                    </div>
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onOpenChange(false)}
                        className="rounded-full hover:bg-gray-100"
                    >
                        <X className="w-5 h-5 text-gray-500" />
                    </Button>
                </div>

                {/* Scrollable Content */}
                <div className="flex-1 overflow-y-auto p-6 bg-gray-50">
                    {/* Photo Preview dengan Info Lokasi */}
                    <div className="relative rounded-2xl overflow-hidden shadow-lg mb-8 group ring-4 ring-white">
                        <img
                            src={photoData}
                            alt="Business"
                            className="w-full h-48 object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-primary/80 via-primary/20 to-transparent" />

                        {currentLocation && (
                            <div className="absolute bottom-4 left-4 right-4 text-white">
                                {/* Koordinat & Akurasi */}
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
                                            <p className="font-light opacity-80">
                                                {slsInfo.desa}, {slsInfo.kecamatan}, {slsInfo.kabupaten}
                                            </p>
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

                    {/* Form Fields */}
                    <Form {...form}>
                        <form id="business-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
                            <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
                                <h3 className="font-bold text-primary mb-4 flex items-center gap-2">
                                    <div className="w-1 h-4 bg-accent rounded-full" />
                                    Informasi Usaha
                                </h3>
                                <p className="text-xs text-gray-500 mb-4">* Wajib diisi</p>

                                <div className="grid grid-cols-1 gap-4">
                                    {/* Nama Usaha */}
                                    <FormField
                                        control={form.control}
                                        name="name"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Nama Usaha *</FormLabel>
                                                <FormControl>
                                                    <Input
                                                        placeholder="Nama usaha"
                                                        {...field}
                                                        className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-primary/50"
                                                    />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />

                                    {/* Kegiatan Usaha */}
                                    <FormField
                                        control={form.control}
                                        name="businessActivity"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Kegiatan Usaha *</FormLabel>
                                                <FormControl>
                                                    <Textarea
                                                        placeholder="Jelaskan kegiatan usaha utama..."
                                                        {...field}
                                                        className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-primary/50"
                                                    />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />

                                    {/* Tahun Berdiri */}
                                    <FormField
                                        control={form.control}
                                        name="yearEstablished"
                                        render={({ field }) => (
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
                                        )}
                                    />

                                    {/* Alamat */}
                                    <FormField
                                        control={form.control}
                                        name="address"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Alamat Lengkap *</FormLabel>
                                                <FormControl>
                                                    <Textarea
                                                        placeholder="Nama jalan, RT/RW, No. Rumah"
                                                        {...field}
                                                        className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-primary/50 resize-none"
                                                    />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />

                                    {/* Nomor Telepon */}
                                    <FormField
                                        control={form.control}
                                        name="phone"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Nomor Telepon *</FormLabel>
                                                <FormControl>
                                                    <Input
                                                        type="tel"
                                                        placeholder="08..."
                                                        {...field}
                                                        className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-primary/50"
                                                    />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                </div>
                            </div>

                            {/* Detail Tambahan */}
                            <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
                                <h3 className="font-bold text-primary mb-4 flex items-center gap-2">
                                    <div className="w-1 h-4 bg-secondary rounded-full" />
                                    Detail Tambahan
                                </h3>
                                <p className="text-xs text-gray-500 mb-4">Opsional - dapat dikosongkan</p>

                                <div className="grid grid-cols-1 gap-4">
                                    {/* Nama Pemilik */}
                                    <FormField
                                        control={form.control}
                                        name="ownerName"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Nama Pemilik/Penanggung Jawab</FormLabel>
                                                <FormControl>
                                                    <Input
                                                        placeholder="Nama lengkap pemilik"
                                                        {...field}
                                                        className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-primary/50"
                                                    />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />


                                    {/* Kategori KBLI 2025 */}
                                    <FormField
                                        control={form.control}
                                        name="category"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Kategori KBLI 2025</FormLabel>
                                                <Select onValueChange={field.onChange} value={field.value}>
                                                    <FormControl>
                                                        <SelectTrigger className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white">
                                                            <SelectValue placeholder="Pilih kategori KBLI" />
                                                        </SelectTrigger>
                                                    </FormControl>
                                                    <SelectContent className="max-h-60">
                                                        {KBLI_CATEGORIES.map((cat) => (
                                                            <SelectItem key={cat.value} value={cat.value}>
                                                                {cat.label}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />

                                    {/* Kode KBLI Spesifik */}
                                    <FormField
                                        control={form.control}
                                        name="kbli"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Kode KBLI (5 digit)</FormLabel>
                                                <FormControl>
                                                    <Input
                                                        placeholder="Contoh: 47111"
                                                        maxLength={5}
                                                        {...field}
                                                        className="rounded-xl border-gray-200 bg-gray-50 focus:bg-white transition-all focus:ring-2 focus:ring-primary/50"
                                                    />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                </div>
                            </div>
                        </form>
                    </Form>
                </div>

                {/* Fixed Footer dengan Action Buttons */}
                <div className="p-4 pb-8 md:pb-4 bg-white border-t border-gray-100 flex gap-3 z-30 flex-none shadow-[0_-4px_20px_-10px_rgba(0,0,0,0.1)] pb-safe">
                    <Button
                        type="button"
                        variant="outline"
                        className="flex-1 h-12 rounded-full border-gray-300 text-gray-700 hover:bg-gray-50 font-medium"
                        onClick={() => onOpenChange(false)}
                        disabled={isSubmitting}
                    >
                        Batal
                    </Button>
                    <Button
                        type="submit"
                        form="business-form"
                        className="flex-1 h-12 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/20 font-bold flex items-center gap-2 justify-center"
                        disabled={isSubmitting}
                    >
                        {isSubmitting ? (
                            <>
                                <Loader2 className="w-5 h-5 animate-spin" />
                                Menyimpan...
                            </>
                        ) : (
                            <>
                                <Save className="w-5 h-5" />
                                Simpan Data
                            </>
                        )}
                    </Button>
                </div>
            </SheetContent>
        </Sheet>
    );
}
