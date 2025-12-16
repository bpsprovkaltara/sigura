"use client";

/**
 * MapControls Component
 *
 * Komponen kontrol peta yang terdiri dari:
 * - Toggle SLS Boundaries
 * - Zoom In/Out
 * - Locate (GPS)
 *
 * @component
 * @example
 * <MapControls
 *   showSLSBoundaries={true}
 *   onToggleSLS={() => toggleBoundaries()}
 *   onZoomIn={() => map.zoomIn()}
 *   onZoomOut={() => map.zoomOut()}
 *   onLocate={() => geolocate.trigger()}
 * />
 */

import { Button } from "@/components/ui/button";
import { Layers, Plus, Minus, Navigation } from "lucide-react";

/** Props untuk MapControls component */
interface MapControlsProps {
    /** Status visibility SLS boundaries */
    showSLSBoundaries: boolean;
    /** Callback toggle SLS boundaries */
    onToggleSLS: () => void;
    /** Callback zoom in */
    onZoomIn: () => void;
    /** Callback zoom out */
    onZoomOut: () => void;
    /** Callback locate user */
    onLocate: () => void;
}

export function MapControls({
    showSLSBoundaries,
    onToggleSLS,
    onZoomIn,
    onZoomOut,
    onLocate,
}: MapControlsProps) {
    return (
        <>
            {/* Top Left: Toggle SLS Boundaries */}
            <div className="absolute top-4 left-4 z-10">
                <Button
                    size="sm"
                    variant={showSLSBoundaries ? "default" : "secondary"}
                    onClick={onToggleSLS}
                    className={`shadow-lg rounded-full transition-all duration-300 ${
                        showSLSBoundaries
                            ? "bg-primary hover:bg-primary/90 text-white"
                            : "bg-white text-primary border border-orange-100 hover:bg-orange-50"
                    }`}
                >
                    <Layers className="h-4 w-4 mr-2" />
                    Batas SLS
                </Button>
            </div>

            {/* Right Center: Zoom & Locate Controls */}
            <div className="absolute top-1/2 right-4 -translate-y-1/2 flex flex-col gap-2 z-10">
                <Button
                    size="icon"
                    variant="secondary"
                    onClick={onZoomIn}
                    className="h-12 w-12 md:h-10 md:w-10 rounded-full shadow-md bg-white text-primary hover:bg-orange-50 border border-orange-100"
                    aria-label="Zoom in"
                >
                    <Plus className="h-6 w-6 md:h-5 md:w-5" />
                </Button>
                <Button
                    size="icon"
                    variant="secondary"
                    onClick={onZoomOut}
                    className="h-12 w-12 md:h-10 md:w-10 rounded-full shadow-md bg-white text-primary hover:bg-orange-50 border border-orange-100"
                    aria-label="Zoom out"
                >
                    <Minus className="h-6 w-6 md:h-5 md:w-5" />
                </Button>
                <Button
                    size="icon"
                    variant="secondary"
                    onClick={onLocate}
                    className="h-12 w-12 md:h-10 md:w-10 rounded-full shadow-md bg-white text-primary hover:bg-orange-50 mt-2 border border-orange-100"
                    aria-label="Find my location"
                >
                    <Navigation className="h-6 w-6 md:h-5 md:w-5" />
                </Button>
            </div>
        </>
    );
}
