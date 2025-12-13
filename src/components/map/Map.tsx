"use client";

import { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { createRoot } from "react-dom/client";
import { useMapStore } from "@/store/useMapStore";
import { db, Business } from "@/lib/db";
import { useLiveQuery } from "dexie-react-hooks";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { BusinessForm } from "@/components/businesses/BusinessForm";
import { Layers, Plus, Minus, Navigation, Edit, Trash2 } from "lucide-react";
import { toast } from "sonner"; // If installed, otherwise alert

// Internal Popup Component
const BusinessPopup = ({ business, onEdit, onDelete }: { business: Business; onEdit: () => void; onDelete: () => void }) => {
    return (
        <div className="p-0 overflow-hidden rounded-2xl shadow-xl font-sans max-w-[260px] border border-slate-100 bg-white">
            {business.photo ? (
                <div className="relative h-36 w-full group">
                    <img
                        src={business.photo}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        alt={business.name}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent"></div>
                    <div className="absolute bottom-3 left-4 right-4 text-white">
                        <h3 className="font-bold text-base truncate tracking-tight">{business.name}</h3>
                    </div>
                </div>
            ) : (
                <div className="bg-slate-50 h-16 flex items-center justify-center border-b border-slate-100">
                    <h3 className="font-bold text-base text-slate-800 px-4 truncate tracking-tight">{business.name}</h3>
                </div>
            )}
            <div className="p-4 bg-white">
                <p className="text-xs text-slate-500 font-medium mb-1.5 flex items-center gap-1.5 uppercase tracking-wider">
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="text-teal-600"
                    >
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                        <circle cx="12" cy="7" r="4"></circle>
                    </svg>
                    {business.ownerName}
                </p>
                <p className="text-sm text-slate-600 mb-3 line-clamp-2 leading-relaxed">{business.address}</p>
                <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100">
                    <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 tracking-wide border border-slate-200">
                        {business.kbli}
                    </span>
                    <span
                        className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${business.status === "ACTIVE"
                                ? "bg-lime-100 text-teal-800 border border-lime-200"
                                : "bg-red-50 text-red-600 border border-red-100"
                            } tracking-wide flex items-center gap-1`}
                    >
                        <span
                            className={`w-1.5 h-1.5 rounded-full ${business.status === "ACTIVE" ? "bg-teal-600" : "bg-red-500"
                                }`}
                        ></span>
                        {business.status === "ACTIVE" ? "Aktif" : "Tutup"}
                    </span>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-2 mt-4 pt-3 border-t border-slate-100">
                    <Button size="sm" variant="outline" className="flex-1 h-8 text-xs rounded-full" onClick={onEdit}>
                        <Edit className="h-3 w-3 mr-1" /> Edit
                    </Button>
                    <Button size="sm" variant="destructive" className="h-8 w-8 rounded-full p-0" onClick={onDelete}>
                        <Trash2 className="h-3 w-3" />
                    </Button>
                </div>
            </div>
        </div>
    );
};

export default function Map() {
    const mapContainer = useRef<HTMLDivElement>(null);
    const map = useRef<maplibregl.Map | null>(null);
    const markersRef = useRef<maplibregl.Marker[]>([]);
    const geolocateControlRef = useRef<maplibregl.GeolocateControl | null>(null);
    const { setCurrentLocation, setBusinesses } = useMapStore();
    const [showSLSBoundaries, setShowSLSBoundaries] = useState(true);

    // Edit state
    const [editingBusiness, setEditingBusiness] = useState<Business | null>(null);
    const [isEditOpen, setIsEditOpen] = useState(false);

    // Load businesses from IndexedDB
    const businesses = useLiveQuery(() => db.businesses.toArray(), []);

    // ... (map initialization useEffect remains same) ...
    // BUT we need to update the useEffect that creates markers to use React Roots

    useEffect(() => {
        if (map.current) return;
        if (!mapContainer.current) return;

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
                        attribution:
                            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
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
            center: [117.4, 3.6], // Kalimantan Utara
            zoom: 8,
            attributionControl: false,
        });

        // Add Scale Control
        map.current.addControl(new maplibregl.ScaleControl(), "bottom-left");

        // Geolocate logic managed manually via button
        const geolocateControl = new maplibregl.GeolocateControl({
            positionOptions: {
                enableHighAccuracy: true,
            },
            trackUserLocation: true,
        });

        geolocateControlRef.current = geolocateControl;
        map.current.addControl(geolocateControl);

        // Track user location
        geolocateControl.on("geolocate", (e: any) => {
            setCurrentLocation(
                { lat: e.coords.latitude, lng: e.coords.longitude },
                e.coords.accuracy
            );
        });

        // Auto-trigger geolocation
        map.current.on("load", () => {
            // ... SLS logic ...
            geolocateControl.trigger();

            if (map.current) {
                map.current.addSource("sls-boundaries", {
                    type: "geojson",
                    data: {
                        type: "FeatureCollection",
                        features: [],
                    },
                });

                map.current.addLayer({
                    id: "sls-fill",
                    type: "fill",
                    source: "sls-boundaries",
                    paint: {
                        "fill-color": "#088",
                        "fill-opacity": 0.1,
                    },
                });

                map.current.addLayer({
                    id: "sls-outline",
                    type: "line",
                    source: "sls-boundaries",
                    paint: {
                        "line-color": "#088",
                        "line-width": 2,
                    },
                });

                // Load SLS boundaries from API
                loadSLSBoundaries();
            }
        });
    }, [setCurrentLocation]);

    // ... (loadSLSBoundaries and toggleSLSBoundaries remain same) ...
    const loadSLSBoundaries = async () => {
        try {
            const response = await fetch("/api/sls-boundaries");
            if (!response.ok) return;
            const geojsonData = await response.json();
            if (map.current?.getSource("sls-boundaries")) {
                (map.current.getSource("sls-boundaries") as maplibregl.GeoJSONSource).setData(geojsonData);
            }
        } catch (error) {
            console.error("Error loading SLS boundaries:", error);
        }
    };

    const toggleSLSBoundaries = () => {
        if (map.current) {
            const newVisibility = !showSLSBoundaries;
            map.current.setLayoutProperty("sls-fill", "visibility", newVisibility ? "visible" : "none");
            map.current.setLayoutProperty("sls-outline", "visibility", newVisibility ? "visible" : "none");
            setShowSLSBoundaries(newVisibility);
        }
    };

    // Handlers
    const handleEdit = (business: Business) => {
        setEditingBusiness(business);
        setIsEditOpen(true);
    };

    const handleDelete = async (id: number) => {
        if (confirm("Apakah Anda yakin ingin menghapus data ini?")) {
            await db.businesses.delete(id);
        }
    };

    const handleSaveEdit = async (data: any) => {
        if (editingBusiness && editingBusiness.id) {
            await db.businesses.update(editingBusiness.id, data);
            setIsEditOpen(false);
            setEditingBusiness(null);
        }
    };


    // Update markers with React Roots
    useEffect(() => {
        if (!map.current || !businesses) return;

        // Clear existing markers
        markersRef.current.forEach((marker) => marker.remove());
        markersRef.current = [];

        // Add new markers
        businesses.forEach((business: any) => {
            const el = document.createElement("div");
            el.className = "business-marker relative";

            const innerEl = document.createElement("div");
            innerEl.className = "business-marker-inner w-full h-full";
            innerEl.style.width = "48px";
            innerEl.style.height = "48px";
            innerEl.style.cursor = "pointer";
            innerEl.style.transition = "transform 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275)";

            const svg = `
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${business.status === "ACTIVE" ? "#22c55e" : "#ef4444"}" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-full h-full drop-shadow-lg filter">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                    <circle cx="12" cy="10" r="3" fill="white"></circle>
                </svg>
            `;

            innerEl.innerHTML = svg;
            el.appendChild(innerEl);

            el.addEventListener("mouseenter", () => {
                innerEl.style.transform = "scale(1.2) translateY(-8px)";
                el.style.zIndex = "10";
            });

            el.addEventListener("mouseleave", () => {
                innerEl.style.transform = "scale(1) translateY(0)";
                el.style.zIndex = "1";
            });

            // Create Popup Container
            const popupNode = document.createElement("div");
            const popupRoot = createRoot(popupNode);
            popupRoot.render(
                <BusinessPopup
                    business={business}
                    onEdit={() => handleEdit(business)}
                    onDelete={() => handleDelete(business.id)}
                />
            );

            const marker = new maplibregl.Marker({
                element: el,
                anchor: 'bottom',
                offset: [0, 0]
            })
                .setLngLat([business.longitude, business.latitude])
                .setPopup(
                    new maplibregl.Popup({ offset: 0, closeButton: false, className: "custom-popup" })
                        .setDOMContent(popupNode)
                )
                .addTo(map.current!);

            markersRef.current.push(marker);
        });

        setBusinesses(businesses);
    }, [businesses, setBusinesses]); // Add dependencies if needed for handlers, but handlers are stable or use refs? 
    // Actually handleEdit uses state setters which are stable. But if we use closures inside render, it's fine.

    // ... Control handlers ...
    const handleZoomIn = () => map.current?.zoomIn();
    const handleZoomOut = () => map.current?.zoomOut();
    const handleLocate = () => geolocateControlRef.current?.trigger();

    return (
        <div className="relative w-full h-full">
            <div ref={mapContainer} className="absolute inset-0 w-full h-full rounded-3xl overflow-hidden shadow-inner" />

            {/* Custom Controls Group */}
            <div className="absolute top-1/2 right-4 -translate-y-1/2 flex flex-col gap-2 z-10">
                <Button size="icon" variant="secondary" onClick={handleZoomIn} className="h-10 w-10 rounded-full shadow-md bg-white text-teal-900 hover:bg-lime-50 border border-teal-100">
                    <Plus className="h-5 w-5" />
                </Button>
                <Button size="icon" variant="secondary" onClick={handleZoomOut} className="h-10 w-10 rounded-full shadow-md bg-white text-teal-900 hover:bg-lime-50 border border-teal-100">
                    <Minus className="h-5 w-5" />
                </Button>
                <Button size="icon" variant="secondary" onClick={handleLocate} className="h-10 w-10 rounded-full shadow-md bg-white text-teal-900 hover:bg-lime-50 mt-2 border border-teal-100">
                    <Navigation className="h-5 w-5" />
                </Button>
            </div>

            <div className="absolute top-4 left-4 z-10">
                <Button size="sm" variant={showSLSBoundaries ? "default" : "secondary"} onClick={toggleSLSBoundaries} className={`shadow-lg rounded-full transition-all duration-300 ${showSLSBoundaries ? 'bg-teal-900 hover:bg-teal-800 text-white' : 'bg-white text-teal-900 border border-teal-100 hover:bg-lime-50'}`}>
                    <Layers className="h-4 w-4 mr-2" />
                    Batas SLS
                </Button>
            </div>

            <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl">
                    <DialogHeader>
                        <DialogTitle>Edit Data Usaha</DialogTitle>
                    </DialogHeader>
                    {editingBusiness && (
                        <BusinessForm
                            initialData={editingBusiness}
                            onSubmit={handleSaveEdit}
                            onCancel={() => setIsEditOpen(false)}
                        />
                    )}
                </DialogContent>
            </Dialog>

            <style jsx global>{`
                .maplibregl-ctrl-geolocate { display: none !important; }
                
                /* Custom Popup overrides */
                .custom-popup .maplibregl-popup-content {
                    background: transparent !important;
                    box-shadow: none !important;
                    padding: 0 !important;
                    border-radius: 0 !important;
                    pointer-events: auto; /* Ensure buttons clickable */
                }
                
                .custom-popup {
                    z-index: 50 !important;
                }
                
                /* Styled Tip (Callout) - White to match card background */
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
