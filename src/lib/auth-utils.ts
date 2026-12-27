import { signOut } from "next-auth/react";
import { clearSavedPages } from "@/lib/offline-pages";

/**
 * Handle sign out dengan proper error handling.
 * 
 * PENTING untuk Production:
 * - Menggunakan signOut dengan redirect: false untuk menghindari masalah NEXTAUTH_URL
 * - Pemanggil melakukan navigasi internal ke /login setelah signOut selesai
 * 
 * @returns Promise yang resolve setelah signOut selesai
 */
export async function handleSignOut(navigate: (href: string) => void): Promise<void> {
  try {
    // Gunakan redirect: false untuk menghindari masalah dengan NEXTAUTH_URL di production
    // Ini mencegah NextAuth melakukan redirect ke localhost yang kadang terjadi
    // jika NEXTAUTH_URL tidak dikonfigurasi dengan benar
    await signOut({ redirect: false });
    await clearSavedPages();

    navigate("/login");
  } catch (error) {
    console.error("Sign out error:", error);
    // Fallback navigasi tetap melalui router Next dari pemanggil.
    navigate("/login");
    throw error;
  }
}
