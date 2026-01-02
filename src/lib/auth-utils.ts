import { signOut } from "next-auth/react";

/**
 * Handle sign out dengan proper error handling.
 * 
 * PENTING untuk Production:
 * - Menggunakan signOut dengan redirect: false untuk menghindari masalah NEXTAUTH_URL
 * - Melakukan redirect manual ke /login setelah signOut selesai
 * 
 * @returns Promise yang resolve setelah signOut selesai
 */
export async function handleSignOut(): Promise<void> {
  try {
    // Gunakan redirect: false untuk menghindari masalah dengan NEXTAUTH_URL di production
    // Ini mencegah NextAuth melakukan redirect ke localhost yang kadang terjadi
    // jika NEXTAUTH_URL tidak dikonfigurasi dengan benar
    await signOut({ redirect: false });

    // Redirect manual ke halaman login menggunakan path relatif
    // Ini akan selalu menggunakan domain yang benar (tidak hardcoded)
    if (typeof window !== "undefined") {
      window.location.href = "/login";
    }
  } catch (error) {
    console.error("Sign out error:", error);
    // Fallback: force redirect ke login menggunakan path relatif
    if (typeof window !== "undefined") {
      window.location.href = "/login";
    }
    throw error;
  }
}

/**
 * Clear semua local storage yang terkait dengan aplikasi.
 * Panggil ini sebelum signOut untuk cleanup lengkap.
 */
export function clearLocalData(): void {
  if (typeof window === "undefined") return;

  try {
    // Clear app-specific localStorage items
    const keysToRemove = ["sigura-", "map-store"];
    for (const key of Object.keys(localStorage)) {
      if (keysToRemove.some((prefix) => key.startsWith(prefix))) {
        localStorage.removeItem(key);
      }
    }
  } catch (error) {
    console.error("Error clearing local data:", error);
  }
}
