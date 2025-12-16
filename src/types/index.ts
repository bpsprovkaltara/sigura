/**
 * Shared Types untuk SIGURA Application
 *
 * File ini berisi type definitions yang digunakan di seluruh aplikasi.
 * Import dari sini untuk konsistensi type di seluruh codebase.
 *
 * @module types
 */

// ============================================================================
// ENUMS
// ============================================================================

/**
 * Role pengguna dalam sistem
 */
export type UserRole = "ADMIN" | "ENUMERATOR" | "SUPERVISOR";

/**
 * Kategori usaha berdasarkan skala
 * - UMK: Usaha Mikro Kecil
 * - UMB: Usaha Menengah Besar
 */
export type BusinessCategory = "UMK" | "UMB";

/**
 * Status operasional usaha
 * - ACTIVE: Aktif beroperasi
 * - INACTIVE: Tutup sementara
 * - CLOSED: Tutup permanen
 */
export type BusinessStatus = "ACTIVE" | "INACTIVE" | "CLOSED";

// ============================================================================
// LOCATION TYPES
// ============================================================================

/**
 * Koordinat geografis
 */
export interface LatLng {
    lat: number;
    lng: number;
}

/**
 * Informasi lokasi lengkap dengan akurasi
 */
export interface LocationInfo extends LatLng {
    accuracy: number;
}

// ============================================================================
// SLS (Satuan Lingkungan Setempat) TYPES
// ============================================================================

/**
 * Informasi wilayah SLS
 */
export interface SLSInfo {
    slsCode: string;
    slsName: string;
    desa: string;
    kecamatan: string;
    kabupaten: string;
    provinsi: string;
}

/**
 * SLS Boundary dengan GeoJSON data
 */
export interface SLSBoundary extends SLSInfo {
    id: string;
    geojson: GeoJSON.FeatureCollection | GeoJSON.Feature;
}

// ============================================================================
// USER TYPES
// ============================================================================

/**
 * Data user dasar
 */
export interface User {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    phone?: string;
    nip?: string;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

/**
 * Data user untuk session (tanpa password)
 */
export interface SessionUser {
    id: string;
    name: string;
    email: string;
    role: UserRole;
}

// ============================================================================
// BUSINESS TYPES
// ============================================================================

/**
 * Data usaha lengkap
 */
export interface Business {
    id: number;
    name: string;
    commercialName: string;
    ownerName: string;

    address: string;
    phone?: string;
    whatsapp?: string;
    email?: string;
    website?: string;

    category?: BusinessCategory;
    kbli?: string;
    businessActivity: string;
    yearEstablished?: number;
    products: string;
    nib?: string;

    status: BusinessStatus;
    latitude: number;
    longitude: number;
    accuracy: number;
    photoUrl?: string;
    photoBlob?: string;
    slsCode?: string;

    userId?: string;
    createdAt: Date;
    updatedAt?: Date;
    syncedAt?: Date;
}

/**
 * Data usaha untuk IndexedDB (local storage)
 */
export interface LocalBusiness extends Omit<Business, "id" | "updatedAt" | "syncedAt"> {
    id?: number;
    photo?: string;
    isSynced: boolean;
}

/**
 * Input untuk membuat usaha baru
 */
export interface CreateBusinessInput {
    name: string;
    businessActivity: string;
    yearEstablished: number;
    address: string;
    phone: string;

    // Optional fields
    ownerName?: string;
    category?: BusinessCategory;
    kbli?: string;
    commercialName?: string;
    whatsapp?: string;
    email?: string;
    website?: string;
    products?: string;
    nib?: string;
    status?: BusinessStatus;
}

/**
 * Input untuk update usaha
 */
export interface UpdateBusinessInput {
    name?: string;
    ownerName?: string;
    category?: BusinessCategory;
    kbli?: string;
    address?: string;
    status?: BusinessStatus;
    latitude?: number;
    longitude?: number;
    photo?: string;
}

// ============================================================================
// API RESPONSE TYPES
// ============================================================================

/**
 * Response API standar untuk success
 */
export interface ApiSuccessResponse<T> {
    success: true;
    data: T;
    message?: string;
}

/**
 * Response API standar untuk error
 */
export interface ApiErrorResponse {
    success: false;
    error: string;
    details?: Record<string, string[]>;
}

/**
 * Response API generic
 */
export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

/**
 * Response untuk list dengan pagination
 */
export interface PaginatedResponse<T> {
    data: T[];
    pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
}

// ============================================================================
// MAP TYPES
// ============================================================================

/**
 * Konfigurasi peta
 */
export interface MapConfig {
    center: [number, number];
    zoom: number;
    minZoom?: number;
    maxZoom?: number;
}

/**
 * State peta di store
 */
export interface MapState {
    currentLocation: LatLng | null;
    currentAccuracy: number | null;
    businesses: Business[];
}

// ============================================================================
// FORM TYPES
// ============================================================================

/**
 * Status form
 */
export type FormStatus = "idle" | "loading" | "success" | "error";

/**
 * Props dasar untuk form component
 */
export interface BaseFormProps<T> {
    initialData?: T;
    onSubmit: (data: T) => void | Promise<void>;
    isLoading?: boolean;
    onCancel?: () => void;
}

// ============================================================================
// COMPONENT PROPS TYPES
// ============================================================================

/**
 * Props untuk komponen dengan children
 */
export interface PropsWithChildren {
    children: React.ReactNode;
}

/**
 * Props untuk komponen dengan className
 */
export interface PropsWithClassName {
    className?: string;
}

/**
 * Props gabungan children dan className
 */
export interface PropsWithChildrenAndClassName extends PropsWithChildren, PropsWithClassName {}
