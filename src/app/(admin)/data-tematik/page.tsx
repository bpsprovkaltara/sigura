"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Loader2, MapIcon, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {
    DRILL_LEVELS,
    gisPost,
    useVersions,
    type AreaLevel,
    type ThematicCommitResult,
    type ThematicDryRunResult,
} from "@/lib/gis-client";

const LEVEL_LABEL: Record<string, string> = {
    PROVINSI: "Provinsi",
    KABUPATEN: "Kabupaten/Kota",
    KECAMATAN: "Kecamatan",
    DESA: "Desa/Kelurahan",
    SLS: "SLS",
};

interface ColumnMapping {
    key: string;
    label: string;
    type: "number" | "string";
    unit: string;
    include: boolean;
}

export default function DataTematikPage() {
    const versions = useVersions();
    const [versionCode, setVersionCode] = useState<string>("");
    const [dryRun, setDryRun] = useState<ThematicDryRunResult | null>(null);
    const [result, setResult] = useState<ThematicCommitResult | null>(null);

    // State mapping (langkah 2)
    const [name, setName] = useState("");
    const [source, setSource] = useState("");
    const [joinColumn, setJoinColumn] = useState("");
    const [level, setLevel] = useState<AreaLevel | "">("");
    const [columns, setColumns] = useState<ColumnMapping[]>([]);

    const dryRunMut = useMutation({
        mutationFn: (fd: FormData) => gisPost<ThematicDryRunResult>("/thematic/import", fd),
        onSuccess: (res) => {
            setDryRun(res);
            setJoinColumn(res.suggestedJoinColumn ?? "");
            setColumns(
                res.columns.map((c) => ({
                    key: c.key,
                    label: c.label,
                    type: c.type,
                    unit: "",
                    // kolom join & kolom string default tidak diikutkan sebagai indikator
                    include: c.type === "number" && c.key !== res.suggestedJoinColumn,
                }))
            );
        },
        onError: (e: Error) => toast.error(`Upload gagal: ${e.message}`),
    });

    const commitMut = useMutation({
        mutationFn: () =>
            gisPost<ThematicCommitResult>(`/thematic/import/${dryRun!.importId}/commit`, {
                name,
                source: source || undefined,
                joinColumn,
                level,
                columns: columns
                    .filter((c) => c.include && c.key !== joinColumn)
                    .map((c) => ({
                        key: c.key,
                        label: c.label,
                        type: c.type,
                        unit: c.unit || undefined,
                    })),
            }),
        onSuccess: (res) => {
            setResult(res);
            toast.success(`Dataset tersimpan — ${res.rowCount} baris`);
        },
        onError: (e: Error) => toast.error(`Commit gagal: ${e.message}`),
    });

    function onUpload(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        fd.set("version", versionCode);
        dryRunMut.mutate(fd);
    }

    function reset() {
        setDryRun(null);
        setResult(null);
        setName("");
        setSource("");
        setJoinColumn("");
        setLevel("");
        setColumns([]);
    }

    const commitDisabled =
        !name || !joinColumn || !level || !columns.some((c) => c.include && c.key !== joinColumn);

    return (
        <div className="container mx-auto flex max-w-4xl flex-col gap-6 p-4">
            <div>
                <h1 className="text-2xl font-bold">Import Data Tematik</h1>
                <p className="text-sm text-muted-foreground">
                    Excel/CSV per tingkat wilayah — kolom join dicocokkan ke kode wilayah versi
                    wilkerstat terpilih, lalu tampil di Peta Tematik.
                </p>
            </div>

            {/* Langkah 1: upload */}
            {!dryRun && (
                <Card>
                    <CardHeader>
                        <CardTitle>Langkah 1 — Upload File</CardTitle>
                        <CardDescription>
                            Baris = wilayah. Satu kolom berisi kode wilayah (idsls/kode BPS) sesuai
                            level agregasi data.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={onUpload} className="flex flex-col gap-4">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="flex flex-col gap-1.5">
                                    <Label>Versi wilkerstat</Label>
                                    <Select value={versionCode} onValueChange={setVersionCode}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Pilih versi" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {versions.data?.map((v) => (
                                                <SelectItem key={v.id} value={v.code}>
                                                    {v.code} {v.status === "ACTIVE" && "● aktif"}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <Label htmlFor="file">File Excel/CSV</Label>
                                    <Input
                                        id="file"
                                        name="file"
                                        type="file"
                                        accept=".xlsx,.xls,.csv"
                                        required
                                    />
                                </div>
                            </div>
                            <Button
                                type="submit"
                                disabled={!versionCode || dryRunMut.isPending}
                                className="w-fit"
                            >
                                {dryRunMut.isPending ? (
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                ) : (
                                    <Upload className="mr-2 h-4 w-4" />
                                )}
                                Upload & Analisis
                            </Button>
                        </form>
                    </CardContent>
                </Card>
            )}

            {/* Langkah 2: mapping */}
            {dryRun && !result && (
                <>
                    <Card>
                        <CardHeader>
                            <CardTitle>Langkah 2 — Mapping Kolom</CardTitle>
                            <CardDescription>
                                {dryRun.rowCount} baris terbaca.{" "}
                                {dryRun.unmatchedCodes.length > 0 && (
                                    <span className="text-amber-600 dark:text-amber-400">
                                        {dryRun.unmatchedCodes.length} kode tidak cocok (akan
                                        dilewati): {dryRun.unmatchedCodes.slice(0, 5).join(", ")}
                                        {dryRun.unmatchedCodes.length > 5 && "…"}
                                    </span>
                                )}
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-4">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="flex flex-col gap-1.5">
                                    <Label htmlFor="name">Nama dataset</Label>
                                    <Input
                                        id="name"
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        placeholder="mis. Jumlah UMKM per Kabupaten 2026"
                                    />
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <Label htmlFor="source">Sumber (opsional)</Label>
                                    <Input
                                        id="source"
                                        value={source}
                                        onChange={(e) => setSource(e.target.value)}
                                        placeholder="mis. Dinas Koperasi & UKM"
                                    />
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <Label>Kolom kode wilayah (join)</Label>
                                    <Select value={joinColumn} onValueChange={setJoinColumn}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Pilih kolom" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {dryRun.columns.map((c) => (
                                                <SelectItem key={c.key} value={c.key}>
                                                    {c.key}
                                                    {c.key === dryRun.suggestedJoinColumn &&
                                                        " (disarankan)"}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <Label>Level agregasi</Label>
                                    <Select
                                        value={level}
                                        onValueChange={(v) => setLevel(v as AreaLevel)}
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder="Pilih level" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {DRILL_LEVELS.map((l) => (
                                                <SelectItem key={l} value={l}>
                                                    {LEVEL_LABEL[l]}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            <div>
                                <Label className="mb-2 block">Kolom indikator</Label>
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead className="w-10">Ikut</TableHead>
                                            <TableHead>Kolom</TableHead>
                                            <TableHead>Tipe</TableHead>
                                            <TableHead>Label tampilan</TableHead>
                                            <TableHead>Satuan</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {columns
                                            .filter((c) => c.key !== joinColumn)
                                            .map((c) => (
                                                <TableRow key={c.key}>
                                                    <TableCell>
                                                        <input
                                                            type="checkbox"
                                                            checked={c.include}
                                                            onChange={(e) =>
                                                                setColumns((cols) =>
                                                                    cols.map((x) =>
                                                                        x.key === c.key
                                                                            ? {
                                                                                  ...x,
                                                                                  include:
                                                                                      e.target.checked,
                                                                              }
                                                                            : x
                                                                    )
                                                                )
                                                            }
                                                        />
                                                    </TableCell>
                                                    <TableCell className="font-mono text-xs">
                                                        {c.key}
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge variant="outline">{c.type}</Badge>
                                                    </TableCell>
                                                    <TableCell>
                                                        <Input
                                                            className="h-8"
                                                            value={c.label}
                                                            disabled={!c.include}
                                                            onChange={(e) =>
                                                                setColumns((cols) =>
                                                                    cols.map((x) =>
                                                                        x.key === c.key
                                                                            ? { ...x, label: e.target.value }
                                                                            : x
                                                                    )
                                                                )
                                                            }
                                                        />
                                                    </TableCell>
                                                    <TableCell>
                                                        <Input
                                                            className="h-8 w-24"
                                                            value={c.unit}
                                                            disabled={!c.include}
                                                            placeholder="unit"
                                                            onChange={(e) =>
                                                                setColumns((cols) =>
                                                                    cols.map((x) =>
                                                                        x.key === c.key
                                                                            ? { ...x, unit: e.target.value }
                                                                            : x
                                                                    )
                                                                )
                                                            }
                                                        />
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                    </TableBody>
                                </Table>
                            </div>

                            <div className="flex gap-2">
                                <Button variant="outline" onClick={reset}>
                                    <ArrowLeft className="mr-2 h-4 w-4" />
                                    Ulangi upload
                                </Button>
                                <Button
                                    disabled={commitDisabled || commitMut.isPending}
                                    onClick={() => commitMut.mutate()}
                                >
                                    {commitMut.isPending && (
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    )}
                                    Simpan Dataset
                                </Button>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Preview ({Math.min(dryRun.preview.length, 20)} baris pertama)</CardTitle>
                        </CardHeader>
                        <CardContent className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        {dryRun.columns.map((c) => (
                                            <TableHead key={c.key}>{c.key}</TableHead>
                                        ))}
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {dryRun.preview.map((row, i) => (
                                        <TableRow key={i}>
                                            {dryRun.columns.map((c) => (
                                                <TableCell key={c.key}>
                                                    {String(row[c.key] ?? "")}
                                                </TableCell>
                                            ))}
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </>
            )}

            {/* Selesai */}
            {result && (
                <Card>
                    <CardHeader>
                        <CardTitle>Dataset Tersimpan</CardTitle>
                        <CardDescription>
                            {result.rowCount} baris masuk
                            {result.unmatchedCodes.length > 0 &&
                                ` · ${result.unmatchedCodes.length} kode dilewati`}
                            {result.duplicateCodes.length > 0 &&
                                ` · ${result.duplicateCodes.length} duplikat (baris terakhir dipakai)`}
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="flex gap-2">
                        <Button asChild>
                            <Link href="/peta-tematik">
                                <MapIcon className="mr-2 h-4 w-4" />
                                Lihat di Peta Tematik
                            </Link>
                        </Button>
                        <Button variant="outline" onClick={reset}>
                            Import lagi
                        </Button>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
