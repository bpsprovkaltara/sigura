"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { toast } from "sonner";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from "@/components/ui/sheet";
import {
    Form,
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Button, buttonVariants } from "@/components/ui/button";
import { DataTableCard } from "@/components/patterns/data-table-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Pencil, UserX, Loader2, Users } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { ROLE_LABEL } from "@/lib/labels";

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

interface UserListProps {
    data: User[];
    onDelete: (user: User) => Promise<void>;
    onUpdate: (user: User, data: Record<string, unknown>) => Promise<void>;
    onDeleteSuccess?: () => void;
}

const updateUserSchema = z.object({
    name: z.string().min(1, "Nama harus diisi"),
    email: z.string().email("Email tidak valid"),
    role: z.enum(["ADMIN", "SUPERVISOR", "ENUMERATOR"]),
    phone: z.string().optional(),
    nip: z.string().optional(),
    isActive: z.boolean(),
});

type UpdateUserFormData = z.infer<typeof updateUserSchema>;

export function UserList({ data, onDelete, onUpdate, onDeleteSuccess }: UserListProps) {
    const [selectedUser, setSelectedUser] = useState<User | null>(null);
    const [userToDelete, setUserToDelete] = useState<User | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isUpdating, setIsUpdating] = useState(false);

    const form = useForm<UpdateUserFormData>({
        resolver: zodResolver(updateUserSchema),
    });

    const handleEdit = (user: User) => {
        setSelectedUser(user);
        form.reset({
            name: user.name,
            email: user.email,
            role: user.role,
            phone: user.phone || "",
            nip: user.nip || "",
            isActive: user.isActive,
        });
    };

    const handleUpdate = async (data: UpdateUserFormData) => {
        if (!selectedUser) return;

        try {
            setIsUpdating(true);
            await onUpdate(selectedUser, data);
            toast.success("Pengguna Berhasil Diperbarui", {
                description: `Data ${selectedUser.name} telah diperbarui.`,
            });
            setSelectedUser(null);
        } catch (error: unknown) {
            toast.error("Gagal Memperbarui Pengguna", {
                description: error instanceof Error ? error.message : "Terjadi kesalahan saat memperbarui pengguna.",
            });
        } finally {
            setIsUpdating(false);
        }
    };

    const handleDeleteConfirm = async () => {
        if (!userToDelete) return;

        try {
            setIsDeleting(true);
            await onDelete(userToDelete);
            toast.success("Pengguna Berhasil Dinonaktifkan", {
                description: `Akun ${userToDelete.name} telah dinonaktifkan.`,
            });
            setUserToDelete(null);
            onDeleteSuccess?.();
        } catch (error: unknown) {
            toast.error("Gagal Menonaktifkan Pengguna", {
                description: error instanceof Error ? error.message : "Terjadi kesalahan saat menonaktifkan pengguna.",
            });
        } finally {
            setIsDeleting(false);
        }
    };


    if (data.length === 0) {
        return <EmptyState icon={Users} title="Belum ada pengguna terdaftar" />;
    }

    return (
        <>
            <DataTableCard>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead className="pl-6">Nama</TableHead>
                            <TableHead>Email</TableHead>
                            <TableHead>Peran</TableHead>
                            <TableHead>NIP</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="pr-6 text-right">Aksi</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {data.map((user) => (
                            <TableRow key={user.id}>
                                <TableCell className="pl-6 font-medium">{user.name}</TableCell>
                                <TableCell>{user.email}</TableCell>
                                <TableCell>
                                    <Badge variant="outline">{ROLE_LABEL[user.role]}</Badge>
                                </TableCell>
                                <TableCell className="font-mono text-xs">{user.nip || "-"}</TableCell>
                                <TableCell>
                                    <StatusBadge variant={user.isActive ? "approved" : "draft"}>
                                        {user.isActive ? "Aktif" : "Nonaktif"}
                                    </StatusBadge>
                                </TableCell>
                                <TableCell className="pr-6 text-right">
                                    <div className="flex justify-end gap-1">
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => handleEdit(user)}
                                            aria-label={`Ubah ${user.name}`}
                                        >
                                            <Pencil />
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setUserToDelete(user);
                                            }}
                                            aria-label={`Nonaktifkan ${user.name}`}
                                        >
                                            <UserX />
                                        </Button>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </DataTableCard>

            {/* Edit User Sheet */}
            <Sheet open={!!selectedUser} onOpenChange={(open) => !open && setSelectedUser(null)}>
                <SheetContent className="w-full overflow-y-auto sm:max-w-[500px]">
                    <SheetHeader>
                        <SheetTitle>Ubah Pengguna</SheetTitle>
                        <SheetDescription>
                            Perbarui informasi pengguna {selectedUser?.name}
                        </SheetDescription>
                    </SheetHeader>

                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(handleUpdate)} className="space-y-4 px-4 pb-6">
                            <FormField
                                control={form.control}
                                name="name"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Nama Lengkap</FormLabel>
                                        <FormControl>
                                            <Input {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <FormField
                                control={form.control}
                                name="email"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Email</FormLabel>
                                        <FormControl>
                                            <Input type="email" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <FormField
                                control={form.control}
                                name="role"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Peran</FormLabel>
                                        <Select
                                            onValueChange={field.onChange}
                                            defaultValue={field.value}
                                        >
                                            <FormControl>
                                                <SelectTrigger className="w-full">
                                                    <SelectValue />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                                <SelectItem value="ADMIN">Admin</SelectItem>
                                                <SelectItem value="SUPERVISOR">Supervisor</SelectItem>
                                                <SelectItem value="ENUMERATOR">Enumerator</SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <FormField
                                control={form.control}
                                name="nip"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>NIP (Opsional)</FormLabel>
                                        <FormControl>
                                            <Input {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <FormField
                                control={form.control}
                                name="phone"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Nomor Telepon (Opsional)</FormLabel>
                                        <FormControl>
                                            <Input {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <FormField
                                control={form.control}
                                name="isActive"
                                render={({ field }) => (
                                    <FormItem className="flex flex-row items-center justify-between border p-4">
                                        <div className="space-y-0.5">
                                            <FormLabel>Status Aktif</FormLabel>
                                            <FormDescription>
                                                Nonaktifkan untuk melarang login pengguna
                                            </FormDescription>
                                        </div>
                                        <FormControl>
                                            <Switch
                                                checked={field.value}
                                                onCheckedChange={field.onChange}
                                            />
                                        </FormControl>
                                    </FormItem>
                                )}
                            />

                            <div className="flex gap-2 pt-4">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setSelectedUser(null)}
                                    disabled={isUpdating}
                                    className="flex-1"
                                >
                                    Batal
                                </Button>
                                <Button type="submit" loading={isUpdating} className="flex-1">
                                    Simpan
                                </Button>
                            </div>
                        </form>
                    </Form>
                </SheetContent>
            </Sheet>

            {/* Delete Confirmation Dialog */}
            <AlertDialog open={!!userToDelete} onOpenChange={(open) => !open && setUserToDelete(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Nonaktifkan Pengguna?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Akun <strong>{userToDelete?.name}</strong> tidak lagi dapat masuk setelah dinonaktifkan.
                            Admin dapat mengaktifkannya kembali melalui editor pengguna.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={handleDeleteConfirm}
                            disabled={isDeleting}
                            className={buttonVariants({ variant: "destructive" })}
                        >
                            {isDeleting && <Loader2 className="animate-spin" />}
                            Nonaktifkan
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
