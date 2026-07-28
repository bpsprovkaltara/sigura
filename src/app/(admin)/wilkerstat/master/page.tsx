"use client";

/**
 * Datatable master wilkerstat — filter cascading versi→kab→kec→desa→level,
 * fetch bertahap (paginasi) lewat GET /areas/list. Hand-roll seperti
 * src/components/users/UserList.tsx — bukan @tanstack/react-table.
 */

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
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

    const totalPages = rows.data ? Math.max(1, Math.ceil(rows.data.total / PAGE_SIZE)) : 1;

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
        <PageContainer width="data">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold">Datatable Master Wilkerstat</h1>
                    <p className="text-sm text-muted-foreground">
                        Jelajahi Area per versi, dengan filter berjenjang provinsi→kab→kec→desa dan level.
                    </p>
                </div>
                <Button variant="outline" asChild>
                    <Link href="/wilkerstat">Kembali ke Import</Link>
                </Button>
            </div>

            <div className="flex flex-wrap items-end gap-2">
                <div className="flex flex-col gap-1.5">
                    <span className="text-xs text-muted-foreground">Versi</span>
                    <Select value={version} onValueChange={resetBelowVersion}>
                        <SelectTrigger className="w-[160px]">
                            <SelectValue placeholder="Pilih versi" />
                        </SelectTrigger>
                        <SelectContent>
                            {versions.data?.map((v) => (
                                <SelectItem key={v.id} value={v.code}>
                                    {v.code} ({v.status.toLowerCase()})
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                <div className="flex flex-col gap-1.5">
                    <span className="text-xs text-muted-foreground">Kabupaten/Kota</span>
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
                    <span className="text-xs text-muted-foreground">Kecamatan</span>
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
                    <span className="text-xs text-muted-foreground">Desa/Kelurahan</span>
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
                    <span className="text-xs text-muted-foreground">Level</span>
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
                    <span className="text-xs text-muted-foreground">Cari nama</span>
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

            {!version && <p className="text-sm text-muted-foreground">Pilih versi untuk mulai menjelajah.</p>}

            {version && (
                <>
                    <div className="rounded-lg border overflow-x-auto">
                        <Table className="min-w-[720px]">
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Kode</TableHead>
                                    <TableHead>Nama</TableHead>
                                    <TableHead>Level</TableHead>
                                    <TableHead>Parent</TableHead>
                                    <TableHead>Atribut</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {rows.isLoading && (
                                    <TableRow>
                                        <TableCell colSpan={5} className="text-muted-foreground">
                                            Memuat…
                                        </TableCell>
                                    </TableRow>
                                )}
                                {rows.isError && (
                                    <TableRow>
                                        <TableCell colSpan={5} className="text-destructive">
                                            Gagal memuat data ({(rows.error as Error).message})
                                        </TableCell>
                                    </TableRow>
                                )}
                                {rows.data?.rows.map((r) => (
                                    <TableRow key={r.code}>
                                        <TableCell className="font-mono text-xs">{r.code}</TableCell>
                                        <TableCell className="font-medium">{r.name}</TableCell>
                                        <TableCell className="text-muted-foreground">{r.level}</TableCell>
                                        <TableCell className="font-mono text-xs text-muted-foreground">
                                            {r.parentCode ?? "—"}
                                        </TableCell>
                                        <TableCell className="max-w-xs truncate text-xs text-muted-foreground">
                                            {r.attrs ? JSON.stringify(r.attrs) : "—"}
                                        </TableCell>
                                    </TableRow>
                                ))}
                                {rows.data?.rows.length === 0 && (
                                    <TableRow>
                                        <TableCell colSpan={5} className="text-muted-foreground">
                                            Tidak ada baris untuk filter ini.
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>

                    <div className="flex items-center justify-between text-sm text-muted-foreground">
                        <span>
                            {rows.data ? `${rows.data.total} baris · halaman ${page} dari ${totalPages}` : "—"}
                        </span>
                        <div className="flex gap-2">
                            <Button
                                size="sm"
                                variant="outline"
                                disabled={page <= 1}
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                            >
                                <ChevronLeft className="h-4 w-4" />
                                Sebelumnya
                            </Button>
                            <Button
                                size="sm"
                                variant="outline"
                                disabled={page >= totalPages}
                                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                            >
                                Berikutnya
                                <ChevronRight className="h-4 w-4" />
                            </Button>
                        </div>
                    </div>
                </>
            )}
        </PageContainer>
    );
}
