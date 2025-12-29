import { create } from "zustand";
import type { Business } from "@/lib/db";

interface MapStore {
    businesses: Business[];
    selectedBusiness: Business | null;
    isFormOpen: boolean;
    currentLocation: { lat: number; lng: number } | null;
    currentAccuracy: number | null;

    isAddingBusiness: boolean;
    setBusinesses: (businesses: Business[]) => void;
    addBusiness: (business: Business) => void;
    setSelectedBusiness: (business: Business | null) => void;
    setFormOpen: (open: boolean) => void;
    setCurrentLocation: (location: { lat: number; lng: number } | null, accuracy?: number) => void;
    setIsAddingBusiness: (isAdding: boolean) => void;
}

export const useMapStore = create<MapStore>((set) => ({
    businesses: [],
    selectedBusiness: null,
    isFormOpen: false,
    currentLocation: null,
    currentAccuracy: null,
    isAddingBusiness: false,

    setBusinesses: (businesses) => set({ businesses }),
    addBusiness: (business) =>
        set((state) => ({ businesses: [...state.businesses, business] })),
    setSelectedBusiness: (business) => set({ selectedBusiness: business }),
    setFormOpen: (open) => set({ isFormOpen: open }),
    setCurrentLocation: (location, accuracy) =>
        set({ currentLocation: location, currentAccuracy: accuracy ?? null }),
    setIsAddingBusiness: (isAdding) => set({ isAddingBusiness: isAdding }),
}));
