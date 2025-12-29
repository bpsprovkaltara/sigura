"use client";

import { useState } from "react";
import Map from "@/components/map/Map";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { CameraCapture } from "@/components/camera/CameraCapture";
import { CreateBusinessForm } from "@/components/forms/CreateBusinessForm";

export default function MapPage() {
    const [showCamera, setShowCamera] = useState(false);
    const [showForm, setShowForm] = useState(false);
    const [capturedPhoto, setCapturedPhoto] = useState("");

    const handleAddBusiness = () => {
        setShowCamera(true);
    };

    const handlePhotoCapture = (photoData: string) => {
        setCapturedPhoto(photoData);
        setShowCamera(false);
        setShowForm(true);
    };

    const handleCameraCancel = () => {
        setShowCamera(false);
    };

    const handleFormClose = (open: boolean) => {
        setShowForm(open);
        if (!open) {
            setCapturedPhoto("");
        }
    };

    return (
        <>
            <Map />

            {/* FAB Button untuk tambah geotagging */}
            {/* Custom bottom spacing: MobileNav (~64px) + Safe Area + Buffer (~24px) = ~5.5rem + safe-area */}
            {/* Switched to FIXED positioning to ensure it's relative to viewport, not the container which might overflow. */}
            <div className="fixed bottom-[calc(6.5rem_+_env(safe-area-inset-bottom))] right-4 md:bottom-8 md:right-8 z-[60]">
                <Button
                    size="icon"
                    className="h-14 w-14 md:h-16 md:w-16 rounded-full shadow-xl bg-primary hover:bg-accent hover:text-primary-foreground transition-all duration-300 ring-4 ring-white/50"
                    onClick={handleAddBusiness}
                >
                    <Plus className="h-6 w-6 md:h-8 md:w-8" />
                </Button>
            </div>

            {showCamera && (
                <div className="fixed inset-0 z-50 bg-black">
                    <CameraCapture
                        onCapture={handlePhotoCapture}
                        onCancel={handleCameraCancel}
                    />
                </div>
            )}

            {showForm && capturedPhoto && (
                <CreateBusinessForm
                    open={showForm}
                    onOpenChange={handleFormClose}
                    photoData={capturedPhoto}
                />
            )}
        </>
    );
}
