"use client";

/** Tab Import — wizard upload data tematik (template unduh + dry-run + mapping), berbagi versi wilkerstat dengan tab Peta/Tabel. */

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Download, Loader2, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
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
import { useThematicMapStore } from "@/modules/thematic/store";
import {
    DRILL_LEVELS,
    gisPost,
    thematicTemplateUrl,
    useAreaList,
    useDatasets,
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
    SUB_SLS: "Sub-SLS",
};

const ALL = "__all__";

interface ColumnMapping {
    key: string;
    label: string;
    type: "number" | "string";
    unit: string;
    include: boolean;
}

/** Kartu unduh template — kode+nama wilayah terisi dari master, tinggal isi indikator. */
function TemplateCard({ versionCode }: { versionCode: string }) {
    const [level, setLevel] = useState<AreaLevel>("KABUPATEN");
    const [kab, setKab] = useState(ALL);
    const [kec, setKec] = useState(ALL);
    const [desa, setDesa] = useState(ALL);

    const kabOptions = useAreaList({ version: versionCode || null, level: "KABUPATEN", page: 1, pageSize: 200 });
    const kecOptions = useAreaList({
        version: versionCode || null,
        level: "KECAMATAN",
        parent: kab !== ALL ? kab : undefined,
        page: 1,
        pageSize: 200,
    });
    const desaOptions = useAreaList({
        version: versionCode || null,
        level: "DESA",
        parent: kec !== ALL ? kec : undefined,
        page: 1,
        pageSize: 200,
    });

    // ponytail: cascade cuma sampai Desa (SLS discope via Desa, SUB_SLS/KABUPATEN/PROVINSI whole-version) —
    // scoping SUB_SLS butuh selector SLS 14-digit, tambah kalau template SUB_SLS per-SLS pernah diminta.
    let parent: string | undefined;
    if (level === "KECAMATAN" && kab !== ALL) parent = kab;
    else if (level === "DESA" && kec !== ALL) parent = kec;
    else if (level === "SLS" && desa !== ALL) parent = desa;

    function onLevelChange(v: string) {
        setLevel(v as AreaLevel);
        setKab(ALL);
        setKec(ALL);
        setDesa(ALL);
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle className="text-base">Unduh Template</CardTitle>
                <CardDescription>
                    Xlsx berisi kode &amp; nama wilayah dari master versi terpilih — tinggal isi kolom
                    indikator. Kode dijamin cocok saat import.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <div className="flex flex-wrap items-end gap-2">
                    <div className="flex flex-col gap-1.5">
                        <span className="text-xs text-muted-foreground">Level</span>
                        <Select value={level} onValueChange={onLevelChange} disabled={!versionCode}>
                            <SelectTrigger className="w-[160px]">
                                <SelectValue />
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

                    {(level === "KECAMATAN" || level === "DESA" || level === "SLS") && (
                        <div className="flex flex-col gap-1.5">
                            <span className="text-xs text-muted-foreground">Kabupaten/Kota</span>
                            <Select value={kab} onValueChange={(v) => { setKab(v); setKec(ALL); setDesa(ALL); }}>
                                <SelectTrigger className="w-[180px]">
                                    <SelectValue placeholder="Semua" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={ALL}>Semua</SelectItem>
                                    {kabOptions.data?.rows.map((r) => (
                                        <SelectItem key={r.code} value={r.code}>
                                            {r.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    )}

                    {(level === "DESA" || level === "SLS") && (
                        <div className="flex flex-col gap-1.5">
                            <span className="text-xs text-muted-foreground">Kecamatan</span>
                            <Select value={kec} onValueChange={(v) => { setKec(v); setDesa(ALL); }} disabled={kab === ALL}>
                                <SelectTrigger className="w-[180px]">
                                    <SelectValue placeholder="Semua" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={ALL}>Semua</SelectItem>
                                    {kecOptions.data?.rows.map((r) => (
                                        <SelectItem key={r.code} value={r.code}>
                                            {r.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    )}

                    {level === "SLS" && (
                        <div className="flex flex-col gap-1.5">
                            <span className="text-xs text-muted-foreground">Desa/Kelurahan</span>
                            <Select value={desa} onValueChange={setDesa} disabled={kec === ALL}>
                                <SelectTrigger className="w-[200px]">
                                    <SelectValue placeholder="Semua" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={ALL}>Semua</SelectItem>
                                    {desaOptions.data?.rows.map((r) => (
                                        <SelectItem key={r.code} value={r.code}>
                                            {r.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    )}

                    <Button asChild disabled={!versionCode} variant="outline">
                        <a href={versionCode ? thematicTemplateUrl(versionCode, level, parent) : "#"}>
                            <Download className="mr-2 h-4 w-4" />
                            Unduh
                        </a>
                    </Button>
                </div>
            </CardContent>
        </Card>
    );
}

export function ThematicImportPanel() {
    const { versionCode, setTab } = useThematicMapStore();
    const [dryRun, setDryRun] = useState<ThematicDryRunResult | null>(null);
    const [result, setResult] = useState<ThematicCommitResult | null>(null);
    const queryClient = useQueryClient();

    // State mapping (langkah 2)
    const [name, setName] = useState("");
    const [source, setSource] = useState("");
    const [joinColumn, setJoinColumn] = useState("");
    const [level, setLevel] = useState<AreaLevel | "">("");
    const [columns, setColumns] = useState<ColumnMapping[]>([]);
    const [mode, setMode] = useState<"new" | "append">("new");
    const [targetDatasetId, setTargetDatasetId] = useState<string>("");

    const datasets = useDatasets(versionCode);
    const appendCandidates = datasets.data?.filter((d) => d.level === level) ?? [];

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
                mode,
                targetDatasetId: mode === "append" ? targetDatasetId : undefined,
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
            queryClient.invalidateQueries({ queryKey: ["gis", "datasets"] });
            toast.success(
                res.mode === "append"
                    ? `Dataset diperbarui — ${res.rowCount} baris`
                    : `Dataset tersimpan — ${res.rowCount} baris`
            );
        },
        onError: (e: Error) => toast.error(`Commit gagal: ${e.message}`),
    });

    function onUpload(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (!versionCode) return;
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
        setMode("new");
        setTargetDatasetId("");
    }

    /** Mode append: kunci nama/sumber/level ke dataset target, kolom dibatasi ke kolom yang sudah ada di target. */
    function selectTargetDataset(id: string) {
        setTargetDatasetId(id);
        const target = datasets.data?.find((d) => d.id === id);
        if (!target) return;
        setName(target.name);
        setSource(target.source ?? "");
        const targetKeys = new Set(target.columns.map((c) => c.key));
        setColumns((cols) =>
            cols.map((c) => ({
                ...c,
                include: c.key !== joinColumn && targetKeys.has(c.key),
            }))
        );
    }

    const commitDisabled =
        !name ||
        !joinColumn ||
        !level ||
        !columns.some((c) => c.include && c.key !== joinColumn) ||
        (mode === "append" && !targetDatasetId);

    if (!versionCode) {
        return (
            <p className="text-sm text-muted-foreground">
                Pilih versi wilkerstat di sidebar untuk mulai import.
            </p>
        );
    }

    return (
        <div className="mx-auto flex max-w-4xl flex-col gap-6">
            {!dryRun && !result && <TemplateCard versionCode={versionCode} />}

            {/* Langkah 1: upload */}
            {!dryRun && (
                <Card>
                    <CardHeader>
                        <CardTitle>Langkah 1 — Upload File</CardTitle>
                        <CardDescription>
                            Baris = wilayah. Satu kolom kode wilayah (idsls/kode BPS) lengkap, atau
                            kolom terpisah per jenjang (kdkab, kdkec, ...) — otomatis digabung.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={onUpload} className="flex flex-col gap-4">
                            <div className="grid gap-4 sm:grid-cols-2">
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
                            <Button type="submit" disabled={dryRunMut.isPending} className="w-fit">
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
                            <div className="flex flex-col gap-1.5">
                                <Label>Tujuan import</Label>
                                <RadioGroup
                                    value={mode}
                                    onValueChange={(v) => {
                                        setMode(v as "new" | "append");
                                        if (v === "new") {
                                            setTargetDatasetId("");
                                            setName("");
                                            setSource("");
                                        }
                                    }}
                                    className="flex gap-4"
                                >
                                    <div className="flex items-center gap-2">
                                        <RadioGroupItem value="new" id="mode-new" />
                                        <Label htmlFor="mode-new" className="font-normal">Dataset baru</Label>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <RadioGroupItem value="append" id="mode-append" />
                                        <Label htmlFor="mode-append" className="font-normal">
                                            Tambahkan ke dataset existing
                                        </Label>
                                    </div>
                                </RadioGroup>
                            </div>

                            {mode === "append" && (
                                <div className="flex flex-col gap-1.5">
                                    <Label>Dataset target</Label>
                                    <Select value={targetDatasetId} onValueChange={selectTargetDataset}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Pilih dataset" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {appendCandidates.map((d) => (
                                                <SelectItem key={d.id} value={d.id}>
                                                    {d.name} ({d._count.rows} baris)
                                                </SelectItem>
                                            ))}
                                            {appendCandidates.length === 0 && (
                                                <SelectItem value="__none" disabled>
                                                    Belum ada dataset selevel ini
                                                </SelectItem>
                                            )}
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="flex flex-col gap-1.5">
                                    <Label htmlFor="name">Nama dataset</Label>
                                    <Input
                                        id="name"
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        placeholder="mis. Jumlah UMKM per Kabupaten 2026"
                                        disabled={mode === "append"}
                                    />
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <Label htmlFor="source">Sumber (opsional)</Label>
                                    <Input
                                        id="source"
                                        value={source}
                                        onChange={(e) => setSource(e.target.value)}
                                        placeholder="mis. Dinas Koperasi & UKM"
                                        disabled={mode === "append"}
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
                                        disabled={mode === "append"}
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
                                                            disabled={!c.include || mode === "append"}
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
                                                            disabled={!c.include || mode === "append"}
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
                        <Button onClick={() => setTab("map")}>Lihat di Peta</Button>
                        <Button variant="outline" onClick={reset}>
                            Import lagi
                        </Button>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
