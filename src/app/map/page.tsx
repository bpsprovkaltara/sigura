"use client";

import { useState } from "react";
import Map from "@/components/map/Map";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { CameraCapture } from "@/components/camera/CameraCapture";
import { BusinessForm } from "@/components/forms/BusinessForm";
import { SyncButton } from "@/components/sync/SyncButton";
import { Sidebar } from "@/components/layout/Sidebar";
import { Header } from "@/components/layout/Header";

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
        <div className="flex h-screen w-full bg-slate-50 overflow-hidden">
            <div className="flex flex-col flex-1 h-full w-full relative">
                <Header />

                <main className="flex-1 relative w-full h-full overflow-hidden">
                    <Map />

                    <div className="absolute top-4 right-4 z-10 hidden md:block">
                        <SyncButton />
                    </div>
                    {/* Mobile Sync Button position via CSS or logic, avoiding conflicts with sidebar trigger if needed */}
                    <div className="absolute top-20 right-4 z-10 md:hidden">
                        <SyncButton />
                    </div>

                    <div className="absolute bottom-8 right-8 z-20">
                        <Button
                            size="icon"
                            className="h-16 w-16 rounded-full shadow-2xl bg-primary hover:bg-accent hover:text-primary-foreground transition-all duration-300 ring-4 ring-white/50"
                            onClick={handleAddBusiness}
                        >
                            <Plus className="h-8 w-8" />
                        </Button>
                    </div>

                    {showCamera && (
                        <div className="absolute inset-0 z-50 bg-black">
                            <CameraCapture
                                onCapture={handlePhotoCapture}
                                onCancel={handleCameraCancel}
                            />
                        </div>
                    )}

                    {showForm && capturedPhoto && (
                        <BusinessForm
                            open={showForm}
                            onOpenChange={handleFormClose}
                            photoData={capturedPhoto}
                        />
                    )}
                </main>
            </div>

            <Sidebar />
        </div>
    );
}
