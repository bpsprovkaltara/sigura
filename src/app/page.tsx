"use client";

import { useState } from "react";
import Map from "@/components/map/Map";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { CameraCapture } from "@/components/camera/CameraCapture";
import { BusinessForm } from "@/components/forms/BusinessForm";
import { SyncButton } from "@/components/sync/SyncButton";

export default function Home() {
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
        <div className="relative w-full h-[calc(100vh-4rem)]">
            <Map />

            <div className="absolute top-4 right-4 z-10">
                <SyncButton />
            </div>

            <div className="absolute bottom-8 right-8 z-10">
                <Button
                    size="icon"
                    className="h-16 w-16 rounded-full shadow-2xl bg-teal-900 hover:bg-lime-500 hover:text-teal-900 transition-all duration-300 ring-4 ring-white/50"
                    onClick={handleAddBusiness}
                >
                    <Plus className="h-8 w-8" />
                </Button>
            </div>

            {showCamera && (
                <CameraCapture
                    onCapture={handlePhotoCapture}
                    onCancel={handleCameraCancel}
                />
            )}

            {showForm && capturedPhoto && (
                <BusinessForm
                    open={showForm}
                    onOpenChange={handleFormClose}
                    photoData={capturedPhoto}
                />
            )}
        </div>
    );
}
