import type { Category } from "./db";

/**
 * Map Utilities for Geotagging Display
 * 
 * Helper functions for converting business data to GeoJSON,
 * category-based coloring, and ownership-based styling.
 */

/**
 * KBLI 2025 Category Color Scheme
 * Each category (A-U) has a distinct color for map visualization
 */
export const CATEGORY_COLORS: Record<Category, string> = {
    A: "#22C55E", // Pertanian - Green
    B: "#78716C", // Pertambangan - Stone
    C: "#A855F7", // Industri Pengolahan - Purple
    D: "#FACC15", // Listrik/Gas - Yellow
    E: "#06B6D4", // Air/Limbah - Cyan
    F: "#F97316", // Konstruksi - Orange
    G: "#3B82F6", // Perdagangan - Blue
    H: "#EF4444", // Pengangkutan - Red
    I: "#EC4899", // Akomodasi/Makan - Pink
    J: "#8B5CF6", // Informasi/Komunikasi - Violet
    K: "#14B8A6", // Keuangan - Teal
    L: "#84CC16", // Real Estat - Lime
    M: "#6366F1", // Profesional - Indigo
    N: "#F59E0B", // Penyewaan - Amber
    O: "#64748B", // Pemerintahan - Slate
    P: "#10B981", // Pendidikan - Emerald
    Q: "#E11D48", // Kesehatan - Rose
    R: "#D946EF", // Hiburan - Fuchsia
    S: "#6B7280", // Jasa Lainnya - Gray
    T: "#A3E635", // Rumah Tangga - Light Green
    U: "#0EA5E9", // Badan Internasional - Sky
};

/** Default color for uncategorized businesses */
export const DEFAULT_CATEGORY_COLOR = "#6B7280"; // Gray

/**
 * Get color for a category
 */
export function getCategoryColor(category: Category | string | null | undefined): string {
    if (!category) return DEFAULT_CATEGORY_COLOR;
    return CATEGORY_COLORS[category as Category] || DEFAULT_CATEGORY_COLOR;
}

/**
 * Get opacity based on ownership
 * Own businesses: fully opaque, others: semi-transparent
 */
export function getOwnershipOpacity(isOwn: boolean): number {
    return isOwn ? 1.0 : 0.5;
}

/**
 * MapLibre expression for category-based coloring
 * Uses "match" expression for efficient GPU-side evaluation
 */
export function getCategoryColorExpression(): unknown[] {
    const matchCases: (string | string[])[] = [];

    for (const [category, color] of Object.entries(CATEGORY_COLORS)) {
        matchCases.push(category, color);
    }

    return [
        "match",
        ["get", "category"],
        ...matchCases,
        DEFAULT_CATEGORY_COLOR // fallback
    ];
}

/**
 * MapLibre expression for ownership-based opacity
 */
export function getOwnershipOpacityExpression(): unknown[] {
    return [
        "case",
        ["==", ["get", "isOwn"], true], 1.0,
        0.5
    ];
}

/**
 * Debounce function for viewport loading
 */
export function debounce<T extends (...args: Parameters<T>) => void>(
    func: T,
    wait: number
): (...args: Parameters<T>) => void {
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    return (...args: Parameters<T>) => {
        if (timeoutId) {
            clearTimeout(timeoutId);
        }
        timeoutId = setTimeout(() => {
            func(...args);
        }, wait);
    };
}

/**
 * Generate a simple hash for viewport caching
 */
export function getViewportHash(bounds: {
    minLng: number;
    minLat: number;
    maxLng: number;
    maxLat: number;
}): string {
    // Round to 2 decimal places for grouping nearby viewports
    const { minLng, minLat, maxLng, maxLat } = bounds;
    return `${minLng.toFixed(2)}_${minLat.toFixed(2)}_${maxLng.toFixed(2)}_${maxLat.toFixed(2)}`;
}
