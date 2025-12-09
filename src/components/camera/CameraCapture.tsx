"use client";

import { useRef, useState, useEffect } from "react";
import { Camera, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface CameraCaptureProps {
    onCapture: (imageData: string) => void;
    onCancel: () => void;
}

export function CameraCapture({ onCapture, onCancel }: CameraCaptureProps) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [stream, setStream] = useState<MediaStream | null>(null);
    const [capturedImage, setCapturedImage] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    // Effect to setup video when stream is available
    useEffect(() => {
        if (stream && videoRef.current) {
            videoRef.current.srcObject = stream;
            console.log("Stream assigned to video element");
        }
    }, [stream]);

    const startCamera = async () => {
        setIsLoading(true);
        try {
            console.log("Requesting camera access...");

            // Try with ideal constraints first
            let mediaStream: MediaStream;
            try {
                mediaStream = await navigator.mediaDevices.getUserMedia({
                    video: {
                        facingMode: "environment",
                        width: { ideal: 1920 },
                        height: { ideal: 1080 }
                    },
                });
                console.log("Camera access granted with ideal resolution");
            } catch (idealError) {
                console.warn("Ideal constraints failed, trying basic constraints:", idealError);
                // Fallback to basic constraints
                mediaStream = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: "environment" }
                });
                console.log("Camera access granted with basic constraints");
            }

            // Log stream info for debugging
            const videoTrack = mediaStream.getVideoTracks()[0];
            const settings = videoTrack.getSettings();
            console.log("Camera settings:", {
                width: settings.width,
                height: settings.height,
                facingMode: settings.facingMode,
                deviceId: settings.deviceId
            });

            setStream(mediaStream);
            setIsLoading(false);
        } catch (error) {
            console.error("Error accessing camera:", error);
            setIsLoading(false);
            const errorMessage = error instanceof Error ? error.message : "Unknown error";
            alert(`Tidak dapat mengakses kamera: ${errorMessage}\n\nPastikan:\n1. Izin kamera telah diberikan\n2. Mengakses via HTTPS\n3. Kamera tidak digunakan aplikasi lain`);
        }
    };

    const handleVideoLoad = () => {
        console.log("Video metadata loaded, ready to display");
        if (videoRef.current) {
            videoRef.current.play().catch(err => {
                console.error("Video play failed:", err);
            });
        }
    };

    const capturePhoto = () => {
        if (videoRef.current && canvasRef.current) {
            const video = videoRef.current;
            const canvas = canvasRef.current;

            // Check if video has valid dimensions
            if (video.videoWidth === 0 || video.videoHeight === 0) {
                console.error("Video not ready: dimensions are 0");
                alert("Kamera belum siap. Tunggu sebentar dan coba lagi.");
                return;
            }

            console.log("Capturing photo:", {
                width: video.videoWidth,
                height: video.videoHeight,
                readyState: video.readyState
            });

            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext("2d");
            if (ctx) {
                ctx.drawImage(video, 0, 0);
                const imageData = canvas.toDataURL("image/jpeg", 0.8);
                console.log("Photo captured, data length:", imageData.length);
                setCapturedImage(imageData);
                stopCamera();
            }
        }
    };

    const stopCamera = () => {
        if (stream) {
            console.log("Stopping camera stream");
            stream.getTracks().forEach((track) => {
                track.stop();
                console.log("Track stopped:", track.kind);
            });
            setStream(null);
        }
    };

    const handleConfirm = () => {
        if (capturedImage) {
            onCapture(capturedImage);
            setCapturedImage(null);
        }
    };

    const handleRetake = () => {
        setCapturedImage(null);
        startCamera();
    };

    const handleClose = () => {
        stopCamera();
        onCancel();
    };

    return (
        <div className="fixed inset-0 z-50 bg-black">
            <div className="relative h-full w-full">
                <Button
                    variant="ghost"
                    size="icon"
                    className="absolute right-4 top-4 z-10 text-white"
                    onClick={handleClose}
                >
                    <X className="h-6 w-6" />
                </Button>

                {!stream && !capturedImage && (
                    <div className="flex h-full items-center justify-center">
                        <Button onClick={startCamera} size="lg" disabled={isLoading}>
                            <Camera className="mr-2 h-5 w-5" />
                            {isLoading ? "Membuka Kamera..." : "Buka Kamera"}
                        </Button>
                    </div>
                )}

                {stream && !capturedImage && (
                    <>
                        <video
                            ref={videoRef}
                            autoPlay
                            playsInline
                            muted
                            onLoadedMetadata={handleVideoLoad}
                            className="h-full w-full object-cover"
                            style={{ backgroundColor: '#000' }}
                        />
                        <div className="absolute bottom-8 left-0 right-0 flex justify-center">
                            <Button
                                onClick={capturePhoto}
                                size="icon"
                                className="h-16 w-16 rounded-full"
                            >
                                <Camera className="h-8 w-8" />
                            </Button>
                        </div>
                    </>
                )}

                {capturedImage && (
                    <>
                        <img
                            src={capturedImage}
                            alt="Captured"
                            className="h-full w-full object-cover"
                        />
                        <div className="absolute bottom-8 left-0 right-0 flex justify-center gap-4">
                            <Button onClick={handleRetake} variant="outline" size="lg">
                                Ulangi
                            </Button>
                            <Button onClick={handleConfirm} size="lg">
                                Gunakan Foto
                            </Button>
                        </div>
                    </>
                )}

                <canvas ref={canvasRef} className="hidden" />
            </div>
        </div>
    );
}
