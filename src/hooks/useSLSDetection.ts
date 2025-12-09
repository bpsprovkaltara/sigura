import { useState, useEffect } from "react";

interface SLSInfo {
  slsCode: string;
  slsName: string;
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
      setSlsInfo(null);
      setError(null);
      return;
    }

    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      setSlsInfo(null);
      setError("Koordinat tidak valid");
      return;
    }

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

        if (data.found) {
          setSlsInfo(data.sls);
          setError(null);
        } else {
          setSlsInfo(null);
          setError(data.message || "Koordinat tidak berada dalam wilayah SLS");
        }
      } catch (err) {
        console.error("Error detecting SLS:", err);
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
