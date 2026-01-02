/**
 * Photo URL Utilities
 *
 * Helper functions untuk menangani URL foto yang bekerja
 * baik di localhost maupun Docker deployment.
 */

/**
 * Mengubah photoUrl menjadi URL yang valid untuk ditampilkan.
 *
 * Menangani berbagai format URL:
 * - Absolute URL (http://... atau https://...) - dikembalikan apa adanya
 * - Relative path (/api/photos/...) - dikembalikan apa adanya
 * - Old format (/uploads/photos/...) - dikonversi ke /api/photos/...
 * - Base64 data URL (data:image/...) - dikembalikan apa adanya
 *
 * @param photoUrl - URL foto dari database atau local storage
 * @returns URL yang valid untuk ditampilkan, atau undefined jika tidak ada
 */
export function getPhotoUrl(photoUrl: string | undefined | null): string | undefined {
    if (!photoUrl) return undefined;

    // Base64 data URL - return as is (untuk foto lokal yang belum sync)
    if (photoUrl.startsWith("data:image/")) {
        return photoUrl;
    }

    // Already using API route - return as is
    if (photoUrl.startsWith("/api/photos/")) {
        return photoUrl;
    }

    // Absolute URL with API photos path - return as is
    if (photoUrl.includes("/api/photos/")) {
        return photoUrl;
    }

    // Old format: /uploads/photos/filename.jpg -> /api/photos/filename.jpg
    if (photoUrl.startsWith("/uploads/photos/")) {
        const filename = photoUrl.replace("/uploads/photos/", "");
        return `/api/photos/${filename}`;
    }

    // Old format with absolute URL: http://localhost:3000/uploads/photos/filename.jpg
    const uploadsMatch = photoUrl.match(/\/uploads\/photos\/(.+)$/);
    if (uploadsMatch) {
        return `/api/photos/${uploadsMatch[1]}`;
    }

    // Other absolute URLs (external images) - return as is
    if (photoUrl.startsWith("http://") || photoUrl.startsWith("https://")) {
        return photoUrl;
    }

    // Just a filename - assume it's in uploads/photos
    if (!photoUrl.includes("/") && (photoUrl.endsWith(".jpg") || photoUrl.endsWith(".jpeg") || photoUrl.endsWith(".png"))) {
        return `/api/photos/${photoUrl}`;
    }

    // Unknown format - return as is and let browser handle it
    return photoUrl;
}

/**
 * Memeriksa apakah photoUrl adalah base64 data URL (foto lokal).
 */
export function isLocalPhoto(photoUrl: string | undefined | null): boolean {
    return !!photoUrl && photoUrl.startsWith("data:image/");
}

/**
 * Memeriksa apakah photoUrl valid (ada dan bukan string kosong).
 */
export function hasPhoto(photoUrl: string | undefined | null): boolean {
    return !!photoUrl && photoUrl.length > 0;
}
