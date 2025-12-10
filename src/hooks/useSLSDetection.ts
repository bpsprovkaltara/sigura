import { useState, useEffect } from "react";

interface SLSInfo {
  slsCode: string;
  slsName: string;
  desa: string;
  kecamatan: string;
  kabupaten: string;
  provinsi: string;
}

export function useSLSDetection(
  latitude: number | null,
  longitude: number | null
) {
  const [slsInfo, setSlsInfo] = useState<SLSInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (
      latitude === null ||
      latitude === undefined ||
      longitude === null ||
      longitude === undefined
    ) {
      console.log("⏳ SLS Detection: Waiting for coordinates...");
      setSlsInfo(null);
      setError(null);
      return;
    }

    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      console.error("❌ SLS Detection: Invalid coordinates", { latitude, longitude });
      setSlsInfo(null);
      setError("Koordinat tidak valid");
      return;
    }

    console.log(`📍 SLS Detection: Checking (${latitude.toFixed(6)}, ${longitude.toFixed(6)})`);

    const detectSLS = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/detect-sls", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ latitude, longitude }),
        });

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        console.log("🔍 SLS Detection result:", data);

        if (data.found) {
          setSlsInfo(data.sls);
          setError(null);
          console.log("✅ SLS Found:", data.sls.slsCode, "-", data.sls.slsName);
        } else {
          setSlsInfo(null);
          setError(data.message || "Koordinat tidak berada dalam wilayah SLS");
          console.warn("⚠️ SLS Not found:", data.message);
        }
      } catch (err) {
        console.error("❌ SLS Detection error:", err);
        setError("Gagal mendeteksi wilayah SLS");
        setSlsInfo(null);
      } finally {
        setLoading(false);
      }
    };

    // Debounce to avoid too many requests
    const timer = setTimeout(detectSLS, 500);
    return () => clearTimeout(timer);
  }, [latitude, longitude]);

  return { slsInfo, loading, error };
}
