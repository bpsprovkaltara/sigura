"use client";

/**
 * Datatable master wilkerstat — filter cascading versi→kab→kec→desa→level,
 * fetch bertahap (paginasi) lewat GET /areas/list. Hand-roll seperti
 * src/components/users/UserList.tsx — bukan @tanstack/react-table.
 */

import { useState } from "react";
import { Layers } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { DataTableCard } from "@/components/patterns/data-table-card";
import { TablePagination } from "@/components/ui/table-pagination";
import { statusEntry } from "@/lib/labels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { useAreaList, useVersions, type AreaLevel } from "@/lib/gis-client";
import { PageContainer } from "@/components/layout/PageContainer";

const ALL = "__all__";
const PAGE_SIZE = 50;

/** Level snapshot operasional. Blok Sensus tidak ada di sini — BS hidup di
 *  registry master (/wilkerstat/mbs-bs2020), bukan di hierarki Area. */
const LEVEL_OPTIONS: { value: AreaLevel; label: string }[] = [
    { value: "PROVINSI", label: "Provinsi" },
    { value: "KABUPATEN", label: "Kabupaten/Kota" },
    { value: "KECAMATAN", label: "Kecamatan" },
    { value: "DESA", label: "Desa/Kelurahan" },
    { value: "SLS", label: "SLS" },
    { value: "SUB_SLS", label: "Sub-SLS" },
];

export default function WilkerstatMasterPage() {
    const versions = useVersions();
    const [version, setVersion] = useState<string>("");
    const [kabCode, setKabCode] = useState<string>(ALL);
    const [kecCode, setKecCode] = useState<string>(ALL);
    const [desaCode, setDesaCode] = useState<string>(ALL);
    const [level, setLevel] = useState<string>("KABUPATEN");
    const [qInput, setQInput] = useState("");
    const [q, setQ] = useState("");
    const [page, setPage] = useState(1);

    // Opsi dropdown kab/kec/desa — dataset kecil (puluhan baris), pageSize besar cukup.
    const kabOptions = useAreaList({ version: version || null, level: "KABUPATEN", page: 1, pageSize: 200 });
    const kecOptions = useAreaList({
        version: version || null,
        level: "KECAMATAN",
        parent: kabCode !== ALL ? kabCode : undefined,
        page: 1,
        pageSize: 200,
    });
    const desaOptions = useAreaList({
        version: version || null,
        level: "DESA",
        parent: kecCode !== ALL ? kecCode : undefined,
        page: 1,
        pageSize: 200,
    });

    // Parent tabel utama = ancestor terdalam yang cocok jadi parent langsung level terpilih.
    // ponytail: SUB_SLS parent-nya SLS (14 digit) — cascade ini berhenti di Desa, jadi SUB_SLS
    // tak ter-scope parent (browse via search + paginasi saja). Tambah selector SLS kalau nanti perlu.
    let parent: string | undefined;
    if (level === "KECAMATAN" && kabCode !== ALL) parent = kabCode;
    else if (level === "DESA" && kecCode !== ALL) parent = kecCode;
    else if (level === "SLS" && desaCode !== ALL) parent = desaCode;

    const rows = useAreaList({ version: version || null, level, parent, q: q || undefined, page, pageSize: PAGE_SIZE });

    function resetBelowVersion(v: string) {
        setVersion(v);
        setKabCode(ALL);
        setKecCode(ALL);
        setDesaCode(ALL);
        setPage(1);
    }
    function resetBelowKab(v: string) {
        setKabCode(v);
        setKecCode(ALL);
        setDesaCode(ALL);
        setPage(1);
    }
    function resetBelowKec(v: string) {
        setKecCode(v);
        setDesaCode(ALL);
        setPage(1);
    }
    function onSearchSubmit(e: React.FormEvent) {
        e.preventDefault();
        setQ(qInput.trim());
        setPage(1);
    }

    return (
        <PageContainer
            title="Snapshot Area"
            description="Jelajahi area per versi dengan filter berjenjang kabupaten, kecamatan, desa, dan level."
        >

            <div className="flex flex-wrap items-end gap-2">
                <div className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium">Versi</span>
                    <Select value={version} onValueChange={resetBelowVersion}>
                        <SelectTrigger className="w-[160px]">
                            <SelectValue placeholder="Pilih versi" />
                        </SelectTrigger>
                        <SelectContent>
                            {versions.data?.map((v) => (
                                <SelectItem key={v.id} value={v.code}>
                                    {v.code} ({statusEntry("versi", v.status).label})
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                <div className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium">Kabupaten/Kota</span>
                    <Select value={kabCode} onValueChange={resetBelowKab} disabled={!version}>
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

                <div className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium">Kecamatan</span>
                    <Select value={kecCode} onValueChange={resetBelowKec} disabled={kabCode === ALL}>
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

                <div className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium">Desa/Kelurahan</span>
                    <Select
                        value={desaCode}
                        onValueChange={(v) => {
                            setDesaCode(v);
                            setPage(1);
                        }}
                        disabled={kecCode === ALL}
                    >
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

                <div className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium">Level</span>
                    <Select
                        value={level}
                        onValueChange={(v) => {
                            setLevel(v);
                            setPage(1);
                        }}
                        disabled={!version}
                    >
                        <SelectTrigger className="w-[160px]">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {LEVEL_OPTIONS.map((o) => (
                                <SelectItem key={o.value} value={o.value}>
                                    {o.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                <form onSubmit={onSearchSubmit} className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium">Cari nama</span>
                    <div className="flex gap-2">
                        <Input
                            value={qInput}
                            onChange={(e) => setQInput(e.target.value)}
                            placeholder="mis. Tanjung Selor"
                            className="w-[200px]"
                        />
                        <Button type="submit" variant="outline">
                            Cari
                        </Button>
                    </div>
                </form>
            </div>

            {!version && <EmptyState icon={Layers} title="Pilih versi untuk mulai menjelajah" />}

            {version && (
                <DataTableCard
                    footer={
                        rows.data && (
                            <TablePagination
                                page={page}
                                pageSize={PAGE_SIZE}
                                total={rows.data.total}
                                onPageChange={setPage}
                                className="w-full pt-0"
                            />
                        )
                    }
                >
                    <Table className="min-w-[720px]">
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="pl-6">Kode</TableHead>
                                    <TableHead>Nama</TableHead>
                                    <TableHead>Level</TableHead>
                                    <TableHead>Induk</TableHead>
                                    <TableHead className="pr-6">Atribut</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {rows.isLoading && (
                                    <TableRow>
                                        <TableCell colSpan={5} className="px-6 text-muted-foreground">
                                            Memuat…
                                        </TableCell>
                                    </TableRow>
                                )}
                                {rows.isError && (
                                    <TableRow>
                                        <TableCell colSpan={5} className="px-6 text-destructive">
                                            Gagal memuat data ({(rows.error as Error).message})
                                        </TableCell>
                                    </TableRow>
                                )}
                                {rows.data?.rows.map((r) => (
                                    <TableRow key={r.code}>
                                        <TableCell className="pl-6 font-mono text-xs">{r.code}</TableCell>
                                        <TableCell className="font-medium">{r.name}</TableCell>
                                        <TableCell className="text-muted-foreground">{LEVEL_OPTIONS.find((o) => o.value === r.level)?.label ?? r.level}</TableCell>
                                        <TableCell className="font-mono text-xs text-muted-foreground">
                                            {r.parentCode ?? "—"}
                                        </TableCell>
                                        <TableCell className="max-w-xs truncate pr-6 font-mono text-xs text-muted-foreground">
                                            {r.attrs ? JSON.stringify(r.attrs) : "—"}
                                        </TableCell>
                                    </TableRow>
                                ))}
                                {rows.data?.rows.length === 0 && (
                                    <TableRow>
                                        <TableCell colSpan={5} className="px-6 text-muted-foreground">
                                            Tidak ada baris untuk filter ini.
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                </DataTableCard>
            )}
        </PageContainer>
    );
}
