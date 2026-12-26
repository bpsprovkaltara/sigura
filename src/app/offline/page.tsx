"use client";

/**
 * Halaman Offline Fallback
 * 
 * Ditampilkan ketika Service Worker tidak bisa fetch halaman dari network
 * dan tidak ada cache yang tersedia.
 */

export default function OfflinePage() {
    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-background p-6">
            <div className="text-center max-w-md">
                <div className="mb-6">
                    <div className="w-24 h-24 mx-auto bg-orange-100 rounded-full flex items-center justify-center">
                        <svg
                            className="w-12 h-12 text-primary"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M18.364 5.636a9 9 0 010 12.728m-3.536-3.536a4 4 0 010-5.656M12 12h.01M8.464 15.536a4 4 0 010-5.656m-3.536 8.485a9 9 0 010-12.728"
                            />
                        </svg>
                    </div>
                </div>

                <h1 className="text-2xl font-bold text-foreground mb-2">
                    Tidak Ada Koneksi
                </h1>

                <p className="text-muted-foreground mb-6">
                    Anda sedang offline. Periksa koneksi internet Anda dan coba lagi.
                </p>

                <button
                    onClick={() => window.location.reload()}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-primary text-white font-semibold rounded-full hover:bg-primary/90 transition-[background-color,transform,scale] duration-fast ease-out active:scale-[0.98]"
                >
                    <svg
                        className="w-5 h-5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                        />
                    </svg>
                    Coba Lagi
                </button>
            </div>
        </div>
    );
}
