import { signOut } from "next-auth/react";

/**
 * Handle sign out with proper error handling
 * @returns Promise that resolves when signOut completes or rejects on error
 */
export async function handleSignOut(): Promise<void> {
  try {
    const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
    await signOut({ callbackUrl: `${baseUrl}/login` });
  } catch (error) {
    console.error("Sign out error:", error);
    // Fallback: force redirect to login
    if (typeof window !== "undefined") {
      window.location.href = "/login";
    }
    throw error;
  }
}

/**
 * Clear all local storage related to the app
 * Call this before signOut for complete cleanup
 */
export function clearLocalData(): void {
  if (typeof window === "undefined") return;

  try {
    // Clear any app-specific localStorage items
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
