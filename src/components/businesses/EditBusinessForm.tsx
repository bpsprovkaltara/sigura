"use client";

/**
 * EditBusinessForm Component
 *
 * Form untuk mengedit data usaha yang sudah ada.
 * Menggunakan UI Sheet (Bottom Drawer) yang sama dengan CreateBusinessForm.
 *
 * @component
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
import { Business } from "@/lib/db";
import { useEffect } from "react";
import { useSLSDetection } from "@/hooks/useSLSDetection";
import { Save, X, MapPin, CheckCircle2, Loader2, AlertCircle } from "lucide-react";
import { getPhotoUrl } from "@/lib/photo-utils";

/** 
 * Daftar Kategori KBLI 2025 yang disederhanakan untuk dropdown.
 * Meliputi kategori A sampai U.
 */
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
 * Schema validasi form edit usaha menggunakan Zod.
 * Identik dengan CreateBusinessForm untuk konsistensi.
 */
const editBusinessSchema = z.object({
    // -- 5 Field Wajib --
    name: z.string().min(1, "Nama usaha wajib diisi"),
    businessActivity: z.string().min(1, "Kegiatan usaha wajib diisi"),
    yearEstablished: z.number()
        .min(1900, "Tahun harus valid")
        .max(new Date().getFullYear(), "Tahun tidak boleh melebihi tahun sekarang"),
    address: z.string().min(1, "Alamat wajib diisi"),
    phone: z.string().min(1, "Nomor telepon wajib diisi"),

    // -- Field Opsional (visible) --
    ownerName: z.string().optional(),
    category: z.string().optional(), // Kategori KBLI 2025 (A-U)
    kbli: z.string().optional(), // Kode KBLI 5 digit

    // -- Field Hidden / Default --
    commercialName: z.string().optional(),
    whatsapp: z.string().optional(),
    email: z.string().optional(),
    website: z.string().optional(),
    products: z.string().optional(),
    nib: z.string().optional(),
    status: z.enum(["ACTIVE", "INACTIVE", "CLOSED"]).optional(),

    // -- Koordinat (Read-only/Hidden) --
    latitude: z.number(),
    longitude: z.number(),
});

type EditBusinessFormValues = z.infer<typeof editBusinessSchema>;

interface EditBusinessFormProps {
    /** Status visibilitas sheet */
    open: boolean;
    /** Callback untuk mengubah visibilitas sheet */
    onOpenChange: (open: boolean) => void;
    /** Data awal usaha yang akan diedit */
    initialData?: Business;
    /** Callback saat form disubmit valid */
    onSubmit: (data: EditBusinessFormValues) => void;
    /** Indikator loading saat submit */
    isLoading?: boolean;
}

export function EditBusinessForm({
    open,
    onOpenChange,
    initialData,
    onSubmit,
    isLoading,
}: EditBusinessFormProps) {
    const form = useForm<EditBusinessFormValues>({
        resolver: zodResolver(editBusinessSchema),
        defaultValues: {
            name: "",
            businessActivity: "",
            yearEstablished: new Date().getFullYear(),
            address: "",
            phone: "",
            ownerName: "",
            category: undefined,
            kbli: "",
            commercialName: "-",
            whatsapp: "",
            email: "",
            website: "",
            products: "-",
            nib: "",
            status: "ACTIVE",
            latitude: 0,
            longitude: 0,
        },
    });

    /**
     * Hook untuk mendeteksi SLS (Satuan Lingkungan Setempat) secara otomatis
     * berdasarkan koordinat latitude/longitude yang ada di initialData.
     */
    const { slsInfo, loading: slsLoading } = useSLSDetection(
        initialData?.latitude ?? null,
        initialData?.longitude ?? null
    );

    /**
     * Effect: Mengisi form dengan data awal ketika `initialData` berubah.
     */
    useEffect(() => {
        if (initialData) {
            form.reset({
                name: initialData.name,
                businessActivity: initialData.businessActivity || "",
                yearEstablished: initialData.yearEstablished || new Date().getFullYear(),
                address: initialData.address,
                phone: initialData.phone || "",

                ownerName: initialData.ownerName,
                category: initialData.category || undefined,
                kbli: initialData.kbli || "",

                commercialName: initialData.commercialName || "-",
                whatsapp: initialData.whatsapp || "",
                email: initialData.email || "",
                website: initialData.website || "",
                products: initialData.products || "-",
                nib: initialData.nib || "",
                status: initialData.status as "ACTIVE" | "INACTIVE" | "CLOSED",

                latitude: initialData.latitude,
                longitude: initialData.longitude,
            });
        }
    }, [initialData, form]);

    /**
     * Handler submit form.
     * Memanggil prop `onSubmit` dan menutup sheet jika berhasil.
     */
    const handleSubmit = async (values: EditBusinessFormValues) => {
        try {
            await onSubmit(values);
            onOpenChange(false);
        } catch (error) {
            console.error("Error submitting edit form:", error);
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
                            Edit Data Usaha
                        </SheetTitle>
                        <SheetDescription className="text-gray-500 text-xs">
                            Perbarui informasi data usaha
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
                    {/* Header Image / Map Location Info */}
                    <div className="relative rounded-2xl overflow-hidden shadow-lg mb-8 group ring-4 ring-white bg-slate-100 h-48 flex items-center justify-center">
                        {(initialData?.photoUrl || initialData?.photo) ? (
                            <img
                                src={getPhotoUrl(initialData.photoUrl) || getPhotoUrl(initialData.photo)}
                                className="w-full h-full object-cover"
                                alt="Business"
                            />
                        ) : (
                            <div className="flex flex-col items-center text-slate-400">
                                <MapPin className="h-8 w-8 mb-2" />
                                <span className="text-xs">Lokasi Tersimpan</span>
                            </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-primary/80 via-primary/20 to-transparent" />

                        {/* Location & SLS Info Overlay */}
                        <div className="absolute bottom-4 left-4 right-4 text-white">
                            {/* Koordinat */}
                            <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-2 bg-black/20 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10">
                                    <MapPin className="h-4 w-4 text-accent" />
                                    <span className="text-xs font-mono">
                                        {initialData?.latitude.toFixed(6)}, {initialData?.longitude.toFixed(6)}
                                    </span>
                                </div>
                                <div className="flex items-center gap-1 bg-accent text-accent-foreground px-2 py-1 rounded-md text-[10px] font-bold shadow-sm">
                                    <span>±{initialData?.accuracy?.toFixed(0) || 0}m</span>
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
                                    <span>Memuat info wilayah...</span>
                                </div>
                            ) : (
                                <div className="flex items-center gap-2 text-xs text-yellow-200">
                                    <AlertCircle className="h-3.5 w-3.5" />
                                    <span>Wilayah SLS tidak terdeteksi</span>
                                </div>
                            )}
                        </div>
                    </div>

                    <Form {...form}>
                        <form id="edit-business-form" onSubmit={form.handleSubmit(handleSubmit)} className="space-y-8">
                            {/* Section: Informasi Utama */}
                            <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
                                <h3 className="font-bold text-primary mb-4 flex items-center gap-2">
                                    <div className="w-1 h-4 bg-accent rounded-full" />
                                    Informasi Utama
                                </h3>

                                <div className="grid grid-cols-1 gap-4">
                                    <FormField
                                        control={form.control}
                                        name="name"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Nama Usaha *</FormLabel>
                                                <FormControl>
                                                    <Input placeholder="Nama usaha" {...field} className="rounded-xl border-gray-200 bg-gray-50" />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />

                                    <FormField
                                        control={form.control}
                                        name="businessActivity"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Kegiatan Usaha *</FormLabel>
                                                <FormControl>
                                                    <Textarea placeholder="Deskrpsi kegiatan..." {...field} className="rounded-xl border-gray-200 bg-gray-50" />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />

                                    <FormField
                                        control={form.control}
                                        name="yearEstablished"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Tahun Berdiri *</FormLabel>
                                                <FormControl>
                                                    <Input
                                                        type="number"
                                                        {...field}
                                                        onChange={e => field.onChange(parseInt(e.target.value))}
                                                        className="rounded-xl border-gray-200 bg-gray-50"
                                                    />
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
                                                <FormLabel>Alamat Lengkap *</FormLabel>
                                                <FormControl>
                                                    <Textarea placeholder="Jalan, RT/RW..." {...field} className="rounded-xl border-gray-200 bg-gray-50 resize-none" />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />

                                    <FormField
                                        control={form.control}
                                        name="phone"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Nomor Telepon *</FormLabel>
                                                <FormControl>
                                                    <Input type="tel" placeholder="08..." {...field} className="rounded-xl border-gray-200 bg-gray-50" />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                </div>
                            </div>

                            {/* Section: Detail Tambahan */}
                            <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
                                <h3 className="font-bold text-primary mb-4 flex items-center gap-2">
                                    <div className="w-1 h-4 bg-orange-400 rounded-full" />
                                    Detail Tambahan
                                </h3>

                                <div className="grid grid-cols-1 gap-4">
                                    <FormField
                                        control={form.control}
                                        name="ownerName"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Nama Pemilik</FormLabel>
                                                <FormControl>
                                                    <Input placeholder="Nama pemilik..." {...field} className="rounded-xl border-gray-200 bg-gray-50" />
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
                                                <FormLabel>Kategori KBLI 2025</FormLabel>
                                                <Select onValueChange={field.onChange} value={field.value}>
                                                    <FormControl>
                                                        <SelectTrigger className="rounded-xl border-gray-200 bg-gray-50">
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

                                    <FormField
                                        control={form.control}
                                        name="status"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Status Usaha</FormLabel>
                                                <Select onValueChange={field.onChange} value={field.value}>
                                                    <FormControl>
                                                        <SelectTrigger className="rounded-xl border-gray-200 bg-gray-50">
                                                            <SelectValue placeholder="Pilih status..." />
                                                        </SelectTrigger>
                                                    </FormControl>
                                                    <SelectContent>
                                                        <SelectItem value="ACTIVE">Aktif</SelectItem>
                                                        <SelectItem value="INACTIVE">Tutup Sementara</SelectItem>
                                                        <SelectItem value="CLOSED">Tutup Permanen</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />

                                    <FormField
                                        control={form.control}
                                        name="kbli"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Kode KBLI (5 digit)</FormLabel>
                                                <FormControl>
                                                    <Input placeholder="Contoh: 47111" maxLength={5} {...field} className="rounded-xl border-gray-200 bg-gray-50" />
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

                {/* Footer Buttons */}
                <div className="p-4 pb-8 md:pb-4 bg-white border-t border-gray-100 flex gap-3 z-30 flex-none shadow-[0_-4px_20px_-10px_rgba(0,0,0,0.1)] pb-safe">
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
                        form="edit-business-form"
                        className="flex-1 h-12 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/20 font-bold flex items-center gap-2 justify-center"
                        disabled={isLoading}
                    >
                        <Save className="w-5 h-5" />
                        Simpan Perubahan
                    </Button>
                </div>
            </SheetContent>
        </Sheet>
    );
}
