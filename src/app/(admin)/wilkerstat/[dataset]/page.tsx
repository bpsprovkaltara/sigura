"use client";

import { use, useMemo, useState } from "react";
import { notFound } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { StatusBadge } from "@/components/ui/status-badge";
import { TablePagination } from "@/components/ui/table-pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/EmptyState";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageContainer } from "@/components/layout/PageContainer";
import { Skeleton } from "@/components/ui/skeleton";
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
import { statusEntry } from "@/lib/labels";
import {
    gisPost,
    KABUPATEN,
    MASTER_DATASETS,
    sourceFileUrl,
    useMasterBatches,
    useMasterRows,
    useVersionDetail,
    useVersions,
    type MasterRow,
} from "@/lib/gis-client";

const PAGE_SIZE = 50;
const ALL = "__all__";

export default function MasterDatasetPage({ params }: { params: Promise<{ dataset: string }> }) {
    const { dataset: slug } = use(params);
    const spec = MASTER_DATASETS.find((entry) => entry.slug === slug);
    if (!spec) notFound();

    const versions = useVersions();
    const [selected, setSelected] = useState<string | null>(null);

    // Diturunkan, bukan disinkronkan lewat effect.
    const version =
        selected ??
        versions.data?.find((entry) => entry.status === "DRAFT")?.code ??
        versions.data?.find((entry) => entry.status === "ACTIVE")?.code ??
        versions.data?.[0]?.code ??
        null;

    return (
        <PageContainer
            title={spec.label}
            breadcrumbOverrides={{ [slug]: spec.label }}
            description="Data mentah apa adanya dari file BPS. Koreksi dilakukan di hulu, lalu diimpor ulang."
            action={
                versions.data && versions.data.length > 0 && (
                    <Select value={version ?? undefined} onValueChange={setSelected}>
                        <SelectTrigger className="w-48">
                            <SelectValue placeholder="Pilih versi" />
                        </SelectTrigger>
                        <SelectContent>
                            {versions.data.map((entry) => (
                                <SelectItem key={entry.id} value={entry.code}>
                                    {entry.code} ({statusEntry("versi", entry.status).label})
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                )
            }
        >

                {version ? (
                    <>
                        <UploadCard version={version} slug={spec.slug} label={spec.label} dataset={spec.dataset} />
                        <RowsCard version={version} slug={spec.slug} />
                        <BatchesCard version={version} slug={spec.slug} />
                    </>
                ) : (
                    <EmptyState
                        icon={FileSpreadsheet}
                        title="Belum ada versi"
                        description="Buat versi di dashboard Master Wilkerstat lebih dulu."
                    />
                )}
        </PageContainer>
    );
}

function UploadCard({
    version,
    slug,
    label,
    dataset,
}: {
    version: string;
    slug: string;
    label: string;
    dataset: string;
}) {
    const queryClient = useQueryClient();
    const detail = useVersionDetail(version);
    const slot = detail.data?.slots.find((entry) => entry.dataset === dataset);
    const isDraft = detail.data?.version.status === "DRAFT";

    const upload = useMutation({
        mutationFn: (form: FormData) =>
            gisPost<{ rowCount: number }>(`/wilkerstat/versions/${version}/masters/${slug}`, form),
        onSuccess: (result) => {
            toast.success(`${label} diimpor`, { description: `${result.rowCount} baris` });
            queryClient.invalidateQueries({ queryKey: ["gis"] });
        },
        onError: (error: Error) => toast.error(`Impor ${label} gagal`, { description: error.message }),
    });

    return (
        <Card variant="surface">
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    Impor {label}
                    {slot?.present && <Badge variant="secondary">{slot.rowCount?.toLocaleString("id-ID")} baris</Badge>}
                </CardTitle>
                <CardDescription>
                    Satu file XLSX kompilasi provinsi (kelima kabupaten/kota). Impor ulang membuat batch
                    baru dan menggantikan yang lama secara atomik.
                </CardDescription>
            </CardHeader>
            <CardContent>
                {!isDraft ? (
                    <p className="text-sm text-muted-foreground">
                        Versi {version} berstatus {detail.data ? statusEntry("versi", detail.data.version.status).label : "—"}; hanya versi draf
                        yang bisa diimpor.
                    </p>
                ) : (
                    <form
                        className="flex flex-wrap items-end gap-3"
                        onSubmit={(event) => {
                            event.preventDefault();
                            const form = new FormData(event.currentTarget);
                            const file = form.get("file");
                            if (!(file instanceof File) || file.size === 0) {
                                toast.error("Pilih file XLSX lebih dulu");
                                return;
                            }
                            upload.mutate(form);
                        }}
                    >
                        <div className="space-y-1">
                            <Label htmlFor={`file-${slug}`}>File XLSX</Label>
                            <Input id={`file-${slug}`} name="file" type="file" accept=".xlsx" className="w-full sm:w-80" />
                        </div>
                        <Button type="submit" loading={upload.isPending}>
                            {!upload.isPending && <Upload />}
                            {slot?.present ? "Impor ulang" : "Impor"}
                        </Button>
                    </form>
                )}
            </CardContent>
        </Card>
    );
}

function RowsCard({ version, slug }: { version: string; slug: string }) {
    const [page, setPage] = useState(1);
    const [q, setQ] = useState("");
    const [kdkab, setKdkab] = useState(ALL);
    const [kdkec, setKdkec] = useState(ALL);
    const [expanded, setExpanded] = useState<string | null>(null);

    const rows = useMasterRows({
        version,
        dataset: slug,
        page,
        pageSize: PAGE_SIZE,
        q: q || undefined,
        kdkab: kdkab === ALL ? undefined : kdkab,
        kdkec: kdkec === ALL ? undefined : kdkec,
    });

    // Daftar kecamatan diturunkan dari halaman yang sedang tampil — cukup untuk
    // menyempitkan pencarian tanpa endpoint tambahan.
    const kecOptions = useMemo(() => {
        const seen = new Map<string, string>();
        for (const row of rows.data?.rows ?? []) {
            if (kdkab !== ALL && row.kdkab !== kdkab) continue;
            seen.set(row.kdkec, String((row.data as Record<string, unknown>).nmkec ?? row.kdkec));
        }
        return [...seen].sort(([a], [b]) => a.localeCompare(b));
    }, [rows.data, kdkab]);

    return (
        <Card variant="surface">
            <CardHeader>
                <CardTitle>Baris</CardTitle>
                <CardDescription>
                    {rows.data ? `${rows.data.total.toLocaleString("id-ID")} baris` : "—"}
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-3">
                    <Input
                        placeholder="Cari kode atau nama"
                        value={q}
                        onChange={(event) => {
                            setQ(event.target.value);
                            setPage(1);
                        }}
                        className="w-full sm:w-64"
                    />
                    <Select
                        value={kdkab}
                        onValueChange={(value) => {
                            setKdkab(value);
                            setKdkec(ALL);
                            setPage(1);
                        }}
                    >
                        <SelectTrigger className="w-48">
                            <SelectValue placeholder="Kabupaten" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value={ALL}>Semua kabupaten</SelectItem>
                            {KABUPATEN.map((kab) => (
                                <SelectItem key={kab.code} value={kab.code}>
                                    {kab.code} — {kab.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <Select
                        value={kdkec}
                        onValueChange={(value) => {
                            setKdkec(value);
                            setPage(1);
                        }}
                    >
                        <SelectTrigger className="w-56">
                            <SelectValue placeholder="Kecamatan" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value={ALL}>Semua kecamatan</SelectItem>
                            {kecOptions.map(([code, name]) => (
                                <SelectItem key={code} value={code}>
                                    {code} — {name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                {rows.isLoading ? (
                    <Skeleton className="h-64 w-full" />
                ) : rows.error ? (
                    <EmptyState
                        icon={FileSpreadsheet}
                        title="Belum ada data"
                        description="Impor file master untuk versi ini lebih dulu."
                    />
                ) : rows.data && rows.data.rows.length > 0 ? (
                    <>
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Kode</TableHead>
                                        <TableHead>Nama</TableHead>
                                        <TableHead>Kabupaten</TableHead>
                                        <TableHead>Desa</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {rows.data.rows.map((row) => (
                                        <RowItem
                                            key={row.id}
                                            row={row}
                                            expanded={expanded === row.id}
                                            onToggle={() => setExpanded(expanded === row.id ? null : row.id)}
                                        />
                                    ))}
                                </TableBody>
                            </Table>
                        </div>

                        <TablePagination page={page} pageSize={PAGE_SIZE} total={rows.data.total} onPageChange={setPage} />
                    </>
                ) : (
                    <EmptyState icon={FileSpreadsheet} title="Tidak ada baris cocok" />
                )}
            </CardContent>
        </Card>
    );
}

function RowItem({
    row,
    expanded,
    onToggle,
}: {
    row: MasterRow;
    expanded: boolean;
    onToggle: () => void;
}) {
    return (
        <>
            <TableRow className="cursor-pointer" onClick={onToggle}>
                <TableCell className="font-mono text-xs">{row.code}</TableCell>
                <TableCell>{row.name}</TableCell>
                <TableCell className="font-mono text-xs">{row.kdkab}</TableCell>
                <TableCell className="font-mono text-xs">{row.kddesa}</TableCell>
            </TableRow>
            {expanded && (
                <TableRow>
                    <TableCell colSpan={4} className="bg-muted/40 animate-in fade-in-0 duration-base ease-out">
                        <pre className="max-h-64 overflow-auto text-xs">
                            {JSON.stringify(row.data, null, 2)}
                        </pre>
                    </TableCell>
                </TableRow>
            )}
        </>
    );
}

function BatchesCard({ version, slug }: { version: string; slug: string }) {
    const batches = useMasterBatches(version, slug);

    return (
        <Card variant="surface">
            <CardHeader>
                <CardTitle>Riwayat impor</CardTitle>
                <CardDescription>
                    File sumber batch aktif tersimpan utuh. Batch yang digantikan menyisakan metadata dan
                    sha256 untuk audit, tanpa berkas.
                </CardDescription>
            </CardHeader>
            <CardContent>
                {batches.isLoading ? (
                    <Skeleton className="h-32 w-full" />
                ) : batches.data && batches.data.length > 0 ? (
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Waktu</TableHead>
                                <TableHead className="text-right">Baris</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>File</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {batches.data.map((batch) => (
                                <TableRow key={batch.id}>
                                    <TableCell>{new Date(batch.importedAt).toLocaleString("id-ID")}</TableCell>
                                    <TableCell className="text-right tabular-nums">
                                        {batch.rowCount.toLocaleString("id-ID")}
                                    </TableCell>
                                    <TableCell>
                                        <StatusBadge variant={batch.current ? "approved" : "draft"}>
                                            {batch.current ? "Aktif" : "Digantikan"}
                                        </StatusBadge>
                                    </TableCell>
                                    <TableCell>
                                        {batch.files.map((file) =>
                                            file.available ? (
                                                <a
                                                    key={file.id}
                                                    href={sourceFileUrl(batch.id, file.id)}
                                                    className="inline-flex items-center gap-1 text-sm hover:underline"
                                                >
                                                    <Download className="h-4 w-4" />
                                                    {file.originalName}
                                                </a>
                                            ) : (
                                                <span key={file.id} className="text-sm text-muted-foreground">
                                                    {file.originalName} (berkas dilepas)
                                                </span>
                                            )
                                        )}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                ) : (
                    <EmptyState icon={FileSpreadsheet} title="Belum ada riwayat impor" />
                )}
            </CardContent>
        </Card>
    );
}
