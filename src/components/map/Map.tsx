"use client";

import { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useMapStore } from "@/store/useMapStore";
import { db } from "@/lib/db";
import { useLiveQuery } from "dexie-react-hooks";
import { Button } from "@/components/ui/button";
import { Layers } from "lucide-react";

export default function Map() {
    const mapContainer = useRef<HTMLDivElement>(null);
    const map = useRef<maplibregl.Map | null>(null);
    const markersRef = useRef<maplibregl.Marker[]>([]);
    const { setCurrentLocation, setBusinesses } = useMapStore();
    const [showSLSBoundaries, setShowSLSBoundaries] = useState(true);

    // Load businesses from IndexedDB
    const businesses = useLiveQuery(() => db.businesses.toArray(), []);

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
        });

        map.current.addControl(new maplibregl.NavigationControl(), "top-right");
        map.current.addControl(new maplibregl.ScaleControl(), "bottom-left");

        const geolocateControl = new maplibregl.GeolocateControl({
            positionOptions: {
                enableHighAccuracy: true,
            },
            trackUserLocation: true,
        });

        map.current.addControl(geolocateControl, "top-right");

        // Track user location
        geolocateControl.on("geolocate", (e: any) => {
            setCurrentLocation(
                { lat: e.coords.latitude, lng: e.coords.longitude },
                e.coords.accuracy
            );
        });

        // Auto-trigger geolocation
        map.current.on("load", () => {
            geolocateControl.trigger();

            // Add SLS boundaries layer (placeholder - will be loaded from API)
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

                // Load SLS boundaries from API (if available)
                loadSLSBoundaries();
            }
        });
    }, [setCurrentLocation]);

    const loadSLSBoundaries = async () => {
        try {
            console.log("📍 Loading SLS boundaries...");
            const response = await fetch("/api/sls-boundaries");

            if (!response.ok) {
                const error = await response.json();
                console.error("❌ Failed to load SLS boundaries:", response.status, error);
                if (response.status === 401) {
                    console.warn("⚠️ Not logged in. SLS boundaries require authentication.");
                }
                return;
            }

            const geojsonData = await response.json();
            const featureCount = geojsonData.features?.length || 0;
            console.log(`✅ Loaded ${featureCount} SLS boundaries`);

            if (map.current?.getSource("sls-boundaries")) {
                (map.current.getSource("sls-boundaries") as maplibregl.GeoJSONSource).setData(
                    geojsonData
                );
                console.log("✅ SLS boundaries added to map");
            }
        } catch (error) {
            console.error("❌ Error loading SLS boundaries:", error);
        }
    };

    const toggleSLSBoundaries = () => {
        if (map.current) {
            const newVisibility = !showSLSBoundaries;
            map.current.setLayoutProperty(
                "sls-fill",
                "visibility",
                newVisibility ? "visible" : "none"
            );
            map.current.setLayoutProperty(
                "sls-outline",
                "visibility",
                newVisibility ? "visible" : "none"
            );
            setShowSLSBoundaries(newVisibility);
        }
    };

    // Update markers when businesses change
    useEffect(() => {
        if (!map.current || !businesses) return;

        // Clear existing markers
        markersRef.current.forEach((marker) => marker.remove());
        markersRef.current = [];

        // Add new markers
        businesses.forEach((business: any) => {
            const el = document.createElement("div");
            el.className = "business-marker";

            // Create SVG Pin
            const svg = `
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${business.status === "ACTIVE" ? "#22c55e" : "#ef4444"}" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-full h-full drop-shadow-md">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                    <circle cx="12" cy="10" r="3" fill="white"></circle>
                </svg>
            `;

            el.innerHTML = svg;
            el.style.width = "40px";
            el.style.height = "40px";
            el.style.cursor = "pointer";
            el.style.transition = "transform 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275)";

            // Lift effect on hover
            el.addEventListener("mouseenter", () => {
                el.style.transform = "scale(1.2) translateY(-5px)";
                el.style.zIndex = "10";
            });

            el.addEventListener("mouseleave", () => {
                el.style.transform = "scale(1) translateY(0)";
                el.style.zIndex = "1";
            });

            const marker = new maplibregl.Marker({
                element: el,
                anchor: 'bottom', // Critical for fixing drift
                offset: [0, 0]
            })
                .setLngLat([business.longitude, business.latitude])
                .setPopup(
                    new maplibregl.Popup({ offset: 45, closeButton: false, className: "custom-popup" }).setHTML(`
            <div class="p-0 overflow-hidden rounded-xl shadow-xl font-sans max-w-[240px]">
              ${business.photo ? `
              <div class="relative h-32 w-full">
                <img src="${business.photo}" class="w-full h-full object-cover" />
                <div class="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
                <div class="absolute bottom-2 left-3 right-3 text-white">
                    <h3 class="font-bold text-sm truncate">${business.name}</h3>
                </div>
              </div>
              ` : `
              <div class="bg-slate-100 h-12 flex items-center justify-center border-b">
                 <h3 class="font-bold text-sm text-slate-800 px-3 truncate">${business.name}</h3>
              </div>
              `}
              <div class="p-3 bg-white">
                <p class="text-xs text-slate-600 font-medium mb-1 flex items-center gap-1">
                    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
                    ${business.ownerName}
                </p>
                <p class="text-xs text-slate-500 mb-2 line-clamp-2 leading-relaxed">
                    ${business.address}
                </p>
                <div class="flex items-center justify-between mt-2 pt-2 border-t border-slate-100">
                    <span class="text-[10px] font-bold px-2 py-1 rounded-full bg-slate-100 text-slate-600">
                        ${business.kbli}
                    </span>
                    <span class="text-[10px] font-bold px-2 py-1 rounded-full ${business.status === 'ACTIVE' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}">
                        ${business.status === 'ACTIVE' ? 'Aktif' : 'Tutup'}
                    </span>
                </div>
              </div>
            </div>
          `)
                )
                .addTo(map.current!);

            markersRef.current.push(marker);
        });

        setBusinesses(businesses);
    }, [businesses, setBusinesses]);

    return (
        <div className="relative w-full h-full">
            <div ref={mapContainer} className="absolute inset-0 w-full h-full" />

            <div className="absolute top-4 left-4 z-10">
                <Button
                    size="sm"
                    variant={showSLSBoundaries ? "default" : "outline"}
                    onClick={toggleSLSBoundaries}
                    className="shadow-lg"
                >
                    <Layers className="h-4 w-4 mr-2" />
                    Batas SLS
                </Button>
            </div>
        </div>
    );
}
