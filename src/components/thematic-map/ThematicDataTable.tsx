"use client";

/** Tab Tabel — data tematik (dataset import atau atribut master) sebagai datatable, share filter+drill dengan peta. */

import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowUpDown, Download, Loader2, Pencil, Trash2, Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/EmptyState";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useThematicMapStore, MASTER_DATASET_ID } from "@/modules/thematic/store";
import {
    DRILL_LEVELS,
    gisMutate,
    useAreaFullList,
    useDatasetRows,
    useDatasets,
    useMasterChoropleth,
    useMasterColumns,
} from "@/lib/gis-client";

const nf = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });

interface Row {
    code: string;
    name: string;
    value: unknown;
}

export function ThematicDataTable() {
    const { versionCode, datasetId, columnKey, drillPath, setDatasetId } = useThematicMapStore();
    const queryClient = useQueryClient();
    const datasets = useDatasets(versionCode);
    const dataset = datasets.data?.find((d) => d.id === datasetId) ?? null;
    const isMaster = datasetId === MASTER_DATASET_ID;

    const [editing, setEditing] = useState(false);
    const [editName, setEditName] = useState("");
    const [editSource, setEditSource] = useState("");

    const renameMut = useMutation({
        mutationFn: () =>
            gisMutate(`/thematic/datasets/${dataset!.id}`, "PATCH", {
                name: editName,
                source: editSource || undefined,
            }),
        onSuccess: () => {
            toast.success("Dataset diperbarui");
            setEditing(false);
            queryClient.invalidateQueries({ queryKey: ["gis", "datasets"] });
        },
        onError: (e: Error) => toast.error(`Gagal memperbarui: ${e.message}`),
    });

    const deleteMut = useMutation({
        mutationFn: () => gisMutate(`/thematic/datasets/${dataset!.id}`, "DELETE"),
        onSuccess: () => {
            toast.success("Dataset dihapus");
            setDatasetId(null); // dataset aktif hilang — jangan tampilkan tabel/statistik basi
            queryClient.invalidateQueries({ queryKey: ["gis", "datasets"] });
        },
        onError: (e: Error) => toast.error(`Gagal menghapus: ${e.message}`),
    });

    const levelIdx = Math.min(1 + drillPath.length, DRILL_LEVELS.length - 1);
    const level = isMaster ? DRILL_LEVELS[levelIdx] : dataset?.level ?? DRILL_LEVELS[levelIdx];
    const parent = drillPath[drillPath.length - 1];

    const masterChoropleth = useMasterChoropleth(
        isMaster ? versionCode : null,
        isMaster ? level : null,
        isMaster ? columnKey : null,
        parent
    );
    const masterAreas = useAreaFullList(isMaster ? versionCode : null, level, parent);
    const masterColumnsQuery = useMasterColumns(isMaster ? level : null);
    const datasetRows = useDatasetRows(!isMaster ? datasetId : null, parent);

    const [search, setSearch] = useState("");
    const [sortDir, setSortDir] = useState<"asc" | "desc" | null>(null);

    const rows: Row[] = useMemo(() => {
        if (isMaster) {
            if (!masterAreas.data || !masterChoropleth.data) return [];
            return masterAreas.data.map((a) => ({
                code: a.code,
                name: a.name,
                value: masterChoropleth.data!.values[a.code] ?? null,
            }));
        }
        if (!datasetRows.data || !columnKey) return [];
        return datasetRows.data.map((r) => ({
            code: r.areaCode,
            name: r.name,
            value: r.data[columnKey] ?? null,
        }));
    }, [isMaster, masterAreas.data, masterChoropleth.data, datasetRows.data, columnKey]);

    const filtered = useMemo(() => {
        let list = rows;
        if (search.trim()) {
            const q = search.trim().toLowerCase();
            list = list.filter((r) => r.name.toLowerCase().includes(q) || r.code.includes(q));
        }
        if (sortDir) {
            list = [...list].sort((a, b) => {
                const cmp =
                    typeof a.value === "number" && typeof b.value === "number"
                        ? a.value - b.value
                        : String(a.value ?? "").localeCompare(String(b.value ?? ""));
                return sortDir === "asc" ? cmp : -cmp;
            });
        }
        return list;
    }, [rows, search, sortDir]);

    function exportCsv() {
        const header = ["kode", "nama", columnLabel];
        const lines = [header.join(",")].concat(
            filtered.map((r) =>
                [r.code, `"${r.name.replace(/"/g, '""')}"`, r.value ?? ""].join(",")
            )
        );
        const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `data-tematik-${level}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    }

    const columnLabel = isMaster
        ? (masterColumnsQuery.data?.find((c) => c.key === columnKey)?.label ?? columnKey ?? "Nilai")
        : (dataset?.columns.find((c) => c.key === columnKey)?.label ?? columnKey ?? "Nilai");

    const isLoading = isMaster
        ? masterAreas.isLoading || masterChoropleth.isLoading
        : datasetRows.isLoading;

    // Kelola dataset (rename/hapus) — level dataset, bukan level baris; disembunyikan untuk Master Wilkerstat.
    const datasetActionBar = !isMaster && dataset && (
        <div className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
            <span className="flex-1 truncate font-medium">{dataset.name}</span>
            <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                    setEditName(dataset.name);
                    setEditSource(dataset.source ?? "");
                    setEditing(true);
                }}
            >
                <Pencil className="mr-1.5 h-3.5 w-3.5" />
                Ubah
            </Button>
            <AlertDialog>
                <AlertDialogTrigger asChild>
                    <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive">
                        <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                        Hapus
                    </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Hapus dataset &quot;{dataset.name}&quot;?</AlertDialogTitle>
                        <AlertDialogDescription>
                            {dataset._count.rows} baris akan ikut terhapus. Tindakan ini tidak bisa dibatalkan.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Batal</AlertDialogCancel>
                        <AlertDialogAction onClick={() => deleteMut.mutate()}>Hapus</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <Dialog open={editing} onOpenChange={setEditing}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Edit Dataset</DialogTitle>
                    </DialogHeader>
                    <div className="flex flex-col gap-4">
                        <div className="flex flex-col gap-1.5">
                            <Label htmlFor="edit-name">Nama</Label>
                            <Input id="edit-name" value={editName} onChange={(e) => setEditName(e.target.value)} />
                        </div>
                        <div className="flex flex-col gap-1.5">
                            <Label htmlFor="edit-source">Sumber</Label>
                            <Input id="edit-source" value={editSource} onChange={(e) => setEditSource(e.target.value)} />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button disabled={!editName || renameMut.isPending} onClick={() => renameMut.mutate()}>
                            {renameMut.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Simpan
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );

    if (!columnKey) {
        return (
            <div className="flex h-full flex-col gap-3">
                {datasetActionBar}
                <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
                    Pilih dataset dan indikator untuk melihat tabel.
                </div>
            </div>
        );
    }

    return (
        <div className="flex h-full flex-col gap-3">
            {datasetActionBar}
            <div className="flex flex-wrap items-center gap-2">
                <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari nama/kode wilayah"
                    className="max-w-xs"
                />
                <Button variant="outline" size="sm" onClick={exportCsv} disabled={filtered.length === 0}>
                    <Download className="mr-2 h-4 w-4" />
                    Export CSV
                </Button>
                <span className="text-sm text-muted-foreground">{filtered.length} wilayah</span>
            </div>
            <div className="flex-1 overflow-auto rounded-lg border">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Kode</TableHead>
                            <TableHead>Nama Wilayah</TableHead>
                            <TableHead>
                                <button
                                    type="button"
                                    className="flex items-center gap-1"
                                    onClick={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
                                >
                                    {columnLabel}
                                    <ArrowUpDown className="h-3.5 w-3.5" />
                                </button>
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {isLoading && (
                            <TableRow>
                                <TableCell colSpan={3}>
                                    <div className="flex flex-col gap-2">
                                        <Skeleton className="h-6 w-full" />
                                        <Skeleton className="h-6 w-full" />
                                        <Skeleton className="h-6 w-full" />
                                    </div>
                                </TableCell>
                            </TableRow>
                        )}
                        {!isLoading && filtered.length === 0 && (
                            <TableRow>
                                <TableCell colSpan={3}>
                                    <EmptyState icon={Inbox} title="Tidak ada data" className="border-none" />
                                </TableCell>
                            </TableRow>
                        )}
                        {filtered.map((r) => (
                            <TableRow key={r.code}>
                                <TableCell className="font-mono text-xs">{r.code}</TableCell>
                                <TableCell>{r.name}</TableCell>
                                <TableCell>
                                    {typeof r.value === "number" ? nf.format(r.value) : (String(r.value ?? "—"))}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}
