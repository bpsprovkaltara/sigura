"use client";

import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {
    gisPost,
    useVersions,
    type GisVersion,
    type ImportWilkerstatResult,
} from "@/lib/gis-client";

const STATUS_VARIANT: Record<GisVersion["status"], "default" | "secondary" | "outline"> = {
    ACTIVE: "default",
    DRAFT: "outline",
    ARCHIVED: "secondary",
};

export default function WilkerstatPage() {
    const queryClient = useQueryClient();
    const versions = useVersions();
    const formRef = useRef<HTMLFormElement>(null);
    const [lastResult, setLastResult] = useState<ImportWilkerstatResult | null>(null);

    const importMut = useMutation({
        mutationFn: (fd: FormData) => gisPost<ImportWilkerstatResult>("/wilkerstat/import", fd),
        onSuccess: (res) => {
            setLastResult(res);
            toast.success(`Versi ${res.code} ter-import (DRAFT)`);
            formRef.current?.reset();
            queryClient.invalidateQueries({ queryKey: ["gis", "versions"] });
        },
        onError: (e: Error) => toast.error(`Import gagal: ${e.message}`),
    });

    const activateMut = useMutation({
        mutationFn: (id: string) => gisPost(`/wilkerstat/import/${id}/activate`, {}),
        onSuccess: () => {
            toast.success("Versi diaktifkan");
            queryClient.invalidateQueries({ queryKey: ["gis", "versions"] });
        },
        onError: (e: Error) => toast.error(`Aktivasi gagal: ${e.message}`),
    });

    function onSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        importMut.mutate(new FormData(e.currentTarget));
    }

    return (
        <div className="container mx-auto flex max-w-4xl flex-col gap-6 p-4">
            <div>
                <h1 className="text-2xl font-bold">Master Wilayah (Wilkerstat)</h1>
                <p className="text-sm text-muted-foreground">
                    Import dump FRS-MFD per semester. Versi DRAFT bisa di-reimport; aktivasi
                    meng-archive versi aktif sebelumnya.
                </p>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Import Versi Baru</CardTitle>
                    <CardDescription>
                        Dump GeoJSON SLS-level (idsls 14 digit) + opsional file bridge CSV
                        (fromCode,toCode,type). Proses ±3 menit — jangan tutup halaman.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form ref={formRef} onSubmit={onSubmit} className="flex flex-col gap-4">
                        <div className="grid gap-4 sm:grid-cols-3">
                            <div className="flex flex-col gap-1.5">
                                <Label htmlFor="code">Kode versi</Label>
                                <Input
                                    id="code"
                                    name="code"
                                    placeholder="2026.1"
                                    pattern="\d{4}\.[12]"
                                    title='Format "TAHUN.SEMESTER", mis. 2026.1'
                                    required
                                />
                            </div>
                            <div className="flex flex-col gap-1.5">
                                <Label htmlFor="dump">Dump GeoJSON</Label>
                                <Input id="dump" name="dump" type="file" accept=".geojson,.json" required />
                            </div>
                            <div className="flex flex-col gap-1.5">
                                <Label htmlFor="bridge">Bridge CSV (opsional)</Label>
                                <Input id="bridge" name="bridge" type="file" accept=".csv" />
                            </div>
                        </div>
                        <Button type="submit" disabled={importMut.isPending} className="w-fit">
                            {importMut.isPending ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Mengimpor… (±3 menit)
                                </>
                            ) : (
                                <>
                                    <Upload className="mr-2 h-4 w-4" />
                                    Import
                                </>
                            )}
                        </Button>
                    </form>
                    {lastResult && (
                        <p className="mt-3 text-sm text-muted-foreground">
                            Hasil {lastResult.code}:{" "}
                            {Object.entries(lastResult.areaCounts)
                                .map(([lvl, n]) => `${lvl} ${n}`)
                                .join(" · ")}
                            {lastResult.bridgeRows > 0 && ` · bridge ${lastResult.bridgeRows} baris`}
                        </p>
                    )}
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Daftar Versi</CardTitle>
                </CardHeader>
                <CardContent>
                    {versions.isLoading && <p className="text-sm text-muted-foreground">Memuat…</p>}
                    {versions.isError && (
                        <p className="text-sm text-destructive">
                            Gagal memuat versi — cek GIS service. ({(versions.error as Error).message})
                        </p>
                    )}
                    {versions.data && (
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Kode</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead>Sumber</TableHead>
                                    <TableHead>Diaktifkan</TableHead>
                                    <TableHead />
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {versions.data.map((v) => (
                                    <TableRow key={v.id}>
                                        <TableCell className="font-medium">{v.code}</TableCell>
                                        <TableCell>
                                            <Badge variant={STATUS_VARIANT[v.status]}>{v.status}</Badge>
                                        </TableCell>
                                        <TableCell className="text-muted-foreground">
                                            {v.sourceFile ?? "—"}
                                        </TableCell>
                                        <TableCell className="text-muted-foreground">
                                            {v.importedAt
                                                ? new Date(v.importedAt).toLocaleDateString("id-ID")
                                                : "—"}
                                        </TableCell>
                                        <TableCell className="text-right">
                                            {v.status === "DRAFT" && (
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    disabled={activateMut.isPending}
                                                    onClick={() => activateMut.mutate(v.id)}
                                                >
                                                    Aktifkan
                                                </Button>
                                            )}
                                        </TableCell>
                                    </TableRow>
                                ))}
                                {versions.data.length === 0 && (
                                    <TableRow>
                                        <TableCell colSpan={5} className="text-muted-foreground">
                                            Belum ada versi — import dump pertama di atas.
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
