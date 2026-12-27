import { loadAreasDexie } from "@/modules/forms/areas";

const FIELD_PAGES = "field-pages"; // sama dengan cacheName di next.config.ts
const OWNER_KEY = "sigura-field-owner";

/** Hapus salinan halaman dan respons API milik pengguna. Outbox tidak disentuh. */
export async function clearSavedPages(): Promise<void> {
  if (!("caches" in window)) return;
  await Promise.all([FIELD_PAGES, "pages-cache", "api-cache"].map((name) => caches.delete(name)));
}

/** Pasang service worker lalu simpan halaman lapangan pengguna ini, agar aplikasi bisa dibuka tanpa jaringan. */
export async function saveFieldPages(userId: string, urls: string[]): Promise<void> {
  await navigator.serviceWorker.register("/sw.js");
  if (!navigator.onLine) return;

  // Salinan membawa ownerUserId; milik pengguna sebelumnya tidak boleh tersisa di perangkat bersama.
  if (localStorage.getItem(OWNER_KEY) !== userId) {
    await clearSavedPages();
    localStorage.setItem(OWNER_KEY, userId);
  }

  const cache = await caches.open(FIELD_PAGES);
  await Promise.allSettled([
    loadAreasDexie(),
    ...urls.map(async (url) => {
      // "manual": pengalihan ke login tidak boleh menimpa salinan halaman.
      const response = await fetch(url, { redirect: "manual" });
      if (response.ok) await cache.put(url, response);
    }),
  ]);
}
