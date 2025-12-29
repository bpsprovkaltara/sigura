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
import { Users, Building2, MapPin, Plus, Download, LogOut, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { handleSignOut } from "@/lib/auth-utils";

interface Stats {
    totalUsers: number;
    totalBusinesses: number;
    activeBusinesses: number;
    unsyncedBusinesses: number;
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
                    unsyncedBusinesses: 0, // This would come from IndexedDB on client side
                });
            }
        } catch (error) {
            console.error("Error loading stats:", error);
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
                    <Button onClick={() => loadStats()} variant="outline" size="sm" className="rounded-full border-orange-200 text-primary hover:bg-orange-50">
                        Refresh Data
                    </Button>
                </div>
            </div>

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
