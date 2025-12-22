/**
 * Sync Service for Hybrid Photo Storage
 * 
 * This service handles:
 * 1. Uploading photos from unsynced businesses
 * 2. Syncing business data to the server
 * 3. Cleaning up local photo blobs after successful sync
 */

import { db, Business } from "./db";

interface SyncResult {
    success: boolean;
    synced: number;
    failed: number;
    errors: string[];
}

/**
 * Upload a photo to the server
 */
async function uploadPhoto(imageData: string): Promise<string | undefined> {
    try {
        const response = await fetch("/api/upload", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ imageData }),
        });

        if (response.ok) {
            const result = await response.json();
            return result.photoUrl;
        }
        return undefined;
    } catch (error) {
        console.error("Photo upload failed:", error);
        return undefined;
    }
}

/**
 * Sync a single business to the server
 */
async function syncBusiness(business: Business): Promise<boolean> {
    try {
        // First upload photo if needed
        let photoUrl = business.photoUrl;

        if (!photoUrl && business.photo) {
            console.log(`📤 Uploading photo for business: ${business.name}`);
            photoUrl = await uploadPhoto(business.photo);

            if (!photoUrl) {
                console.error(`❌ Failed to upload photo for: ${business.name}`);
                return false;
            }
        }

        // Prepare business data for API
        const businessData = {
            name: business.name,
            commercialName: business.commercialName || "-",
            ownerName: business.ownerName || "-",
            address: business.address,
            phone: business.phone,
            whatsapp: business.whatsapp,
            email: business.email,
            website: business.website,
            businessActivity: business.businessActivity,
            yearEstablished: business.yearEstablished,
            products: business.products || "-",
            nib: business.nib,
            category: business.category,
            kbli: business.kbli,
            status: business.status || "ACTIVE",
            latitude: business.latitude,
            longitude: business.longitude,
            accuracy: business.accuracy,
            photoUrl: photoUrl,
            slsCode: business.slsCode,
        };

        // Send to server
        const response = await fetch("/api/businesses", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(businessData),
        });

        if (!response.ok) {
            const errorData = await response.json();
            console.error(`❌ Failed to sync business: ${business.name}`, errorData);
            return false;
        }

        // Get the created business from response (contains server ID)
        const createdBusiness = await response.json();

        // Update local record with server ID
        if (business.id) {
            await db.businesses.update(business.id, {
                serverId: createdBusiness.id, // Store server ID for future updates/deletes
                photoUrl: photoUrl,
                photo: "", // Clear the blob to save space
                isSynced: true,
                syncedAt: new Date(),
            });
        }

        console.log(`✅ Synced business: ${business.name} (serverId: ${createdBusiness.id})`);
        return true;
    } catch (error) {
        console.error(`❌ Error syncing business: ${business.name}`, error);
        return false;
    }
}

/**
 * Sync all unsynced businesses
 */
export async function syncAllBusinesses(): Promise<SyncResult> {
    const result: SyncResult = {
        success: true,
        synced: 0,
        failed: 0,
        errors: [],
    };

    try {
        // Get all unsynced businesses
        const unsyncedBusinesses = await db.businesses
            .filter((b) => !b.isSynced)
            .toArray();

        console.log(`🔄 Found ${unsyncedBusinesses.length} unsynced businesses`);

        for (const business of unsyncedBusinesses) {
            const success = await syncBusiness(business);

            if (success) {
                result.synced++;
            } else {
                result.failed++;
                result.errors.push(`Failed to sync: ${business.name}`);
            }
        }

        result.success = result.failed === 0;

        console.log(`📊 Sync complete: ${result.synced} synced, ${result.failed} failed`);
        return result;
    } catch (error) {
        console.error("❌ Sync error:", error);
        result.success = false;
        result.errors.push(error instanceof Error ? error.message : "Unknown error");
        return result;
    }
}

/**
 * Check if there are unsynced businesses
 */
export async function hasUnsyncedData(): Promise<boolean> {
    const count = await db.businesses.filter((b) => !b.isSynced).count();
    return count > 0;
}

/**
 * Get count of unsynced businesses
 */
export async function getUnsyncedCount(): Promise<number> {
    return await db.businesses.filter((b) => !b.isSynced).count();
}

/**
 * Clean up photo blobs for synced businesses to save local storage
 */
export async function cleanupSyncedPhotos(): Promise<number> {
    let cleaned = 0;

    const syncedWithBlobs = await db.businesses
        .filter((b) => b.isSynced === true && !!b.photoUrl && !!b.photo && b.photo.length > 0)
        .toArray();

    for (const business of syncedWithBlobs) {
        if (business.id) {
            await db.businesses.update(business.id, { photo: "" });
            cleaned++;
        }
    }

    console.log(`🧹 Cleaned up ${cleaned} photo blobs`);
    return cleaned;
}
