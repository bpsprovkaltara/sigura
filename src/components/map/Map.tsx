"use client";

/**
 * Map Component
 *
 * Komponen peta utama aplikasi SIGURA menggunakan MapLibre GL.
 * Menampilkan peta dengan marker usaha, SLS boundaries, dan kontrol navigasi.
 *
 * Fitur:
 * - Peta interaktif dengan OpenStreetMap tiles
 * - Marker usaha dengan popup detail
 * - SLS boundaries overlay
 * - GPS tracking untuk lokasi pengguna
 * - Edit dan hapus data usaha
 *
 * @component
 */

import { useEffect, useRef, useState, useCallback } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { createRoot } from "react-dom/client";
import { useMapStore } from "@/store/useMapStore";
import { db, Business } from "@/lib/db";
import { useLiveQuery } from "dexie-react-hooks";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EditBusinessForm } from "@/components/businesses/EditBusinessForm";
import { SyncButton } from "@/components/sync/SyncButton";
import { BusinessPopup } from "./BusinessPopup";
import { MapControls } from "./MapControls";
import { DeleteConfirmDialog } from "@/components/ui/DeleteConfirmDialog";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";

/** Konfigurasi default peta */
const MAP_CONFIG = {
    /** Koordinat default (Kalimantan Utara) */
    center: [117.4, 3.6] as [number, number],
    /** Zoom level default */
    defaultZoom: 8,
    /** Warna fill SLS boundaries */
    slsFillColor: "#FEBD26",
    /** Warna outline SLS boundaries */
    slsOutlineColor: "#FE6D00",
    /** Warna marker aktif */
    activeMarkerColor: "#FE6D00",
    /** Warna marker tidak aktif */
    inactiveMarkerColor: "#ef4444",
};

/**
 * Membuat elemen marker SVG untuk usaha
 *
 * @param status - Status usaha (ACTIVE/INACTIVE/CLOSED)
 * @returns HTMLDivElement dengan marker SVG
 */
function createMarkerElement(status: string | undefined): HTMLDivElement {
    const el = document.createElement("div");
    el.className = "business-marker relative";

    const innerEl = document.createElement("div");
    innerEl.className = "business-marker-inner w-full h-full";
    innerEl.style.width = "48px";
    innerEl.style.height = "48px";
    innerEl.style.cursor = "pointer";
    innerEl.style.transition = "transform 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275)";

    const color = status === "ACTIVE" ? MAP_CONFIG.activeMarkerColor : MAP_CONFIG.inactiveMarkerColor;
    const svg = `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${color}" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-full h-full drop-shadow-lg filter">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
            <circle cx="12" cy="10" r="3" fill="white"></circle>
        </svg>
    `;

    innerEl.innerHTML = svg;
    el.appendChild(innerEl);

    // Hover effect
    el.addEventListener("mouseenter", () => {
        innerEl.style.transform = "scale(1.2) translateY(-8px)";
        el.style.zIndex = "10";
    });
    el.addEventListener("mouseleave", () => {
        innerEl.style.transform = "scale(1) translateY(0)";
        el.style.zIndex = "1";
    });

    return el;
}

export default function Map() {
    // Refs untuk MapLibre instance
    const mapContainer = useRef<HTMLDivElement>(null);
    const map = useRef<maplibregl.Map | null>(null);
    const markersRef = useRef<maplibregl.Marker[]>([]);
    const geolocateControlRef = useRef<maplibregl.GeolocateControl | null>(null);

    // Global state
    const { setCurrentLocation, setBusinesses } = useMapStore();

    // Local state
    const [showSLSBoundaries, setShowSLSBoundaries] = useState(true);
    const [isLoadingSLS, setIsLoadingSLS] = useState(true); // Start loading from component mount
    const [editingBusiness, setEditingBusiness] = useState<Business | null>(null);
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [businessToDelete, setBusinessToDelete] = useState<Business | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Load data usaha dari IndexedDB (reactive)
    const businesses = useLiveQuery(() => db.businesses.toArray(), []);

    /**
     * Load SLS boundaries dari API
     */
    const loadSLSBoundaries = useCallback(async () => {
        try {
            // Loading already started on mount, just fetch data
            const response = await fetch("/api/sls-boundaries");
            if (!response.ok) return;

            const geojsonData = await response.json();
            const source = map.current?.getSource("sls-boundaries") as maplibregl.GeoJSONSource | undefined;
            source?.setData(geojsonData);
        } catch (error) {
            console.error("Error loading SLS boundaries:", error);
        } finally {
            // Stop loading after SLS boundaries are loaded
            setIsLoadingSLS(false);
        }
    }, []);

    /**
     * Toggle visibility SLS boundaries
     */
    const toggleSLSBoundaries = useCallback(() => {
        if (!map.current) return;

        const newVisibility = !showSLSBoundaries;
        const visibility = newVisibility ? "visible" : "none";

        map.current.setLayoutProperty("sls-fill", "visibility", visibility);
        map.current.setLayoutProperty("sls-outline", "visibility", visibility);
        setShowSLSBoundaries(newVisibility);
    }, [showSLSBoundaries]);

    /**
     * Handler untuk edit usaha
     */
    const handleEdit = useCallback((business: Business) => {
        setEditingBusiness(business);
        setIsEditOpen(true);
    }, []);

    /**
     * Handler untuk hapus usaha - membuka dialog konfirmasi
     */
    const handleDelete = useCallback((business: Business) => {
        setBusinessToDelete(business);
        setDeleteDialogOpen(true);
    }, []);

    /**
     * Handler untuk konfirmasi penghapusan usaha
     */
    const handleConfirmDelete = useCallback(async () => {
        if (!businessToDelete?.id) return;

        setIsDeleting(true);
        try {
            // If synced and has serverId, delete from server first
            if (businessToDelete.isSynced && businessToDelete.serverId) {
                const response = await fetch(`/api/businesses/${businessToDelete.serverId}`, {
                    method: "DELETE",
                });

                if (!response.ok) {
                    const error = await response.json();
                    throw new Error(error.error || "Gagal menghapus dari server");
                }
            } else if (businessToDelete.isSynced && !businessToDelete.serverId) {
                // Warn about old synced data without serverId
                console.warn(
                    "⚠️ Business is synced but has no serverId. " +
                    "Run 'npm run fix:serverids' to populate server IDs for old synced data. " +
                    "Deleting from local storage only."
                );
            }

            // Delete from local IndexedDB
            await db.businesses.delete(businessToDelete.id);
            toast.success("Data Berhasil Dihapus", {
                description: "Data usaha telah dihapus dari penyimpanan.",
                icon: <Trash2 className="w-5 h-5 text-red-500" />,
            });
            setDeleteDialogOpen(false);
            setBusinessToDelete(null);
        } catch (error) {
            console.error("Delete failed:", error);
            toast.error("Gagal Menghapus", {
                description: error instanceof Error ? error.message : "Terjadi kesalahan saat menghapus data."
            });
        } finally {
            setIsDeleting(false);
        }
    }, [businessToDelete]);

    /**
     * Handler untuk save edit usaha
     */
    const handleSaveEdit = useCallback(async (data: Record<string, unknown>) => {
        if (editingBusiness?.id) {
            try {
                // If synced and has serverId, update on server first
                if (editingBusiness.isSynced && editingBusiness.serverId) {
                    const response = await fetch(`/api/businesses/${editingBusiness.serverId}`, {
                        method: "PATCH",
                        headers: {
                            "Content-Type": "application/json",
                        },
                        body: JSON.stringify(data),
                    });

                    if (!response.ok) {
                        const error = await response.json();
                        throw new Error(error.error || "Gagal memperbarui di server");
                    }
                } else if (editingBusiness.isSynced && !editingBusiness.serverId) {
                    // Warn about old synced data without serverId
                    console.warn(
                        "⚠️ Business is synced but has no serverId. " +
                        "Run 'npm run fix:serverids' to populate server IDs for old synced data. " +
                        "Updating local storage only."
                    );
                }

                // Update in local IndexedDB
                await db.businesses.update(editingBusiness.id, data);
                toast.success("Perubahan Disimpan", {
                    description: "Data usaha berhasil diperbarui.",
                });
                setIsEditOpen(false);
                setEditingBusiness(null);
            } catch (error) {
                console.error("Update failed:", error);
                toast.error("Gagal Menyimpan", {
                    description: error instanceof Error ? error.message : "Terjadi kesalahan saat menyimpan perubahan."
                });
            }
        }
    }, [editingBusiness]);

    // Map control handlers
    const handleZoomIn = useCallback(() => map.current?.zoomIn(), []);
    const handleZoomOut = useCallback(() => map.current?.zoomOut(), []);
    const handleLocate = useCallback(() => geolocateControlRef.current?.trigger(), []);
    /**
     * Initialize MapLibre map
     */
    useEffect(() => {
        if (map.current || !mapContainer.current) return;

        // Create map instance
        map.current = new maplibregl.Map({
            container: mapContainer.current,
            style: {
                version: 8,
                sources: {
                    osm: {
                        type: "raster",
                        tiles: [
                            "https://a.tile.openstreetmap.org/{z}/{x}/{y}.png",
                            "https://b.tile.openstreetmap.org/{z}/{x}/{y}.png",
                            "https://c.tile.openstreetmap.org/{z}/{x}/{y}.png",
                        ],
                        tileSize: 256,
                        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
                    },
                },
                layers: [
                    {
                        id: "osm",
                        type: "raster",
                        source: "osm",
                        minzoom: 0,
                        maxzoom: 19,
                    },
                ],
            },
            center: MAP_CONFIG.center,
            zoom: MAP_CONFIG.defaultZoom,
            attributionControl: false,
        });

        // Add scale control
        map.current.addControl(new maplibregl.ScaleControl(), "bottom-left");

        // Setup geolocation control
        const geolocateControl = new maplibregl.GeolocateControl({
            positionOptions: { enableHighAccuracy: true },
            trackUserLocation: true,
        });

        geolocateControlRef.current = geolocateControl;
        map.current.addControl(geolocateControl);

        // Track user location
        geolocateControl.on("geolocate", (e: GeolocationPosition) => {
            setCurrentLocation(
                { lat: e.coords.latitude, lng: e.coords.longitude },
                e.coords.accuracy
            );
        });

        // Setup map layers on load
        map.current.on("load", () => {
            if (!map.current) return;

            // Add SLS boundaries source
            map.current.addSource("sls-boundaries", {
                type: "geojson",
                data: { type: "FeatureCollection", features: [] },
            });

            // Add SLS fill layer
            map.current.addLayer({
                id: "sls-fill",
                type: "fill",
                source: "sls-boundaries",
                paint: {
                    "fill-color": MAP_CONFIG.slsFillColor,
                    "fill-opacity": 0.1,
                },
            });

            // Add SLS outline layer
            map.current.addLayer({
                id: "sls-outline",
                type: "line",
                source: "sls-boundaries",
                paint: {
                    "line-color": MAP_CONFIG.slsOutlineColor,
                    "line-width": 2,
                },
            });

            // Load SLS data and trigger geolocation
            loadSLSBoundaries();
            geolocateControl.trigger();
        });
    }, [setCurrentLocation, loadSLSBoundaries]);

    /**
     * Update markers when businesses data changes
     */
    useEffect(() => {
        if (!map.current || !businesses) return;

        // Clear existing markers
        markersRef.current.forEach((marker) => marker.remove());
        markersRef.current = [];

        // Add new markers for each business
        businesses.forEach((business) => {
            const el = createMarkerElement(business.status);

            // Create popup dengan React
            const popupNode = document.createElement("div");
            const popupRoot = createRoot(popupNode);
            popupRoot.render(
                <BusinessPopup
                    business={business}
                    onEdit={() => handleEdit(business)}
                    onDelete={() => handleDelete(business)}
                />
            );

            // Create dan add marker
            const marker = new maplibregl.Marker({
                element: el,
                anchor: "bottom",
                offset: [0, 0],
            })
                .setLngLat([business.longitude, business.latitude])
                .setPopup(
                    new maplibregl.Popup({
                        offset: 0,
                        closeButton: false,
                        className: "custom-popup",
                    }).setDOMContent(popupNode)
                )
                .addTo(map.current!);

            markersRef.current.push(marker);
        });

        // Update global state
        setBusinesses(businesses);
    }, [businesses, setBusinesses, handleEdit, handleDelete]);
    return (
        <div className="relative w-full h-full">
            {/* Map Container */}
            <div
                ref={mapContainer}
                className="absolute inset-0 w-full h-full overflow-hidden shadow-inner"
            />

            {/* Loading SLS Overlay */}
            {isLoadingSLS && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-white/50 backdrop-blur-sm">
                    <div className="flex flex-col items-center gap-3 bg-white p-6 rounded-3xl shadow-xl border border-orange-100">
                        <div className="relative">
                            <div className="w-12 h-12 rounded-full border-4 border-orange-100 border-t-primary animate-spin" />
                            <div className="absolute inset-0 flex items-center justify-center">
                                <div className="w-2 h-2 rounded-full bg-primary" />
                            </div>
                        </div>
                        <div className="flex flex-col items-center">
                            <span className="font-bold text-gray-800">Memuat Peta</span>
                            <span className="text-xs text-gray-500">Mengunduh batas wilayah SLS...</span>
                        </div>
                    </div>
                </div>
            )}

            {/* Map Controls */}
            <MapControls
                showSLSBoundaries={showSLSBoundaries}
                onToggleSLS={toggleSLSBoundaries}
                onZoomIn={handleZoomIn}
                onZoomOut={handleZoomOut}
                onLocate={handleLocate}
            />

            {/* Sync Button */}
            <div className="absolute top-4 right-4 z-10">
                <SyncButton />
            </div>

            {/* Edit Sheet (No Dialog Wrapper needed anymore) */}
            {editingBusiness && (
                <EditBusinessForm
                    open={isEditOpen}
                    onOpenChange={setIsEditOpen}
                    initialData={editingBusiness}
                    onSubmit={handleSaveEdit}
                />
            )}

            {/* Delete Confirmation Dialog */}
            {businessToDelete && (
                <DeleteConfirmDialog
                    open={deleteDialogOpen}
                    onOpenChange={setDeleteDialogOpen}
                    businessName={businessToDelete.name}
                    businessActivity={businessToDelete.businessActivity}
                    onConfirm={handleConfirmDelete}
                    isLoading={isDeleting}
                />
            )}

            {/* Custom Styles */}
            <style jsx global>{`
                /* Hide default geolocate button */
                .maplibregl-ctrl-geolocate {
                    display: none !important;
                }

                /* Custom popup styling */
                .custom-popup .maplibregl-popup-content {
                    background: transparent !important;
                    box-shadow: none !important;
                    padding: 0 !important;
                    border-radius: 0 !important;
                    pointer-events: auto;
                }

                .custom-popup {
                    z-index: 50 !important;
                }

                /* Popup tip styling */
                .custom-popup .maplibregl-popup-tip {
                    border-top-color: #ffffff !important;
                    border-bottom-color: transparent !important;
                    border-left-color: transparent !important;
                    border-right-color: transparent !important;
                }

                .maplibregl-popup-anchor-bottom .maplibregl-popup-tip {
                    align-self: center;
                    margin-top: -1px;
                    border-width: 12px;
                }
            `}</style>
        </div>
    );
}
