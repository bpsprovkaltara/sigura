"use client";

import { useState, useEffect } from "react";
import Map from "@/components/map/Map";
import { useMapStore } from "@/store/useMapStore";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { CameraCapture } from "@/components/camera/CameraCapture";
import { CreateBusinessForm } from "@/components/forms/CreateBusinessForm";

export default function MapPage() {
    const [showCamera, setShowCamera] = useState(false);
    const [showForm, setShowForm] = useState(false);
    const [capturedPhoto, setCapturedPhoto] = useState("");

    const { isAddingBusiness, setIsAddingBusiness } = useMapStore();

    // Listen to global Add trigger from MobileNav
    useEffect(() => {
        if (isAddingBusiness) {
            setShowCamera(true);
            // Reset trigger instantly so it doesn't re-trigger
            setIsAddingBusiness(false);
        }
    }, [isAddingBusiness, setIsAddingBusiness]);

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

            {/* FAB Removed - Functionality moved to MobileNav central button */}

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
