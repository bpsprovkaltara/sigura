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
import { SyncButton } from "@/components/sync/SyncButton";
import { Layers, Plus, Minus, Navigation, Edit, Trash2, Briefcase, Calendar, MapPin, Phone } from "lucide-react";
import { toast } from "sonner"; // If installed, otherwise alert

// Internal Popup Component
const BusinessPopup = ({ business, onEdit, onDelete }: { business: Business; onEdit: () => void; onDelete: () => void }) => {
    // Prioritize photoUrl (server) over photo (local base64)
    const photoSrc = business.photoUrl || business.photo;

    return (
        <div className="p-0 overflow-hidden rounded-2xl shadow-xl font-sans w-[280px] border border-orange-100 bg-white">
            {photoSrc ? (
                <div className="relative h-40 w-full group overflow-hidden">
                    <img
                        src={photoSrc}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                        alt={business.name}
                    />
                    {/* Orange Gradient - Added z-10 to stay on top of scaled image */}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#FE6D00]/90 via-[#FE6D00]/20 to-transparent z-10 pointer-events-none"></div>
                    <div className="absolute bottom-3 left-4 right-4 text-white z-20 pointer-events-none">
                        <h3 className="font-bold text-lg leading-tight tracking-tight drop-shadow-md">{business.name}</h3>
                    </div>
                </div>
            ) : (
                <div className="bg-[#FEBD26] h-24 flex items-end justify-start p-4 relative overflow-hidden">
                    <div className="absolute -top-4 -right-4 w-24 h-24 bg-white/20 rounded-full blur-xl"></div>
                    <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-[#FE6D00]/20 to-transparent"></div>
                    <h3 className="font-bold text-lg text-[#3f2e10] leading-tight z-10 tracking-tight">{business.name}</h3>
                </div>
            )}

            <div className="p-4 space-y-3 bg-white">
                {/* Kegiatan Usaha */}
                <div className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full bg-orange-50 flex items-center justify-center shrink-0 border border-orange-100">
                        <Briefcase className="w-3 h-3 text-primary" />
                    </div>
                    <div>
                        <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider mb-0.5">Kegiatan Usaha</p>
                        <p className="text-xs text-zinc-700 font-medium leading-snug">{business.businessActivity}</p>
                    </div>
                </div>

                {/* Tahun Berdiri */}
                <div className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full bg-orange-50 flex items-center justify-center shrink-0 border border-orange-100">
                        <Calendar className="w-3 h-3 text-primary" />
                    </div>
                    <div>
                        <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider mb-0.5">Tahun Berdiri</p>
                        <p className="text-xs text-zinc-700 font-medium">{business.yearEstablished || '-'}</p>
                    </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-2 mt-4 pt-3 border-t border-slate-100">
                    <Button size="sm" variant="outline" className="flex-1 h-9 text-xs rounded-xl border-orange-200 text-orange-700 hover:bg-orange-50 hover:text-orange-800 transition-colors" onClick={onEdit}>
                        <Edit className="h-3.5 w-3.5 mr-1.5" /> Edit Data
                    </Button>
                    <Button size="sm" variant="ghost" className="h-9 w-9 rounded-xl text-red-500 hover:bg-red-50 hover:text-red-600 transition-colors" onClick={onDelete}>
                        <Trash2 className="h-4 w-4" />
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
                        "fill-color": "#FEBD26",
                        "fill-opacity": 0.1,
                    },
                });

                map.current.addLayer({
                    id: "sls-outline",
                    type: "line",
                    source: "sls-boundaries",
                    paint: {
                        "line-color": "#FE6D00",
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
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${business.status === "ACTIVE" ? "#FE6D00" : "#ef4444"}" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-full h-full drop-shadow-lg filter">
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
            <div ref={mapContainer} className="absolute inset-0 w-full h-full overflow-hidden shadow-inner" />

            {/* Top Left: Layers/Legend */}
            <div className="absolute top-4 left-4 z-10">
                <Button size="sm" variant={showSLSBoundaries ? "default" : "secondary"} onClick={toggleSLSBoundaries} className={`shadow-lg rounded-full transition-all duration-300 ${showSLSBoundaries ? 'bg-primary hover:bg-primary/90 text-white' : 'bg-white text-primary border border-orange-100 hover:bg-orange-50'}`}>
                    <Layers className="h-4 w-4 mr-2" />
                    Batas SLS
                </Button>
            </div>

            {/* Top Right: Sync Button */}
            <div className="absolute top-4 right-4 z-10">
                <SyncButton />
            </div>

            {/* Right Center: Zoom/Locate Controls */}
            <div className="absolute top-1/2 right-4 -translate-y-1/2 flex flex-col gap-2 z-10">
                <Button size="icon" variant="secondary" onClick={handleZoomIn} className="h-12 w-12 md:h-10 md:w-10 rounded-full shadow-md bg-white text-primary hover:bg-orange-50 border border-orange-100">
                    <Plus className="h-6 w-6 md:h-5 md:w-5" />
                </Button>
                <Button size="icon" variant="secondary" onClick={handleZoomOut} className="h-12 w-12 md:h-10 md:w-10 rounded-full shadow-md bg-white text-primary hover:bg-orange-50 border border-orange-100">
                    <Minus className="h-6 w-6 md:h-5 md:w-5" />
                </Button>
                <Button size="icon" variant="secondary" onClick={handleLocate} className="h-12 w-12 md:h-10 md:w-10 rounded-full shadow-md bg-white text-primary hover:bg-orange-50 mt-2 border border-orange-100">
                    <Navigation className="h-6 w-6 md:h-5 md:w-5" />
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
