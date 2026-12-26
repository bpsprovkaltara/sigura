"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { toast } from "sonner";
import { AlertTriangle, Check, Globe2, Minus, Undo2, X } from "lucide-react";
import { StatusLabel } from "@/components/StatusLabel";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
    MASTER_DATASETS,
    useVersionDetail,
    useVersions,
    type GisVersion,
    type ReadinessCheck,
    type ReleaseResult,
    type SlotView,
} from "@/lib/gis-client";

/** Slot master → halaman datasetnya. Polygon punya satu halaman untuk 5 paket. */
const SLOT_HREF: Record<string, string> = {
    ...Object.fromEntries(MASTER_DATASETS.map((entry) => [entry.dataset, `/wilkerstat/${entry.slug}`])),
    POLYGON: "/wilkerstat/polygon",
};

export default function WilkerstatDashboardPage() {
    const versions = useVersions();
    const [selected, setSelected] = useState<string | null>(null);

    const draft = versions.data?.find((version) => version.status === "DRAFT");
    const active = versions.data?.find((version) => version.status === "ACTIVE");
    // Pilihan diturunkan, bukan disinkronkan lewat effect: sebelum admin memilih
    // apa pun, versi yang ditampilkan adalah DRAFT berjalan (atau ACTIVE).
    const code = selected ?? draft?.code ?? active?.code ?? versions.data?.[0]?.code ?? null;

    return (
        <PageContainer
            title="Master Wilkerstat"
            description="Master wilayah per semester. Impor bertahap, pemeriksaan silang otomatis, snapshot operasional dibangun saat rilis."
        >

                <CreateVersionCard hasDraft={Boolean(draft)} draftCode={draft?.code ?? null} />

                <Card variant="surface">
                    <CardHeader className="flex-row flex-wrap items-center justify-between gap-4 space-y-0">
                        <div>
                            <CardTitle>Versi</CardTitle>
                            <CardDescription>Pilih versi untuk melihat kelengkapannya.</CardDescription>
                        </div>
                        {versions.data && versions.data.length > 0 && (
                            <Select value={code ?? undefined} onValueChange={setSelected}>
                                <SelectTrigger className="w-48">
                                    <SelectValue placeholder="Pilih versi" />
                                </SelectTrigger>
                                <SelectContent>
                                    {versions.data.map((version) => (
                                        <SelectItem key={version.id} value={version.code}>
                                            {version.code} ({statusEntry("versi", version.status).label})
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        )}
                    </CardHeader>
                    <CardContent>
                        {versions.isLoading ? (
                            <Skeleton className="h-32 w-full" />
                        ) : versions.data && versions.data.length > 0 ? (
                            <VersionTable versions={versions.data} onSelect={setSelected} />
                        ) : (
                            <EmptyState
                                icon={Globe2}
                                title="Belum ada versi"
                                description="Buat versi lebih dulu sebelum mengimpor master."
                            />
                        )}
                    </CardContent>
                </Card>

                {code && <VersionDetail code={code} />}
        </PageContainer>
    );
}

function CreateVersionCard({ hasDraft, draftCode }: { hasDraft: boolean; draftCode: string | null }) {
    const queryClient = useQueryClient();
    const [code, setCode] = useState("");

    const create = useMutation({
        mutationFn: (value: string) => gisPost<GisVersion>("/wilkerstat/versions", { code: value }),
        onSuccess: (version) => {
            toast.success(`Versi ${version.code} dibuat`);
            setCode("");
            queryClient.invalidateQueries({ queryKey: ["gis", "versions"] });
        },
        onError: (error: Error) => toast.error("Gagal membuat versi", { description: error.message }),
    });

    return (
        <Card variant="surface">
            <CardHeader>
                <CardTitle>Buat versi baru</CardTitle>
                <CardDescription>
                    Format <code>TAHUN.SEMESTER</code>, mis. <code>2025.2</code>. Bentuk{" "}
                    <code>2025_2</code> dari file BPS juga diterima.
                </CardDescription>
            </CardHeader>
            <CardContent>
                {hasDraft ? (
                    <p className="text-sm text-muted-foreground">
                        Versi <strong>{draftCode}</strong> masih berstatus draf. Rilis atau batalkan dulu sebelum
                        membuat versi berikutnya.
                    </p>
                ) : (
                    <form
                        className="flex flex-wrap items-end gap-3"
                        onSubmit={(event) => {
                            event.preventDefault();
                            if (code.trim()) create.mutate(code.trim());
                        }}
                    >
                        <div className="space-y-1">
                            <Label htmlFor="version-code">Kode versi</Label>
                            <Input
                                id="version-code"
                                value={code}
                                onChange={(event) => setCode(event.target.value)}
                                placeholder="2025.2"
                                className="w-40"
                            />
                        </div>
                        <Button type="submit" loading={create.isPending} disabled={!code.trim()}>
                            Buat versi
                        </Button>
                    </form>
                )}
            </CardContent>
        </Card>
    );
}

function VersionTable({
    versions,
    onSelect,
}: {
    versions: GisVersion[];
    onSelect: (code: string) => void;
}) {
    const queryClient = useQueryClient();
    const rollback = useMutation({
        mutationFn: (code: string) => gisPost<GisVersion>(`/wilkerstat/versions/${code}/rollback`, {}),
        onSuccess: (version) => {
            toast.success(`Versi ${version.code} diaktifkan kembali`);
            queryClient.invalidateQueries({ queryKey: ["gis"] });
        },
        onError: (error: Error) => toast.error("Pengaktifan kembali gagal", { description: error.message }),
    });

    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Kode</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Diaktifkan</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {versions.map((version) => (
                    <TableRow key={version.id} className="cursor-pointer" onClick={() => onSelect(version.code)}>
                        <TableCell className="font-medium">
                            {version.code}
                            {version.legacy && (
                                <Badge variant="outline" className="ml-2">
                                    legacy
                                </Badge>
                            )}
                        </TableCell>
                        <TableCell>
                            <StatusLabel kind="versi" status={version.status} />
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                            {version.importedAt ? new Date(version.importedAt).toLocaleString("id-ID") : "—"}
                        </TableCell>
                        <TableCell className="text-right">
                            {version.status === "ARCHIVED" && (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={rollback.isPending}
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        rollback.mutate(version.code);
                                    }}
                                >
                                    <Undo2 />
                                    Aktifkan kembali
                                </Button>
                            )}
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}

function VersionDetail({ code }: { code: string }) {
    const detail = useVersionDetail(code);
    const queryClient = useQueryClient();

    const release = useMutation({
        mutationFn: () => gisPost<ReleaseResult>(`/wilkerstat/versions/${code}/release`, {}),
        onSuccess: (result) => {
            toast.success(`Versi ${result.versionCode} dirilis`, {
                description: `${Object.entries(result.areaCounts)
                    .map(([level, count]) => `${level} ${count}`)
                    .join(", ")}${result.correspondences ? ` · ${result.correspondences} korespondensi` : ""}`,
            });
            queryClient.invalidateQueries({ queryKey: ["gis"] });
        },
        onError: (error: Error) => toast.error("Rilis gagal", { description: error.message }),
    });

    const cancel = useMutation({
        mutationFn: () => gisPost<GisVersion>(`/wilkerstat/versions/${code}/cancel`, {}),
        onSuccess: () => {
            toast.success(`Versi ${code} dibatalkan`);
            queryClient.invalidateQueries({ queryKey: ["gis"] });
        },
        onError: (error: Error) => toast.error("Pembatalan gagal", { description: error.message }),
    });

    if (detail.isLoading) return <Skeleton className="h-64 w-full" />;
    if (detail.error) {
        return (
            <EmptyState
                icon={AlertTriangle}
                title="Gagal memuat detail versi"
                description={(detail.error as Error).message}
            />
        );
    }
    if (!detail.data) return null;

    const { version, slots, checks, warnings, blockers, releasable } = detail.data;
    const polygonSlots = slots.filter((slot) => slot.dataset === "POLYGON");
    const polygonDone = polygonSlots.filter((slot) => slot.present).length;

    return (
        <div className="space-y-6">
            <Card variant="surface">
                <CardHeader className="flex-row flex-wrap items-start justify-between gap-4 space-y-0">
                    <div>
                        <CardTitle className="flex items-center gap-2">
                            Kelengkapan {version.code}
                            <StatusLabel kind="versi" status={version.status} />
                        </CardTitle>
                        <CardDescription>
                            Polygon {polygonDone}/{polygonSlots.length} kabupaten
                        </CardDescription>
                    </div>
                    {version.status === "DRAFT" && (
                        <div className="flex gap-2">
                            <Button
                                variant="outline"
                                disabled={cancel.isPending}
                                onClick={() => cancel.mutate()}
                            >
                                Batalkan
                            </Button>
                            <Button loading={release.isPending} disabled={!releasable} onClick={() => release.mutate()}>
                                Rilis
                            </Button>
                        </div>
                    )}
                </CardHeader>
                <CardContent className="space-y-6">
                    <SlotMatrix slots={slots} />
                    <CheckList checks={checks} />

                    {warnings.length > 0 && (
                        <div className="space-y-2">
                            <h3 className="text-sm">Catatan audit</h3>
                            {warnings.map((warning) => (
                                <p
                                    key={`${warning.scope}-${warning.kind}`}
                                    className="flex items-start gap-2 text-sm text-muted-foreground"
                                >
                                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
                                    <span>
                                        <strong>{warning.scope}</strong> · {warning.kind} ({warning.count})
                                        {warning.sample.length > 0 && ` — contoh: ${warning.sample.slice(0, 5).join(", ")}`}
                                    </span>
                                </p>
                            ))}
                        </div>
                    )}

                    {blockers.length > 0 && version.status === "DRAFT" && (
                        <Alert variant="danger">
                            <AlertTitle>Belum bisa dirilis</AlertTitle>
                            <AlertDescription>
                                <ul className="list-disc">
                                {blockers.map((blocker) => (
                                    <li key={blocker}>{blocker}</li>
                                ))}
                            </ul>
                            </AlertDescription>
                        </Alert>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}

function SlotMatrix({ slots }: { slots: SlotView[] }) {
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Komponen</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Baris</TableHead>
                    <TableHead>Diimpor</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {slots.map((slot) => (
                    <TableRow key={`${slot.dataset}-${slot.scopeCode}`}>
                        <TableCell>
                            <Link
                                href={SLOT_HREF[slot.dataset] ?? "/wilkerstat"}
                                className="font-medium hover:underline"
                            >
                                {slot.label}
                            </Link>
                            {!slot.requiredForRelease && (
                                <Badge variant="outline" className="ml-2">
                                    opsional
                                </Badge>
                            )}
                            {slot.locked && slot.lockReason && (
                                <p className="mt-1 text-xs text-muted-foreground">{slot.lockReason}</p>
                            )}
                        </TableCell>
                        <TableCell>
                            {slot.present ? (
                                <span className="inline-flex items-center gap-1 text-sm text-success">
                                    <Check className="h-4 w-4" /> Terisi
                                </span>
                            ) : slot.locked ? (
                                <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
                                    <Minus className="h-4 w-4" /> Terkunci
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
                                    <X className="h-4 w-4" /> Kosong
                                </span>
                            )}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                            {slot.rowCount?.toLocaleString("id-ID") ?? "—"}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                            {slot.importedAt ? new Date(slot.importedAt).toLocaleString("id-ID") : "—"}
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}

function CheckList({ checks }: { checks: ReadinessCheck[] }) {
    if (checks.length === 0) return null;
    return (
        <div className="space-y-2">
            <h3 className="text-sm">Pemeriksaan silang</h3>
            <ul className="list-none space-y-1 p-0 text-sm">
                {checks.map((check) => (
                    <li key={check.id} className="flex items-start gap-2">
                        {check.status === "PASS" ? (
                            <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                        ) : check.status === "FAIL" ? (
                            <X className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                        ) : (
                            <Minus className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                        )}
                        <span className={check.status === "FAIL" ? "text-destructive" : "text-muted-foreground"}>
                            {check.detail}
                        </span>
                    </li>
                ))}
            </ul>
        </div>
    );
}
