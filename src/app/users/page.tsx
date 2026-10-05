"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { UserList } from "@/components/users/UserList";
import { CreateUserForm } from "@/components/users/CreateUserForm";
import { PageContainer } from "@/components/layout/PageContainer";
import { Skeleton } from "@/components/ui/skeleton";

interface User {
    id: string;
    name: string;
    email: string;
    role: "ADMIN" | "SUPERVISOR" | "ENUMERATOR";
    phone: string | null;
    nip: string | null;
    isActive: boolean;
    createdAt: Date;
}

export default function UsersPage() {
    const { data: session, status } = useSession();
    const router = useRouter();
    const [users, setUsers] = useState<User[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [showCreateForm, setShowCreateForm] = useState(false);

    // RBAC: Redirect non-ADMIN users
    useEffect(() => {
        if (status === "loading") return;
        if (!session || session.user.role !== "ADMIN") {
            router.push("/kegiatan");
        }
    }, [session, status, router]);

    // Fetch users
    const fetchUsers = useCallback(async () => {
        try {
            setIsLoading(true);
            const response = await fetch("/api/users");
            if (response.ok) {
                const data = await response.json();
                setUsers(data);
            }
        } catch (error) {
            console.error("Error fetching users:", error);
            toast.error("Gagal Memuat Data", {
                description: "Terjadi kesalahan saat memuat data pengguna.",
            });
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        if (session?.user.role !== "ADMIN") return;

        const timer = window.setTimeout(() => {
            void fetchUsers();
        }, 0);

        return () => window.clearTimeout(timer);
    }, [session?.user.role, fetchUsers]);

    const handleDelete = async (user: User) => {
        try {
            const response = await fetch(`/api/users/${user.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ isActive: false }),
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || "Gagal menonaktifkan pengguna");
            }

            // Refresh user list
            await fetchUsers();
        } catch (error: unknown) {
            console.error("Delete error:", error);
            throw error;
        }
    };

    const handleUpdate = async (user: User, data: Record<string, unknown>) => {
        try {
            const response = await fetch(`/api/users/${user.id}`, {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(data),
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || "Gagal memperbarui pengguna");
            }

            // Refresh user list
            await fetchUsers();
        } catch (error: unknown) {
            console.error("Update error:", error);
            throw error;
        }
    };

    const handleCreateSuccess = () => {
        setShowCreateForm(false);
        fetchUsers();
    };

    // Show nothing while checking auth or if not admin
    if (status === "loading" || !session || session.user.role !== "ADMIN") {
        return null;
    }

    return (
        <PageContainer width="data">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-primary tracking-tight">Daftar Pengguna</h1>
                    <p className="text-muted-foreground mt-1">
                        Kelola akun pengguna aplikasi
                    </p>
                </div>
                <Button
                    onClick={() => setShowCreateForm(true)}
                    className="bg-primary hover:bg-accent hover:text-primary-foreground rounded-full h-12 px-6 font-medium shadow-lg"
                >
                    <Plus className="h-5 w-5 mr-2" />
                    Tambah Pengguna
                </Button>
            </div>

            {isLoading ? (
                <div className="flex flex-col gap-2">
                    {Array.from({ length: 5 }).map((_, i) => (
                        <Skeleton key={i} className="h-12 w-full rounded-md" />
                    ))}
                </div>
            ) : (
                <UserList
                    data={users}
                    onDelete={handleDelete}
                    onUpdate={handleUpdate}
                    onDeleteSuccess={fetchUsers}
                />
            )}

            {showCreateForm && (
                <CreateUserForm
                    open={showCreateForm}
                    onOpenChange={setShowCreateForm}
                    onSuccess={handleCreateSuccess}
                />
            )}
        </PageContainer>
    );
}
