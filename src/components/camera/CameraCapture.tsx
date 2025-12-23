"use client";

/**
 * CameraCapture Component
 *
 * Komponen untuk mengambil foto menggunakan kamera perangkat.
 * Mendukung kompresi otomatis untuk mengoptimalkan ukuran file.
 *
 * Fitur:
 * - Menggunakan kamera belakang (environment) sebagai default
 * - Kompresi foto otomatis (max 800x600px, 60% quality JPEG)
 * - Preview foto sebelum konfirmasi
 * - Opsi untuk mengulang pengambilan foto
 *
 * @component
 * @example
 * <CameraCapture
 *   onCapture={(imageData) => handlePhoto(imageData)}
 *   onCancel={() => setShowCamera(false)}
 * />
 */

import { useRef, useState, useEffect } from "react";
import { Camera, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

/** Konfigurasi kompresi foto */
const PHOTO_CONFIG = {
    /** Lebar maksimum foto terkompresi */
    MAX_WIDTH: 800,
    /** Tinggi maksimum foto terkompresi */
    MAX_HEIGHT: 600,
    /** Kualitas kompresi JPEG (0-1) */
    JPEG_QUALITY: 0.6,
};

/** Props untuk CameraCapture component */
interface CameraCaptureProps {
    /** Callback saat foto berhasil diambil, menerima base64 string */
    onCapture: (imageData: string) => void;
    /** Callback saat user membatalkan pengambilan foto */
    onCancel: () => void;
}

export function CameraCapture({ onCapture, onCancel }: CameraCaptureProps) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [stream, setStream] = useState<MediaStream | null>(null);
    const [capturedImage, setCapturedImage] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    // Setup video element ketika stream tersedia
    useEffect(() => {
        if (stream && videoRef.current) {
            videoRef.current.srcObject = stream;
            console.log("Stream assigned to video element");
        }
    }, [stream]);

    /**
     * Memulai stream kamera
     * Mencoba resolusi tinggi terlebih dahulu, fallback ke basic jika gagal
     */
    const startCamera = async () => {
        setIsLoading(true);
        try {
            console.log("Requesting camera access...");

            let mediaStream: MediaStream;
            try {
                // Coba dengan constraint resolusi tinggi
                mediaStream = await navigator.mediaDevices.getUserMedia({
                    video: {
                        facingMode: "environment",
                        width: { ideal: 1920 },
                        height: { ideal: 1080 },
                    },
                });
                console.log("Camera access granted with ideal resolution");
            } catch (idealError) {
                console.warn("Ideal constraints failed, trying basic constraints:", idealError);
                // Fallback ke constraint basic
                mediaStream = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: "environment" },
                });
                console.log("Camera access granted with basic constraints");
            }

            // Log informasi stream untuk debugging
            const videoTrack = mediaStream.getVideoTracks()[0];
            const settings = videoTrack.getSettings();
            console.log("Camera settings:", {
                width: settings.width,
                height: settings.height,
                facingMode: settings.facingMode,
                deviceId: settings.deviceId,
            });

            setStream(mediaStream);
            setIsLoading(false);
        } catch (error) {
            console.error("Error accessing camera:", error);
            setIsLoading(false);
            const errorMessage = error instanceof Error ? error.message : "Unknown error";
            toast.error("Tidak Dapat Mengakses Kamera", {
                description: `${errorMessage}\n\nPastikan izin kamera telah diberikan, mengakses via HTTPS, dan kamera tidak digunakan aplikasi lain.`
            });
        }
    };

    /**
     * Handler saat video metadata sudah loaded
     */
    const handleVideoLoad = () => {
        console.log("Video metadata loaded, ready to display");
        if (videoRef.current) {
            videoRef.current.play().catch((err) => {
                console.error("Video play failed:", err);
            });
        }
    };

    /**
     * Mengambil foto dari video stream
     * Foto akan dikompresi sesuai konfigurasi PHOTO_CONFIG
     */
    const capturePhoto = () => {
        if (videoRef.current && canvasRef.current) {
            const video = videoRef.current;
            const canvas = canvasRef.current;

            // Pastikan video sudah siap
            if (video.videoWidth === 0 || video.videoHeight === 0) {
                console.error("Video not ready: dimensions are 0");
                toast.warning("Kamera Belum Siap", {
                    description: "Tunggu sebentar dan coba lagi."
                });
                return;
            }

            console.log("Original video dimensions:", {
                width: video.videoWidth,
                height: video.videoHeight,
                readyState: video.readyState,
            });

            // Hitung dimensi baru dengan mempertahankan aspect ratio
            let targetWidth = video.videoWidth;
            let targetHeight = video.videoHeight;

            if (targetWidth > PHOTO_CONFIG.MAX_WIDTH) {
                targetHeight = Math.round(targetHeight * (PHOTO_CONFIG.MAX_WIDTH / targetWidth));
                targetWidth = PHOTO_CONFIG.MAX_WIDTH;
            }
            if (targetHeight > PHOTO_CONFIG.MAX_HEIGHT) {
                targetWidth = Math.round(targetWidth * (PHOTO_CONFIG.MAX_HEIGHT / targetHeight));
                targetHeight = PHOTO_CONFIG.MAX_HEIGHT;
            }

            console.log("Compressed dimensions:", { targetWidth, targetHeight });

            // Set canvas ke dimensi target
            canvas.width = targetWidth;
            canvas.height = targetHeight;

            const ctx = canvas.getContext("2d");
            if (ctx) {
                // Aktifkan image smoothing untuk kualitas lebih baik
                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = "high";

                // Gambar foto yang sudah di-resize
                ctx.drawImage(video, 0, 0, targetWidth, targetHeight);

                // Konversi ke JPEG terkompresi
                const imageData = canvas.toDataURL("image/jpeg", PHOTO_CONFIG.JPEG_QUALITY);

                // Hitung perkiraan ukuran file
                const base64Length = imageData.length - "data:image/jpeg;base64,".length;
                const fileSizeKB = Math.round((base64Length * 0.75) / 1024);
                console.log(`Photo captured - Size: ~${fileSizeKB}KB, Dimensions: ${targetWidth}x${targetHeight}`);

                setCapturedImage(imageData);
                stopCamera();
            }
        }
    };

    /**
     * Menghentikan stream kamera
     */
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

    /**
     * Handler konfirmasi penggunaan foto
     */
    const handleConfirm = () => {
        if (capturedImage) {
            onCapture(capturedImage);
            setCapturedImage(null);
        }
    };

    /**
     * Handler untuk mengulang pengambilan foto
     */
    const handleRetake = () => {
        setCapturedImage(null);
        startCamera();
    };

    /**
     * Handler untuk menutup kamera
     */
    const handleClose = () => {
        stopCamera();
        onCancel();
    };

    return (
        <div className="fixed inset-0 z-50 bg-black">
            <div className="relative h-full w-full">
                {/* Close Button */}
                <Button
                    variant="ghost"
                    size="icon"
                    className="absolute right-4 top-4 z-10 text-white"
                    onClick={handleClose}
                >
                    <X className="h-6 w-6" />
                </Button>

                {/* Initial State - Camera Button */}
                {!stream && !capturedImage && (
                    <div className="flex h-full items-center justify-center">
                        <Button onClick={startCamera} size="lg" disabled={isLoading}>
                            <Camera className="mr-2 h-5 w-5" />
                            {isLoading ? "Membuka Kamera..." : "Buka Kamera"}
                        </Button>
                    </div>
                )}

                {/* Camera Stream */}
                {stream && !capturedImage && (
                    <>
                        <video
                            ref={videoRef}
                            autoPlay
                            playsInline
                            muted
                            onLoadedMetadata={handleVideoLoad}
                            className="h-full w-full object-cover"
                            style={{ backgroundColor: "#000" }}
                        />
                        <div className="absolute bottom-28 left-0 right-0 flex justify-center">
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

                {/* Preview Captured Image */}
                {capturedImage && (
                    <>
                        <img
                            src={capturedImage}
                            alt="Captured"
                            className="h-full w-full object-cover"
                        />
                        <div className="absolute bottom-28 left-0 right-0 flex justify-center gap-4">
                            <Button onClick={handleRetake} variant="outline" size="lg">
                                Ulangi
                            </Button>
                            <Button onClick={handleConfirm} size="lg">
                                Gunakan
                            </Button>
                        </div>
                    </>
                )}

                {/* Hidden Canvas untuk kompresi */}
                <canvas ref={canvasRef} className="hidden" />
            </div>
        </div>
    );
}
