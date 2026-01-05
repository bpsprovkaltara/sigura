"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
import { Users, Building2, MapPin, Plus, Download, LogOut, Loader2, BarChart3, Map, ChevronDown, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { handleSignOut } from "@/lib/auth-utils";

interface Stats {
    totalUsers: number;
    totalBusinesses: number;
    activeBusinesses: number;
    unsyncedBusinesses: number;
}

interface UserStat {
    userId: string;
    name: string;
    email: string;
    count: number;
}

interface RegionStats {
    kabupaten: { name: string; count: number }[];
    kecamatan: { kecamatan: string; kabupaten: string; count: number }[];
    desa: { desa: string; kecamatan: string; kabupaten: string; count: number }[];
}

export default function AdminPage() {
    const { data: session, status } = useSession();
    const router = useRouter();
    const [stats, setStats] = useState<Stats>({
        totalUsers: 0,
        totalBusinesses: 0,
        activeBusinesses: 0,
        unsyncedBusinesses: 0,
    });
    const [showAddUser, setShowAddUser] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    // Monitoring stats
    const [userStats, setUserStats] = useState<UserStat[]>([]);
    const [regionStats, setRegionStats] = useState<RegionStats | null>(null);
    const [isLoadingStats, setIsLoadingStats] = useState(false);
    const [expandedKab, setExpandedKab] = useState<string | null>(null);
    const [expandedKec, setExpandedKec] = useState<string | null>(null);

    const [newUser, setNewUser] = useState({
        name: "",
        email: "",
        password: "",
        role: "ENUMERATOR",
        phone: "",
        nip: "",
    });

    useEffect(() => {
        if (status === "loading") return;
        if (!session || session.user.role !== "ADMIN") {
            router.push("/");
        }
    }, [session, status, router]);

    useEffect(() => {
        loadStats();
        loadMonitoringStats();
    }, []);

    const loadStats = async () => {
        try {
            const [usersRes, businessesRes] = await Promise.all([
                fetch("/api/users"),
                fetch("/api/businesses"),
            ]);

            if (usersRes.ok && businessesRes.ok) {
                const users = await usersRes.json();
                const businesses = await businessesRes.json();

                setStats({
                    totalUsers: users.length,
                    totalBusinesses: businesses.length,
                    activeBusinesses: businesses.filter((b: any) => b.status === "ACTIVE").length,
                    unsyncedBusinesses: 0,
                });
            }
        } catch (error) {
            console.error("Error loading stats:", error);
        }
    };

    const loadMonitoringStats = async () => {
        setIsLoadingStats(true);
        try {
            const response = await fetch("/api/stats");
            if (response.ok) {
                const data = await response.json();
                setUserStats(data.byUser || []);
                setRegionStats(data.byRegion || null);
            }
        } catch (error) {
            console.error("Error loading monitoring stats:", error);
        } finally {
            setIsLoadingStats(false);
        }
    };

    const handleAddUser = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);

        try {
            const response = await fetch("/api/users/register", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(newUser),
            });

            if (response.ok) {
                toast.success("User Berhasil Ditambahkan", {
                    description: "User baru telah ditambahkan ke sistem."
                });
                setShowAddUser(false);
                setNewUser({
                    name: "",
                    email: "",
                    password: "",
                    role: "ENUMERATOR",
                    phone: "",
                    nip: "",
                });
                loadStats();
            } else {
                const error = await response.json();
                toast.error("Gagal Menambahkan User", {
                    description: error.error || "Terjadi kesalahan saat menambahkan user."
                });
            }
        } catch (error) {
            console.error("Error adding user:", error);
            toast.error("Terjadi Kesalahan", {
                description: "Gagal menambahkan user. Silakan coba lagi."
            });
        } finally {
            setIsLoading(false);
        }
    };

    const handleExportData = async () => {
        try {
            const response = await fetch("/api/businesses/export");
            if (response.ok) {
                const blob = await response.blob();
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `businesses-export-${new Date().toISOString().split("T")[0]}.csv`;
                a.click();
            }
        } catch (error) {
            console.error("Error exporting data:", error);
            toast.error("Gagal Export Data", {
                description: "Terjadi kesalahan saat mengekspor data."
            });
        }
    };

    const [isLoggingOut, setIsLoggingOut] = useState(false);

    const onSignOut = async () => {
        if (isLoggingOut) return;

        setIsLoggingOut(true);
        try {
            await handleSignOut();
        } catch (error) {
            toast.error("Gagal logout", {
                description: "Silakan coba lagi atau refresh halaman",
            });
            setIsLoggingOut(false);
        }
    };

    // Get kecamatans for expanded kabupaten
    const getKecamatansForKab = (kabName: string) => {
        if (!regionStats) return [];
        return regionStats.kecamatan.filter(k => k.kabupaten === kabName);
    };

    // Get desas for expanded kecamatan
    const getDesasForKec = (kabName: string, kecName: string) => {
        if (!regionStats) return [];
        return regionStats.desa.filter(d => d.kabupaten === kabName && d.kecamatan === kecName);
    };

    if (status === "loading" || !session || session.user.role !== "ADMIN") {
        return null;
    }

    return (
        <div className="h-full w-full overflow-y-auto max-w-7xl mx-auto space-y-8 p-6 pb-32 md:pb-24">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-primary tracking-tight">Admin Dashboard</h1>
                    <p className="text-slate-500 mt-1">
                        Kelola pengguna dan monitor data usaha
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Button onClick={() => { loadStats(); loadMonitoringStats(); }} variant="outline" size="sm" className="rounded-full border-orange-200 text-primary hover:bg-orange-50">
                        Refresh Data
                    </Button>
                </div>
            </div>

            {/* Summary Stats Cards */}
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
                <Card className="rounded-3xl shadow-sm border-slate-100 hover:shadow-md transition-shadow">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-slate-500">Total Pengguna</CardTitle>
                        <div className="h-8 w-8 rounded-full bg-orange-50 flex items-center justify-center">
                            <Users className="h-4 w-4 text-primary" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-slate-800">{stats.totalUsers}</div>
                    </CardContent>
                </Card>

                <Card className="rounded-3xl shadow-sm border-slate-100 hover:shadow-md transition-shadow">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-slate-500">Total Usaha</CardTitle>
                        <div className="h-8 w-8 rounded-full bg-orange-50 flex items-center justify-center">
                            <Building2 className="h-4 w-4 text-secondary" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-slate-800">{stats.totalBusinesses}</div>
                    </CardContent>
                </Card>

                <Card className="rounded-3xl shadow-sm border-slate-100 hover:shadow-md transition-shadow">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-slate-500">Usaha Aktif</CardTitle>
                        <div className="h-8 w-8 rounded-full bg-green-50 flex items-center justify-center">
                            <MapPin className="h-4 w-4 text-green-600" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-slate-800">{stats.activeBusinesses}</div>
                    </CardContent>
                </Card>

                <Card className="rounded-3xl shadow-sm border-slate-100 hover:shadow-md transition-shadow">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-slate-500">Belum Sync</CardTitle>
                        <div className="h-8 w-8 rounded-full bg-orange-50 flex items-center justify-center">
                            <Download className="h-4 w-4 text-orange-600" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-slate-800">{stats.unsyncedBusinesses}</div>
                    </CardContent>
                </Card>
            </div>

            {/* Monitoring Section */}
            <div className="grid gap-6 lg:grid-cols-2">
                {/* Geotagging per User */}
                <Card className="rounded-3xl shadow-sm border-slate-100">
                    <CardHeader>
                        <div className="flex items-center gap-2">
                            <BarChart3 className="h-5 w-5 text-primary" />
                            <CardTitle className="text-xl text-primary">Geotagging per Pengguna</CardTitle>
                        </div>
                        <CardDescription>
                            Jumlah data usaha yang diambil oleh setiap petugas
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {isLoadingStats ? (
                            <div className="h-32 flex items-center justify-center">
                                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                            </div>
                        ) : userStats.length === 0 ? (
                            <div className="h-32 flex items-center justify-center text-slate-400">
                                Belum ada data
                            </div>
                        ) : (
                            <div className="max-h-80 overflow-y-auto">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead className="text-xs">Pengguna</TableHead>
                                            <TableHead className="text-xs text-right">Jumlah</TableHead>
                                            <TableHead className="text-xs w-24">Progress</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {userStats.slice(0, 10).map((user) => {
                                            const maxCount = userStats[0]?.count || 1;
                                            const percentage = (user.count / maxCount) * 100;
                                            return (
                                                <TableRow key={user.userId}>
                                                    <TableCell className="py-2">
                                                        <div className="flex flex-col">
                                                            <span className="text-sm font-medium">{user.name}</span>
                                                            <span className="text-xs text-slate-400">{user.email}</span>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="text-right font-bold text-primary">{user.count}</TableCell>
                                                    <TableCell>
                                                        <div className="w-full bg-slate-100 rounded-full h-2">
                                                            <div
                                                                className="bg-primary h-2 rounded-full transition-all"
                                                                style={{ width: `${percentage}%` }}
                                                            />
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* Progress per Region */}
                <Card className="rounded-3xl shadow-sm border-slate-100">
                    <CardHeader>
                        <div className="flex items-center gap-2">
                            <Map className="h-5 w-5 text-primary" />
                            <CardTitle className="text-xl text-primary">Progress per Wilayah</CardTitle>
                        </div>
                        <CardDescription>
                            Klik untuk melihat detail kecamatan dan desa
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {isLoadingStats ? (
                            <div className="h-32 flex items-center justify-center">
                                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                            </div>
                        ) : !regionStats || regionStats.kabupaten.length === 0 ? (
                            <div className="h-32 flex items-center justify-center text-slate-400">
                                Belum ada data wilayah
                            </div>
                        ) : (
                            <div className="max-h-80 overflow-y-auto space-y-1">
                                {regionStats.kabupaten.map((kab) => (
                                    <div key={kab.name} className="border border-slate-100 rounded-xl overflow-hidden">
                                        {/* Kabupaten Row */}
                                        <button
                                            onClick={() => setExpandedKab(expandedKab === kab.name ? null : kab.name)}
                                            className="w-full flex items-center justify-between p-3 hover:bg-slate-50 transition-colors"
                                        >
                                            <div className="flex items-center gap-2">
                                                {expandedKab === kab.name ? (
                                                    <ChevronDown className="h-4 w-4 text-slate-400" />
                                                ) : (
                                                    <ChevronRight className="h-4 w-4 text-slate-400" />
                                                )}
                                                <span className="font-medium text-sm">{kab.name}</span>
                                            </div>
                                            <span className="text-sm font-bold text-primary bg-orange-50 px-2 py-0.5 rounded-full">
                                                {kab.count}
                                            </span>
                                        </button>

                                        {/* Kecamatan List */}
                                        {expandedKab === kab.name && (
                                            <div className="bg-slate-50/50 border-t border-slate-100">
                                                {getKecamatansForKab(kab.name).map((kec) => (
                                                    <div key={`${kec.kabupaten}-${kec.kecamatan}`}>
                                                        <button
                                                            onClick={() => setExpandedKec(
                                                                expandedKec === `${kec.kabupaten}-${kec.kecamatan}`
                                                                    ? null
                                                                    : `${kec.kabupaten}-${kec.kecamatan}`
                                                            )}
                                                            className="w-full flex items-center justify-between px-6 py-2 hover:bg-slate-100/50 transition-colors"
                                                        >
                                                            <div className="flex items-center gap-2">
                                                                {expandedKec === `${kec.kabupaten}-${kec.kecamatan}` ? (
                                                                    <ChevronDown className="h-3 w-3 text-slate-400" />
                                                                ) : (
                                                                    <ChevronRight className="h-3 w-3 text-slate-400" />
                                                                )}
                                                                <span className="text-sm text-slate-600">{kec.kecamatan}</span>
                                                            </div>
                                                            <span className="text-xs font-medium text-slate-500">{kec.count}</span>
                                                        </button>

                                                        {/* Desa List */}
                                                        {expandedKec === `${kec.kabupaten}-${kec.kecamatan}` && (
                                                            <div className="bg-white border-t border-slate-100">
                                                                {getDesasForKec(kec.kabupaten, kec.kecamatan).map((desa) => (
                                                                    <div
                                                                        key={`${desa.kabupaten}-${desa.kecamatan}-${desa.desa}`}
                                                                        className="flex items-center justify-between px-10 py-1.5 text-xs"
                                                                    >
                                                                        <span className="text-slate-500">{desa.desa}</span>
                                                                        <span className="text-slate-400">{desa.count}</span>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
                <Card className="rounded-3xl shadow-sm border-slate-100">
                    <CardHeader>
                        <CardTitle className="text-xl text-primary">Manajemen Pengguna</CardTitle>
                        <CardDescription>
                            Tambah dan kelola pengguna aplikasi
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Button
                            onClick={() => setShowAddUser(!showAddUser)}
                            className="w-full bg-primary hover:bg-accent hover:text-primary-foreground rounded-full h-12 text-base font-medium transition-colors"
                        >
                            <Plus className="h-5 w-5 mr-2" />
                            Tambah Pengguna Baru
                        </Button>

                        {showAddUser && (
                            <form onSubmit={handleAddUser} className="mt-8 space-y-5 bg-slate-50/50 p-6 rounded-2xl border border-slate-100">
                                <div className="space-y-2">
                                    <Label htmlFor="name">Nama Lengkap</Label>
                                    <Input
                                        id="name"
                                        value={newUser.name}
                                        onChange={(e) =>
                                            setNewUser({ ...newUser, name: e.target.value })
                                        }
                                        required
                                        className="bg-white border-slate-200 rounded-xl"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="email">Email</Label>
                                    <Input
                                        id="email"
                                        type="email"
                                        value={newUser.email}
                                        onChange={(e) =>
                                            setNewUser({ ...newUser, email: e.target.value })
                                        }
                                        required
                                        className="bg-white border-slate-200 rounded-xl"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="password">Password</Label>
                                    <Input
                                        id="password"
                                        type="password"
                                        value={newUser.password}
                                        onChange={(e) =>
                                            setNewUser({ ...newUser, password: e.target.value })
                                        }
                                        required
                                        className="bg-white border-slate-200 rounded-xl"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="role">Role</Label>
                                    <Select
                                        value={newUser.role}
                                        onValueChange={(value) =>
                                            setNewUser({ ...newUser, role: value })
                                        }
                                    >
                                        <SelectTrigger className="bg-white border-slate-200 rounded-xl">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="ADMIN">Admin</SelectItem>
                                            <SelectItem value="SUPERVISOR">Supervisor</SelectItem>
                                            <SelectItem value="ENUMERATOR">Enumerator</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="phone">Telepon (Opsional)</Label>
                                    <Input
                                        id="phone"
                                        value={newUser.phone}
                                        onChange={(e) =>
                                            setNewUser({ ...newUser, phone: e.target.value })
                                        }
                                        className="bg-white border-slate-200 rounded-xl"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="nip">NIP (Opsional)</Label>
                                    <Input
                                        id="nip"
                                        value={newUser.nip}
                                        onChange={(e) =>
                                            setNewUser({ ...newUser, nip: e.target.value })
                                        }
                                        className="bg-white border-slate-200 rounded-xl"
                                    />
                                </div>

                                <div className="flex gap-3 pt-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setShowAddUser(false)}
                                        className="flex-1 rounded-full border-slate-200"
                                    >
                                        Batal
                                    </Button>
                                    <Button type="submit" disabled={isLoading} className="flex-1 rounded-full bg-primary hover:bg-primary/90">
                                        {isLoading ? "Menyimpan..." : "Simpan"}
                                    </Button>
                                </div>
                            </form>
                        )}
                    </CardContent>
                </Card>

                <Card className="rounded-3xl shadow-sm border-slate-100 h-fit">
                    <CardHeader>
                        <CardTitle className="text-xl text-primary">Export Data</CardTitle>
                        <CardDescription>
                            Download data usaha dalam format CSV
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Button onClick={handleExportData} variant="outline" className="w-full h-12 rounded-full border-orange-200 text-primary hover:bg-orange-50">
                            <Download className="h-4 w-4 mr-2" />
                            Export ke CSV
                        </Button>
                    </CardContent>
                </Card>
            </div>

            {/* Logout Button Section */}
            <div className="pt-8 border-t border-slate-200">
                <Button
                    onClick={onSignOut}
                    disabled={isLoggingOut}
                    variant="destructive"
                    className="w-full h-12 rounded-full bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 shadow-sm text-base font-medium disabled:opacity-50"
                >
                    {isLoggingOut ? (
                        <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                    ) : (
                        <LogOut className="h-5 w-5 mr-2" />
                    )}
                    {isLoggingOut ? "Logging out..." : "Logout"}
                </Button>
            </div>
        </div>
    );
}
