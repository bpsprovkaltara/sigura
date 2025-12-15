# SIGURA React Native Migration Plan

## Rencana Migrasi dari Next.js PWA ke React Native

**Dokumen Versi:** 1.0
**Tanggal:** 13 Desember 2025
**Estimasi Durasi:** 6-8 minggu
**Tim:** 1-2 Developer

---

## 📋 Executive Summary

Dokumen ini berisi rencana lengkap migrasi aplikasi SIGURA dari **Next.js PWA** ke **React Native** untuk mendapatkan:

- ✅ Performa native yang lebih smooth (60 FPS)
- ✅ Akses GPS dengan akurasi lebih tinggi (3-10m vs 10-50m)
- ✅ Kamera native dengan kualitas penuh
- ✅ Presence di Play Store (lebih profesional)
- ✅ Battery efficiency lebih baik

### Code Reusability Summary

| Kategori | Reusability | Files |
|----------|-------------|-------|
| Business Logic | 90% | hooks, stores, utils |
| API Endpoints | 100% | Backend tetap Next.js |
| Types/Interfaces | 100% | TypeScript types |
| Validation Schemas | 100% | Zod schemas |
| UI Components | 10% | Perlu rewrite |
| Styling | 0% | CSS → StyleSheet |

**Total Code Reuse: ~60-70%**

---

## 🏗️ Architecture Overview

### Current Architecture (Next.js PWA)

```
┌─────────────────────────────────────────────────────────┐
│                    Next.js PWA                          │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐     │
│  │   Pages     │  │  Components │  │    Hooks    │     │
│  │  (App Router)│  │  (React)   │  │  (Custom)   │     │
│  └─────────────┘  └─────────────┘  └─────────────┘     │
│         │                │                │             │
│  ┌─────────────────────────────────────────────────┐   │
│  │              API Routes (/api/*)                │   │
│  └─────────────────────────────────────────────────┘   │
│         │                                              │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐    │
│  │   Prisma    │  │   Dexie     │  │  NextAuth   │    │
│  │ (PostgreSQL)│  │ (IndexedDB) │  │   (Auth)    │    │
│  └─────────────┘  └─────────────┘  └─────────────┘    │
└─────────────────────────────────────────────────────────┘
```

### Target Architecture (React Native + Next.js Backend)

```
┌─────────────────────────────────────────────────────────┐
│                  React Native App                       │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐     │
│  │   Screens   │  │  Components │  │    Hooks    │     │
│  │ (Navigation)│  │  (Native)   │  │  (Reused)   │     │
│  └─────────────┘  └─────────────┘  └─────────────┘     │
│         │                │                │             │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐    │
│  │   SQLite    │  │  Zustand    │  │  JWT Auth   │    │
│  │  (Local DB) │  │  (State)    │  │(AsyncStorage)│   │
│  └─────────────┘  └─────────────┘  └─────────────┘    │
└─────────────────────────────────────────────────────────┘
                          │
                    REST API (HTTPS)
                          │
┌─────────────────────────────────────────────────────────┐
│                Next.js Backend (Existing)               │
│  ┌─────────────────────────────────────────────────┐   │
│  │              API Routes (/api/*)                │   │
│  └─────────────────────────────────────────────────┘   │
│         │                                              │
│  ┌─────────────┐                 ┌─────────────┐      │
│  │   Prisma    │                 │  NextAuth   │      │
│  │ (PostgreSQL)│                 │  (JWT API)  │      │
│  └─────────────┘                 └─────────────┘      │
└─────────────────────────────────────────────────────────┘
```

---

## 📁 Project Structure

### New React Native Project Structure

```
sigura-mobile/
├── src/
│   ├── screens/                    # Screen components
│   │   ├── auth/
│   │   │   ├── LoginScreen.tsx
│   │   │   └── SplashScreen.tsx
│   │   ├── main/
│   │   │   ├── HomeScreen.tsx      # Map view
│   │   │   ├── BusinessListScreen.tsx
│   │   │   ├── ProfileScreen.tsx
│   │   │   └── AdminScreen.tsx
│   │   ├── business/
│   │   │   ├── BusinessFormScreen.tsx
│   │   │   ├── BusinessDetailScreen.tsx
│   │   │   └── CameraScreen.tsx
│   │   └── index.ts
│   │
│   ├── components/                 # Reusable components
│   │   ├── ui/                     # Base UI components
│   │   │   ├── Button.tsx
│   │   │   ├── Input.tsx
│   │   │   ├── Card.tsx
│   │   │   ├── Badge.tsx
│   │   │   ├── Modal.tsx
│   │   │   └── index.ts
│   │   ├── business/
│   │   │   ├── BusinessCard.tsx
│   │   │   ├── BusinessForm.tsx
│   │   │   └── SLSBadge.tsx
│   │   ├── map/
│   │   │   ├── MapView.tsx
│   │   │   ├── BusinessMarker.tsx
│   │   │   └── SLSPolygon.tsx
│   │   ├── camera/
│   │   │   └── CameraCapture.tsx
│   │   └── sync/
│   │       └── SyncButton.tsx
│   │
│   ├── navigation/                 # React Navigation setup
│   │   ├── AppNavigator.tsx
│   │   ├── AuthNavigator.tsx
│   │   ├── MainNavigator.tsx
│   │   └── types.ts
│   │
│   ├── hooks/                      # Custom hooks (REUSED)
│   │   ├── useSLSDetection.ts      # ✅ Reuse 100%
│   │   ├── useAuth.ts              # New
│   │   ├── useLocation.ts          # New
│   │   ├── useCamera.ts            # New
│   │   ├── useBusinesses.ts        # New
│   │   └── useSync.ts              # New
│   │
│   ├── store/                      # Zustand stores (REUSED)
│   │   ├── useMapStore.ts          # ✅ Reuse 95%
│   │   ├── useAuthStore.ts         # New
│   │   └── useSettingsStore.ts     # New
│   │
│   ├── services/                   # API & local services
│   │   ├── api/
│   │   │   ├── client.ts           # Axios/fetch setup
│   │   │   ├── auth.ts             # Auth API calls
│   │   │   ├── businesses.ts       # Business API calls
│   │   │   └── sls.ts              # SLS API calls
│   │   ├── database/
│   │   │   ├── index.ts            # SQLite setup
│   │   │   ├── migrations.ts       # DB migrations
│   │   │   └── queries.ts          # DB queries
│   │   └── storage/
│   │       └── asyncStorage.ts     # Key-value storage
│   │
│   ├── lib/                        # Utilities (REUSED)
│   │   ├── validation.ts           # ✅ Zod schemas
│   │   ├── utils.ts                # Helper functions
│   │   ├── constants.ts            # App constants
│   │   └── mock-data.ts            # ✅ Reuse 100%
│   │
│   ├── types/                      # TypeScript types (REUSED)
│   │   ├── business.ts             # ✅ Reuse 100%
│   │   ├── user.ts                 # ✅ Reuse 100%
│   │   ├── sls.ts                  # ✅ Reuse 100%
│   │   └── navigation.ts           # New
│   │
│   ├── theme/                      # Theming
│   │   ├── colors.ts
│   │   ├── typography.ts
│   │   ├── spacing.ts
│   │   └── index.ts
│   │
│   └── config/                     # App configuration
│       ├── env.ts                  # Environment variables
│       └── api.ts                  # API endpoints
│
├── assets/                         # Static assets
│   ├── images/
│   ├── fonts/
│   └── icons/
│
├── android/                        # Android native code
├── ios/                            # iOS native code (if needed)
│
├── app.json                        # Expo config (if using Expo)
├── package.json
├── tsconfig.json
├── babel.config.js
└── metro.config.js
```

---

## 📦 Dependencies

### Package.json for React Native

```json
{
  "name": "sigura-mobile",
  "version": "1.0.0",
  "main": "index.js",
  "scripts": {
    "start": "expo start",
    "android": "expo run:android",
    "ios": "expo run:ios",
    "build:android": "eas build --platform android",
    "build:ios": "eas build --platform ios"
  },
  "dependencies": {
    // Core
    "expo": "~50.0.0",
    "react": "18.2.0",
    "react-native": "0.73.0",

    // Navigation
    "@react-navigation/native": "^6.1.0",
    "@react-navigation/native-stack": "^6.9.0",
    "@react-navigation/bottom-tabs": "^6.5.0",
    "@react-navigation/drawer": "^6.6.0",
    "react-native-screens": "~3.29.0",
    "react-native-safe-area-context": "4.8.2",

    // Maps
    "react-native-maps": "1.10.0",

    // Camera & Location
    "expo-camera": "~14.0.0",
    "expo-location": "~16.5.0",
    "expo-image-picker": "~14.7.0",

    // Storage
    "@react-native-async-storage/async-storage": "1.21.0",
    "expo-sqlite": "~13.0.0",

    // State Management (REUSED)
    "zustand": "^4.5.0",

    // Forms (REUSED)
    "react-hook-form": "^7.49.0",
    "@hookform/resolvers": "^3.3.0",
    "zod": "^3.22.0",

    // UI Components
    "react-native-paper": "^5.12.0",
    "@rneui/themed": "^4.0.0-rc.8",
    "react-native-vector-icons": "^10.0.0",
    "lucide-react-native": "^0.300.0",

    // Utilities
    "react-native-toast-message": "^2.2.0",
    "react-native-modal": "^13.0.1",
    "@react-native-picker/picker": "2.6.1",
    "react-native-gesture-handler": "~2.14.0",
    "react-native-reanimated": "~3.6.0",

    // Network
    "axios": "^1.6.0",

    // Security
    "expo-secure-store": "~12.8.0",

    // Date
    "date-fns": "^3.0.0"
  },
  "devDependencies": {
    "@babel/core": "^7.20.0",
    "@types/react": "~18.2.0",
    "typescript": "^5.1.0"
  }
}
```

### Dependency Mapping

| Next.js Package | React Native Replacement | Notes |
|-----------------|-------------------------|-------|
| `next` | - | Not needed |
| `react-dom` | - | Not needed |
| `next-auth` | Custom JWT + SecureStore | Manual implementation |
| `maplibre-gl` | `react-native-maps` | Google Maps SDK |
| `dexie` | `expo-sqlite` | SQLite database |
| `tailwindcss` | `react-native-paper` | Or NativeWind |
| `@radix-ui/*` | `react-native-paper` | Material Design |
| `sonner` | `react-native-toast-message` | Toast notifications |
| `lucide-react` | `lucide-react-native` | Same icons |

---

## 🔄 Migration Phases

## Phase 1: Project Setup (Week 1)

### 1.1 Initialize React Native Project

```bash
# Create new Expo project
npx create-expo-app sigura-mobile --template expo-template-blank-typescript

cd sigura-mobile

# Install core dependencies
npx expo install react-native-screens react-native-safe-area-context
npx expo install @react-navigation/native @react-navigation/native-stack
npx expo install @react-navigation/bottom-tabs @react-navigation/drawer
npx expo install react-native-gesture-handler react-native-reanimated

# Install maps
npx expo install react-native-maps

# Install camera & location
npx expo install expo-camera expo-location expo-image-picker

# Install storage
npx expo install @react-native-async-storage/async-storage expo-sqlite

# Install UI
npx expo install react-native-paper react-native-vector-icons
npm install lucide-react-native

# Install forms (same as Next.js)
npm install react-hook-form @hookform/resolvers zod

# Install state management (same as Next.js)
npm install zustand

# Install utilities
npm install axios date-fns
npx expo install react-native-toast-message react-native-modal
npx expo install expo-secure-store
```

### 1.2 Configure Environment

**app.json:**
```json
{
  "expo": {
    "name": "SIGURA",
    "slug": "sigura",
    "version": "1.0.0",
    "orientation": "portrait",
    "icon": "./assets/icon.png",
    "userInterfaceStyle": "automatic",
    "splash": {
      "image": "./assets/splash.png",
      "resizeMode": "contain",
      "backgroundColor": "#0F172A"
    },
    "assetBundlePatterns": ["**/*"],
    "ios": {
      "supportsTablet": true,
      "bundleIdentifier": "com.bps.kaltara.sigura",
      "infoPlist": {
        "NSCameraUsageDescription": "SIGURA membutuhkan akses kamera untuk mengambil foto usaha",
        "NSLocationWhenInUseUsageDescription": "SIGURA membutuhkan akses lokasi untuk geotagging usaha",
        "NSLocationAlwaysUsageDescription": "SIGURA membutuhkan akses lokasi untuk tracking"
      }
    },
    "android": {
      "adaptiveIcon": {
        "foregroundImage": "./assets/adaptive-icon.png",
        "backgroundColor": "#0F172A"
      },
      "package": "com.bps.kaltara.sigura",
      "permissions": [
        "android.permission.CAMERA",
        "android.permission.ACCESS_FINE_LOCATION",
        "android.permission.ACCESS_COARSE_LOCATION"
      ],
      "config": {
        "googleMaps": {
          "apiKey": "YOUR_GOOGLE_MAPS_API_KEY"
        }
      }
    },
    "plugins": [
      "expo-camera",
      "expo-location",
      [
        "expo-image-picker",
        {
          "photosPermission": "SIGURA membutuhkan akses galeri untuk memilih foto"
        }
      ]
    ]
  }
}
```

**src/config/env.ts:**
```typescript
export const ENV = {
  API_BASE_URL: __DEV__
    ? 'https://192.168.1.84:3001/api'
    : 'https://sigura.bps.go.id/api',

  DEMO_MODE: false,

  MAP_INITIAL_REGION: {
    latitude: 3.6,
    longitude: 117.4,
    latitudeDelta: 2,
    longitudeDelta: 2,
  },
};
```

### 1.3 Setup Project Structure

```bash
mkdir -p src/{screens,components,navigation,hooks,store,services,lib,types,theme,config}
mkdir -p src/screens/{auth,main,business}
mkdir -p src/components/{ui,business,map,camera,sync}
mkdir -p src/services/{api,database,storage}
mkdir -p assets/{images,fonts,icons}
```

---

## Phase 2: Core Infrastructure (Week 1-2)

### 2.1 Authentication System

**src/services/api/client.ts:**
```typescript
import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { ENV } from '@/config/env';

const apiClient = axios.create({
  baseURL: ENV.API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor - add auth token
apiClient.interceptors.request.use(
  async (config) => {
    const token = await SecureStore.getItemAsync('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor - handle errors
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Token expired - logout
      await SecureStore.deleteItemAsync('accessToken');
      await SecureStore.deleteItemAsync('refreshToken');
      // Navigate to login (handled by auth store)
    }
    return Promise.reject(error);
  }
);

export default apiClient;
```

**src/services/api/auth.ts:**
```typescript
import apiClient from './client';
import * as SecureStore from 'expo-secure-store';

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface AuthResponse {
  user: {
    id: string;
    name: string;
    email: string;
    role: 'ADMIN' | 'SUPERVISOR' | 'ENUMERATOR';
  };
  accessToken: string;
  refreshToken: string;
}

export const authAPI = {
  login: async (credentials: LoginCredentials): Promise<AuthResponse> => {
    // Note: Need to add JWT endpoint to Next.js backend
    const response = await apiClient.post<AuthResponse>('/auth/login', credentials);

    // Store tokens securely
    await SecureStore.setItemAsync('accessToken', response.data.accessToken);
    await SecureStore.setItemAsync('refreshToken', response.data.refreshToken);

    return response.data;
  },

  logout: async (): Promise<void> => {
    await SecureStore.deleteItemAsync('accessToken');
    await SecureStore.deleteItemAsync('refreshToken');
  },

  getStoredUser: async () => {
    const token = await SecureStore.getItemAsync('accessToken');
    if (!token) return null;

    // Decode JWT to get user info (or call /api/auth/me)
    const response = await apiClient.get('/auth/me');
    return response.data;
  },

  refreshToken: async (): Promise<string> => {
    const refreshToken = await SecureStore.getItemAsync('refreshToken');
    if (!refreshToken) throw new Error('No refresh token');

    const response = await apiClient.post('/auth/refresh', { refreshToken });
    await SecureStore.setItemAsync('accessToken', response.data.accessToken);

    return response.data.accessToken;
  },
};
```

**src/store/useAuthStore.ts:**
```typescript
import { create } from 'zustand';
import { authAPI, LoginCredentials } from '@/services/api/auth';

interface User {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'SUPERVISOR' | 'ENUMERATOR';
}

interface AuthState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  error: string | null;

  login: (credentials: LoginCredentials) => Promise<void>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoading: true,
  isAuthenticated: false,
  error: null,

  login: async (credentials) => {
    set({ isLoading: true, error: null });
    try {
      const response = await authAPI.login(credentials);
      set({
        user: response.user,
        isAuthenticated: true,
        isLoading: false,
      });
    } catch (error: any) {
      set({
        error: error.response?.data?.message || 'Login gagal',
        isLoading: false,
      });
      throw error;
    }
  },

  logout: async () => {
    await authAPI.logout();
    set({
      user: null,
      isAuthenticated: false,
    });
  },

  checkAuth: async () => {
    set({ isLoading: true });
    try {
      const user = await authAPI.getStoredUser();
      set({
        user,
        isAuthenticated: !!user,
        isLoading: false,
      });
    } catch {
      set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
      });
    }
  },

  clearError: () => set({ error: null }),
}));
```

### 2.2 Local Database (SQLite)

**src/services/database/index.ts:**
```typescript
import * as SQLite from 'expo-sqlite';

const db = SQLite.openDatabase('sigura.db');

export const initDatabase = (): Promise<void> => {
  return new Promise((resolve, reject) => {
    db.transaction(
      (tx) => {
        // Businesses table
        tx.executeSql(`
          CREATE TABLE IF NOT EXISTS businesses (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            commercialName TEXT,
            ownerName TEXT NOT NULL,
            address TEXT NOT NULL,
            phone TEXT,
            whatsapp TEXT,
            email TEXT,
            website TEXT,
            category TEXT,
            kbli TEXT,
            businessActivity TEXT,
            products TEXT,
            nib TEXT,
            status TEXT DEFAULT 'ACTIVE',
            latitude REAL NOT NULL,
            longitude REAL NOT NULL,
            accuracy REAL,
            photoUri TEXT,
            photoBase64 TEXT,
            slsCode TEXT,
            slsName TEXT,
            desa TEXT,
            kecamatan TEXT,
            kabupaten TEXT,
            provinsi TEXT,
            userId TEXT,
            isSynced INTEGER DEFAULT 0,
            serverId TEXT,
            createdAt TEXT NOT NULL,
            updatedAt TEXT NOT NULL,
            syncedAt TEXT
          );
        `);

        // Create index for sync status
        tx.executeSql(`
          CREATE INDEX IF NOT EXISTS idx_businesses_synced
          ON businesses(isSynced);
        `);

        // SLS Boundaries cache
        tx.executeSql(`
          CREATE TABLE IF NOT EXISTS sls_boundaries (
            slsCode TEXT PRIMARY KEY,
            slsName TEXT,
            desa TEXT,
            kecamatan TEXT,
            kabupaten TEXT,
            provinsi TEXT,
            geojson TEXT NOT NULL,
            updatedAt TEXT NOT NULL
          );
        `);
      },
      reject,
      resolve
    );
  });
};

export { db };
```

**src/services/database/queries.ts:**
```typescript
import { db } from './index';

export interface LocalBusiness {
  id: string;
  name: string;
  commercialName?: string;
  ownerName: string;
  address: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  website?: string;
  category?: string;
  kbli?: string;
  businessActivity?: string;
  products?: string;
  nib?: string;
  status: 'ACTIVE' | 'INACTIVE' | 'CLOSED';
  latitude: number;
  longitude: number;
  accuracy?: number;
  photoUri?: string;
  photoBase64?: string;
  slsCode?: string;
  slsName?: string;
  desa?: string;
  kecamatan?: string;
  kabupaten?: string;
  provinsi?: string;
  userId?: string;
  isSynced: boolean;
  serverId?: string;
  createdAt: string;
  updatedAt: string;
  syncedAt?: string;
}

export const businessQueries = {
  // Get all businesses
  getAll: (): Promise<LocalBusiness[]> => {
    return new Promise((resolve, reject) => {
      db.transaction((tx) => {
        tx.executeSql(
          'SELECT * FROM businesses ORDER BY createdAt DESC',
          [],
          (_, { rows }) => resolve(rows._array.map(mapRowToBusiness)),
          (_, error) => { reject(error); return false; }
        );
      });
    });
  },

  // Get unsynced businesses
  getUnsynced: (): Promise<LocalBusiness[]> => {
    return new Promise((resolve, reject) => {
      db.transaction((tx) => {
        tx.executeSql(
          'SELECT * FROM businesses WHERE isSynced = 0',
          [],
          (_, { rows }) => resolve(rows._array.map(mapRowToBusiness)),
          (_, error) => { reject(error); return false; }
        );
      });
    });
  },

  // Insert business
  insert: (business: Omit<LocalBusiness, 'id'>): Promise<string> => {
    const id = generateUUID();
    const now = new Date().toISOString();

    return new Promise((resolve, reject) => {
      db.transaction((tx) => {
        tx.executeSql(
          `INSERT INTO businesses (
            id, name, commercialName, ownerName, address, phone, whatsapp,
            email, website, category, kbli, businessActivity, products, nib,
            status, latitude, longitude, accuracy, photoUri, photoBase64,
            slsCode, slsName, desa, kecamatan, kabupaten, provinsi,
            userId, isSynced, serverId, createdAt, updatedAt, syncedAt
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            id, business.name, business.commercialName, business.ownerName,
            business.address, business.phone, business.whatsapp, business.email,
            business.website, business.category, business.kbli, business.businessActivity,
            business.products, business.nib, business.status,
            business.latitude, business.longitude, business.accuracy,
            business.photoUri, business.photoBase64,
            business.slsCode, business.slsName, business.desa,
            business.kecamatan, business.kabupaten, business.provinsi,
            business.userId, business.isSynced ? 1 : 0, business.serverId,
            now, now, business.syncedAt
          ],
          () => resolve(id),
          (_, error) => { reject(error); return false; }
        );
      });
    });
  },

  // Update business
  update: (id: string, updates: Partial<LocalBusiness>): Promise<void> => {
    const fields = Object.keys(updates);
    const values = Object.values(updates);
    const setClause = fields.map(f => `${f} = ?`).join(', ');

    return new Promise((resolve, reject) => {
      db.transaction((tx) => {
        tx.executeSql(
          `UPDATE businesses SET ${setClause}, updatedAt = ? WHERE id = ?`,
          [...values, new Date().toISOString(), id],
          () => resolve(),
          (_, error) => { reject(error); return false; }
        );
      });
    });
  },

  // Mark as synced
  markSynced: (id: string, serverId: string): Promise<void> => {
    return new Promise((resolve, reject) => {
      db.transaction((tx) => {
        tx.executeSql(
          `UPDATE businesses SET isSynced = 1, serverId = ?, syncedAt = ? WHERE id = ?`,
          [serverId, new Date().toISOString(), id],
          () => resolve(),
          (_, error) => { reject(error); return false; }
        );
      });
    });
  },

  // Delete business
  delete: (id: string): Promise<void> => {
    return new Promise((resolve, reject) => {
      db.transaction((tx) => {
        tx.executeSql(
          'DELETE FROM businesses WHERE id = ?',
          [id],
          () => resolve(),
          (_, error) => { reject(error); return false; }
        );
      });
    });
  },

  // Get count
  getCount: (): Promise<{ total: number; synced: number; unsynced: number }> => {
    return new Promise((resolve, reject) => {
      db.transaction((tx) => {
        tx.executeSql(
          `SELECT
            COUNT(*) as total,
            SUM(CASE WHEN isSynced = 1 THEN 1 ELSE 0 END) as synced,
            SUM(CASE WHEN isSynced = 0 THEN 1 ELSE 0 END) as unsynced
          FROM businesses`,
          [],
          (_, { rows }) => resolve(rows._array[0]),
          (_, error) => { reject(error); return false; }
        );
      });
    });
  },
};

// Helper functions
const mapRowToBusiness = (row: any): LocalBusiness => ({
  ...row,
  isSynced: row.isSynced === 1,
});

const generateUUID = (): string => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
};
```

### 2.3 Map Store (REUSED from Next.js)

**src/store/useMapStore.ts:**
```typescript
import { create } from 'zustand';

// Types (reused from Next.js)
interface Business {
  id: string;
  name: string;
  commercialName?: string;
  ownerName: string;
  address: string;
  latitude: number;
  longitude: number;
  status: 'ACTIVE' | 'INACTIVE' | 'CLOSED';
  kbli?: string;
  slsCode?: string;
  photoUri?: string;
  photoBase64?: string;
}

interface Location {
  latitude: number;
  longitude: number;
}

interface MapState {
  // State
  businesses: Business[];
  selectedBusiness: Business | null;
  isFormOpen: boolean;
  currentLocation: Location | null;
  currentAccuracy: number | null;
  capturedPhoto: string | null; // URI or base64

  // Actions
  setBusinesses: (businesses: Business[]) => void;
  addBusiness: (business: Business) => void;
  updateBusiness: (id: string, updates: Partial<Business>) => void;
  removeBusiness: (id: string) => void;
  selectBusiness: (business: Business | null) => void;
  setFormOpen: (isOpen: boolean) => void;
  setCurrentLocation: (location: Location | null, accuracy?: number) => void;
  setCapturedPhoto: (photo: string | null) => void;
  reset: () => void;
}

const initialState = {
  businesses: [],
  selectedBusiness: null,
  isFormOpen: false,
  currentLocation: null,
  currentAccuracy: null,
  capturedPhoto: null,
};

export const useMapStore = create<MapState>((set) => ({
  ...initialState,

  setBusinesses: (businesses) => set({ businesses }),

  addBusiness: (business) =>
    set((state) => ({
      businesses: [business, ...state.businesses]
    })),

  updateBusiness: (id, updates) =>
    set((state) => ({
      businesses: state.businesses.map((b) =>
        b.id === id ? { ...b, ...updates } : b
      ),
    })),

  removeBusiness: (id) =>
    set((state) => ({
      businesses: state.businesses.filter((b) => b.id !== id),
    })),

  selectBusiness: (business) => set({ selectedBusiness: business }),

  setFormOpen: (isFormOpen) => set({ isFormOpen }),

  setCurrentLocation: (location, accuracy) =>
    set({
      currentLocation: location,
      currentAccuracy: accuracy ?? null,
    }),

  setCapturedPhoto: (photo) => set({ capturedPhoto: photo }),

  reset: () => set(initialState),
}));
```

---

## Phase 3: Navigation Setup (Week 2)

### 3.1 Navigation Structure

**src/navigation/types.ts:**
```typescript
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { DrawerScreenProps } from '@react-navigation/drawer';
import { CompositeScreenProps } from '@react-navigation/native';

// Auth Stack
export type AuthStackParamList = {
  Splash: undefined;
  Login: undefined;
};

// Main Tab
export type MainTabParamList = {
  Home: undefined;
  Businesses: undefined;
  Profile: undefined;
  Admin: undefined;
};

// Root Stack
export type RootStackParamList = {
  MainTabs: undefined;
  Camera: undefined;
  BusinessForm: { businessId?: string };
  BusinessDetail: { businessId: string };
};

// Screen props
export type AuthScreenProps<T extends keyof AuthStackParamList> =
  NativeStackScreenProps<AuthStackParamList, T>;

export type MainTabScreenProps<T extends keyof MainTabParamList> =
  CompositeScreenProps<
    BottomTabScreenProps<MainTabParamList, T>,
    NativeStackScreenProps<RootStackParamList>
  >;

export type RootStackScreenProps<T extends keyof RootStackParamList> =
  NativeStackScreenProps<RootStackParamList, T>;
```

**src/navigation/AuthNavigator.tsx:**
```typescript
import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AuthStackParamList } from './types';

import SplashScreen from '@/screens/auth/SplashScreen';
import LoginScreen from '@/screens/auth/LoginScreen';

const Stack = createNativeStackNavigator<AuthStackParamList>();

export default function AuthNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Splash" component={SplashScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
    </Stack.Navigator>
  );
}
```

**src/navigation/MainNavigator.tsx:**
```typescript
import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Map, List, User, Settings } from 'lucide-react-native';
import { useAuthStore } from '@/store/useAuthStore';
import { MainTabParamList, RootStackParamList } from './types';
import { colors } from '@/theme';

// Screens
import HomeScreen from '@/screens/main/HomeScreen';
import BusinessListScreen from '@/screens/main/BusinessListScreen';
import ProfileScreen from '@/screens/main/ProfileScreen';
import AdminScreen from '@/screens/main/AdminScreen';
import CameraScreen from '@/screens/business/CameraScreen';
import BusinessFormScreen from '@/screens/business/BusinessFormScreen';
import BusinessDetailScreen from '@/screens/business/BusinessDetailScreen';

const Tab = createBottomTabNavigator<MainTabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

function MainTabs() {
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'ADMIN';

  return (
    <Tab.Navigator
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.gray[400],
        headerShown: false,
      }}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          tabBarLabel: 'Peta',
          tabBarIcon: ({ color, size }) => <Map color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Businesses"
        component={BusinessListScreen}
        options={{
          tabBarLabel: 'Usaha',
          tabBarIcon: ({ color, size }) => <List color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          tabBarLabel: 'Profil',
          tabBarIcon: ({ color, size }) => <User color={color} size={size} />,
        }}
      />
      {isAdmin && (
        <Tab.Screen
          name="Admin"
          component={AdminScreen}
          options={{
            tabBarLabel: 'Admin',
            tabBarIcon: ({ color, size }) => <Settings color={color} size={size} />,
          }}
        />
      )}
    </Tab.Navigator>
  );
}

export default function MainNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen
        name="MainTabs"
        component={MainTabs}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Camera"
        component={CameraScreen}
        options={{
          headerShown: false,
          presentation: 'fullScreenModal',
        }}
      />
      <Stack.Screen
        name="BusinessForm"
        component={BusinessFormScreen}
        options={{
          title: 'Tambah Usaha',
          presentation: 'modal',
        }}
      />
      <Stack.Screen
        name="BusinessDetail"
        component={BusinessDetailScreen}
        options={{
          title: 'Detail Usaha',
        }}
      />
    </Stack.Navigator>
  );
}
```

**src/navigation/AppNavigator.tsx:**
```typescript
import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { useAuthStore } from '@/store/useAuthStore';
import { initDatabase } from '@/services/database';

import AuthNavigator from './AuthNavigator';
import MainNavigator from './MainNavigator';
import LoadingScreen from '@/screens/auth/LoadingScreen';

export default function AppNavigator() {
  const { isAuthenticated, isLoading, checkAuth } = useAuthStore();

  useEffect(() => {
    // Initialize database and check auth
    const init = async () => {
      await initDatabase();
      await checkAuth();
    };
    init();
  }, []);

  if (isLoading) {
    return <LoadingScreen />;
  }

  return (
    <NavigationContainer>
      {isAuthenticated ? <MainNavigator /> : <AuthNavigator />}
    </NavigationContainer>
  );
}
```

---

## Phase 4: Core Screens (Week 2-4)

### 4.1 Login Screen

**src/screens/auth/LoginScreen.tsx:**
```typescript
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Image,
} from 'react-native';
import { TextInput, Button, HelperText } from 'react-native-paper';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Toast from 'react-native-toast-message';
import { useAuthStore } from '@/store/useAuthStore';
import { colors, spacing } from '@/theme';

const loginSchema = z.object({
  email: z.string().email('Email tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter'),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginScreen() {
  const { login, error, isLoading, clearError } = useAuthStore();
  const [showPassword, setShowPassword] = useState(false);

  const { control, handleSubmit, formState: { errors } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (data: LoginForm) => {
    try {
      await login(data);
      Toast.show({
        type: 'success',
        text1: 'Login Berhasil',
        text2: 'Selamat datang di SIGURA',
      });
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'Login Gagal',
        text2: 'Email atau password salah',
      });
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.content}>
        {/* Logo */}
        <View style={styles.logoContainer}>
          <Image
            source={require('@/assets/images/logo.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <Text style={styles.title}>SIGURA</Text>
          <Text style={styles.subtitle}>
            Sistem Geotagging Usaha{'\n'}Kalimantan Utara
          </Text>
        </View>

        {/* Form */}
        <View style={styles.form}>
          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, onBlur, value } }) => (
              <View style={styles.inputContainer}>
                <TextInput
                  label="Email"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={!!errors.email}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  left={<TextInput.Icon icon="email" />}
                  mode="outlined"
                />
                {errors.email && (
                  <HelperText type="error">{errors.email.message}</HelperText>
                )}
              </View>
            )}
          />

          <Controller
            control={control}
            name="password"
            render={({ field: { onChange, onBlur, value } }) => (
              <View style={styles.inputContainer}>
                <TextInput
                  label="Password"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={!!errors.password}
                  secureTextEntry={!showPassword}
                  left={<TextInput.Icon icon="lock" />}
                  right={
                    <TextInput.Icon
                      icon={showPassword ? 'eye-off' : 'eye'}
                      onPress={() => setShowPassword(!showPassword)}
                    />
                  }
                  mode="outlined"
                />
                {errors.password && (
                  <HelperText type="error">{errors.password.message}</HelperText>
                )}
              </View>
            )}
          />

          <Button
            mode="contained"
            onPress={handleSubmit(onSubmit)}
            loading={isLoading}
            disabled={isLoading}
            style={styles.button}
            contentStyle={styles.buttonContent}
          >
            {isLoading ? 'Masuk...' : 'Masuk'}
          </Button>
        </View>

        {/* Footer */}
        <Text style={styles.footer}>
          BPS Provinsi Kalimantan Utara{'\n'}
          Sensus Ekonomi 2026
        </Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
    padding: spacing.xl,
    justifyContent: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  logo: {
    width: 80,
    height: 80,
    marginBottom: spacing.md,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: colors.primary,
  },
  subtitle: {
    fontSize: 14,
    color: colors.gray[500],
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  form: {
    gap: spacing.md,
  },
  inputContainer: {
    marginBottom: spacing.sm,
  },
  button: {
    marginTop: spacing.md,
  },
  buttonContent: {
    paddingVertical: spacing.sm,
  },
  footer: {
    textAlign: 'center',
    color: colors.gray[400],
    fontSize: 12,
    marginTop: spacing.xxl,
  },
});
```

### 4.2 Home Screen (Map)

**src/screens/main/HomeScreen.tsx:**
```typescript
import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import MapView, { Marker, Polygon, PROVIDER_GOOGLE, Region } from 'react-native-maps';
import * as Location from 'expo-location';
import { FAB, Chip } from 'react-native-paper';
import { Plus, Layers, Navigation } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useMapStore } from '@/store/useMapStore';
import { businessQueries } from '@/services/database/queries';
import { slsAPI } from '@/services/api/sls';
import BusinessMarker from '@/components/map/BusinessMarker';
import SyncButton from '@/components/sync/SyncButton';
import { RootStackParamList } from '@/navigation/types';
import { ENV } from '@/config/env';
import { colors } from '@/theme';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function HomeScreen() {
  const navigation = useNavigation<NavigationProp>();
  const mapRef = useRef<MapView>(null);
  const [showSLSBoundaries, setShowSLSBoundaries] = useState(true);
  const [slsBoundaries, setSLSBoundaries] = useState<any[]>([]);

  const {
    businesses,
    setBusinesses,
    currentLocation,
    setCurrentLocation,
  } = useMapStore();

  // Load businesses from local DB
  useEffect(() => {
    const loadBusinesses = async () => {
      try {
        const localBusinesses = await businessQueries.getAll();
        setBusinesses(localBusinesses);
      } catch (error) {
        console.error('Failed to load businesses:', error);
      }
    };
    loadBusinesses();
  }, []);

  // Load SLS boundaries
  useEffect(() => {
    const loadSLSBoundaries = async () => {
      try {
        const boundaries = await slsAPI.getBoundaries();
        setSLSBoundaries(boundaries.features || []);
      } catch (error) {
        console.error('Failed to load SLS boundaries:', error);
      }
    };
    loadSLSBoundaries();
  }, []);

  // Request location permission and track
  useEffect(() => {
    const startLocationTracking = async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();

      if (status !== 'granted') {
        Alert.alert(
          'Izin Lokasi Diperlukan',
          'SIGURA membutuhkan akses lokasi untuk geotagging usaha.'
        );
        return;
      }

      // Get initial location
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      setCurrentLocation(
        {
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
        },
        location.coords.accuracy
      );

      // Center map on user location
      mapRef.current?.animateToRegion({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      });

      // Watch location
      await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          distanceInterval: 10,
        },
        (location) => {
          setCurrentLocation(
            {
              latitude: location.coords.latitude,
              longitude: location.coords.longitude,
            },
            location.coords.accuracy
          );
        }
      );
    };

    startLocationTracking();
  }, []);

  const handleAddBusiness = () => {
    navigation.navigate('Camera');
  };

  const centerOnUser = () => {
    if (currentLocation) {
      mapRef.current?.animateToRegion({
        latitude: currentLocation.latitude,
        longitude: currentLocation.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      });
    }
  };

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}
        provider={PROVIDER_GOOGLE}
        initialRegion={ENV.MAP_INITIAL_REGION}
        showsUserLocation
        showsMyLocationButton={false}
      >
        {/* SLS Boundaries */}
        {showSLSBoundaries && slsBoundaries.map((feature, index) => (
          <Polygon
            key={feature.properties?.slsCode || index}
            coordinates={
              feature.geometry.coordinates[0].map(([lng, lat]: number[]) => ({
                latitude: lat,
                longitude: lng,
              }))
            }
            fillColor="rgba(0, 136, 136, 0.1)"
            strokeColor="#088"
            strokeWidth={2}
          />
        ))}

        {/* Business Markers */}
        {businesses.map((business) => (
          <BusinessMarker
            key={business.id}
            business={business}
            onPress={() => navigation.navigate('BusinessDetail', { businessId: business.id })}
          />
        ))}
      </MapView>

      {/* Top Controls */}
      <View style={styles.topControls}>
        <Chip
          selected={showSLSBoundaries}
          onPress={() => setShowSLSBoundaries(!showSLSBoundaries)}
          icon={() => <Layers size={16} color={showSLSBoundaries ? '#fff' : colors.primary} />}
          style={styles.chip}
        >
          Batas SLS
        </Chip>
        <SyncButton />
      </View>

      {/* FABs */}
      <View style={styles.fabContainer}>
        <FAB
          icon={() => <Navigation size={24} color="#fff" />}
          onPress={centerOnUser}
          style={styles.fabSecondary}
          size="small"
        />
        <FAB
          icon={() => <Plus size={24} color="#fff" />}
          onPress={handleAddBusiness}
          style={styles.fabPrimary}
          label="Tambah Usaha"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  topControls: {
    position: 'absolute',
    top: 50,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  chip: {
    backgroundColor: '#fff',
    elevation: 4,
  },
  fabContainer: {
    position: 'absolute',
    bottom: 24,
    right: 16,
    alignItems: 'flex-end',
    gap: 12,
  },
  fabPrimary: {
    backgroundColor: colors.primary,
  },
  fabSecondary: {
    backgroundColor: colors.gray[600],
  },
});
```

### 4.3 Camera Screen

**src/screens/business/CameraScreen.tsx:**
```typescript
import React, { useRef, useState, useEffect } from 'react';
import { View, StyleSheet, TouchableOpacity, Text, Alert } from 'react-native';
import { Camera, CameraType, FlashMode } from 'expo-camera';
import * as Location from 'expo-location';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  X,
  Zap,
  ZapOff,
  RotateCcw,
  Camera as CameraIcon,
  MapPin,
} from 'lucide-react-native';

import { useMapStore } from '@/store/useMapStore';
import { useSLSDetection } from '@/hooks/useSLSDetection';
import { RootStackParamList } from '@/navigation/types';
import { colors } from '@/theme';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function CameraScreen() {
  const navigation = useNavigation<NavigationProp>();
  const cameraRef = useRef<Camera>(null);

  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [type, setType] = useState(CameraType.back);
  const [flash, setFlash] = useState(FlashMode.off);
  const [isCapturing, setIsCapturing] = useState(false);

  const { setCurrentLocation, setCapturedPhoto, currentLocation, currentAccuracy } = useMapStore();
  const { slsInfo, loading: slsLoading } = useSLSDetection(
    currentLocation?.latitude ?? null,
    currentLocation?.longitude ?? null
  );

  // Request permissions
  useEffect(() => {
    const requestPermissions = async () => {
      const { status: cameraStatus } = await Camera.requestCameraPermissionsAsync();
      const { status: locationStatus } = await Location.requestForegroundPermissionsAsync();

      setHasPermission(cameraStatus === 'granted' && locationStatus === 'granted');

      if (locationStatus === 'granted') {
        // Get high accuracy location
        const location = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.BestForNavigation,
        });

        setCurrentLocation(
          {
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
          },
          location.coords.accuracy
        );
      }
    };

    requestPermissions();
  }, []);

  const handleCapture = async () => {
    if (!cameraRef.current || isCapturing) return;

    setIsCapturing(true);

    try {
      // Get latest location before capture
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.BestForNavigation,
      });

      setCurrentLocation(
        {
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
        },
        location.coords.accuracy
      );

      // Capture photo
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
        base64: true,
        exif: true,
      });

      // Store photo and navigate to form
      setCapturedPhoto(photo.uri);
      navigation.replace('BusinessForm', {});
    } catch (error) {
      console.error('Failed to capture photo:', error);
      Alert.alert('Error', 'Gagal mengambil foto. Silakan coba lagi.');
    } finally {
      setIsCapturing(false);
    }
  };

  const toggleFlash = () => {
    setFlash(flash === FlashMode.off ? FlashMode.on : FlashMode.off);
  };

  const toggleCameraType = () => {
    setType(type === CameraType.back ? CameraType.front : CameraType.back);
  };

  if (hasPermission === null) {
    return <View style={styles.container} />;
  }

  if (hasPermission === false) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>
          Izin kamera dan lokasi diperlukan untuk mengambil foto usaha.
        </Text>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backButton}>Kembali</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Camera
        ref={cameraRef}
        style={styles.camera}
        type={type}
        flashMode={flash}
        ratio="16:9"
      >
        {/* Top Bar */}
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconButton}>
            <X size={28} color="#fff" />
          </TouchableOpacity>

          <View style={styles.topActions}>
            <TouchableOpacity onPress={toggleFlash} style={styles.iconButton}>
              {flash === FlashMode.on ? (
                <Zap size={24} color="#FFD700" />
              ) : (
                <ZapOff size={24} color="#fff" />
              )}
            </TouchableOpacity>
            <TouchableOpacity onPress={toggleCameraType} style={styles.iconButton}>
              <RotateCcw size={24} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Location Info */}
        <View style={styles.locationBar}>
          <MapPin size={16} color={currentLocation ? '#22c55e' : '#f59e0b'} />
          <Text style={styles.locationText}>
            {currentLocation
              ? `${currentLocation.latitude.toFixed(6)}, ${currentLocation.longitude.toFixed(6)}`
              : 'Mencari lokasi...'}
          </Text>
          {currentAccuracy && (
            <Text style={styles.accuracyText}>±{currentAccuracy.toFixed(0)}m</Text>
          )}
        </View>

        {/* SLS Info */}
        {slsInfo && (
          <View style={styles.slsBar}>
            <Text style={styles.slsCode}>{slsInfo.slsCode}</Text>
            <Text style={styles.slsName}>{slsInfo.slsName}</Text>
          </View>
        )}

        {/* Bottom Controls */}
        <View style={styles.bottomBar}>
          <View style={styles.placeholder} />

          <TouchableOpacity
            onPress={handleCapture}
            style={styles.captureButton}
            disabled={isCapturing || !currentLocation}
          >
            <View style={[
              styles.captureInner,
              isCapturing && styles.capturing,
            ]}>
              <CameraIcon size={32} color="#fff" />
            </View>
          </TouchableOpacity>

          <View style={styles.placeholder} />
        </View>

        {/* Instruction */}
        <Text style={styles.instruction}>
          Arahkan kamera ke papan nama atau tampak depan usaha
        </Text>
      </Camera>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  camera: {
    flex: 1,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 50,
    paddingHorizontal: 16,
  },
  topActions: {
    flexDirection: 'row',
    gap: 16,
  },
  iconButton: {
    padding: 8,
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 20,
  },
  locationBar: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 8,
  },
  locationText: {
    color: '#fff',
    fontSize: 12,
    fontFamily: 'monospace',
  },
  accuracyText: {
    color: '#22c55e',
    fontSize: 12,
    fontWeight: 'bold',
  },
  slsBar: {
    alignSelf: 'center',
    backgroundColor: 'rgba(0, 136, 136, 0.9)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  slsCode: {
    color: '#fff',
    fontSize: 12,
    fontFamily: 'monospace',
  },
  slsName: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  bottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingBottom: 40,
  },
  placeholder: {
    width: 50,
  },
  captureButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  captureInner: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  capturing: {
    backgroundColor: '#ef4444',
  },
  instruction: {
    position: 'absolute',
    bottom: 140,
    alignSelf: 'center',
    color: '#fff',
    fontSize: 14,
    textAlign: 'center',
    paddingHorizontal: 32,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  errorText: {
    color: '#fff',
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 24,
  },
  backButton: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: 'bold',
  },
});
```

### 4.4 SLS Detection Hook (REUSED)

**src/hooks/useSLSDetection.ts:**
```typescript
// ✅ 95% REUSED dari Next.js - hanya ganti URL handling

import { useState, useEffect } from 'react';
import { slsAPI } from '@/services/api/sls';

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
      console.log('⏳ SLS Detection: Waiting for coordinates...');
      setSlsInfo(null);
      setError(null);
      return;
    }

    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      console.error('❌ SLS Detection: Invalid coordinates', { latitude, longitude });
      setSlsInfo(null);
      setError('Koordinat tidak valid');
      return;
    }

    console.log(`📍 SLS Detection: Checking (${latitude.toFixed(6)}, ${longitude.toFixed(6)})`);

    const detectSLS = async () => {
      setLoading(true);
      setError(null);

      try {
        const data = await slsAPI.detectSLS(latitude, longitude);
        console.log('🔍 SLS Detection result:', data);

        if (data.found) {
          setSlsInfo(data.sls);
          setError(null);
          console.log('✅ SLS Found:', data.sls.slsCode, '-', data.sls.slsName);
        } else {
          setSlsInfo(null);
          setError(data.message || 'Koordinat tidak berada dalam wilayah SLS');
          console.warn('⚠️ SLS Not found:', data.message);
        }
      } catch (err) {
        console.error('❌ SLS Detection error:', err);
        setError('Gagal mendeteksi wilayah SLS');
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
```

---

## Phase 5: Backend API Updates (Week 3)

### 5.1 Add JWT Authentication Endpoint

Tambahkan endpoint baru di Next.js backend untuk mobile authentication:

**src/app/api/auth/login/route.ts (NEW):**
```typescript
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.NEXTAUTH_SECRET!;
const JWT_EXPIRES_IN = '7d';
const REFRESH_EXPIRES_IN = '30d';

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();

    // Find user
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        password: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: 'Email atau password salah' },
        { status: 401 }
      );
    }

    // Verify password
    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return NextResponse.json(
        { error: 'Email atau password salah' },
        { status: 401 }
      );
    }

    // Generate tokens
    const accessToken = jwt.sign(
      { userId: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    const refreshToken = jwt.sign(
      { userId: user.id, type: 'refresh' },
      JWT_SECRET,
      { expiresIn: REFRESH_EXPIRES_IN }
    );

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
      accessToken,
      refreshToken,
    });
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { error: 'Terjadi kesalahan server' },
      { status: 500 }
    );
  }
}
```

**src/app/api/auth/me/route.ts (NEW):**
```typescript
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.NEXTAUTH_SECRET!;

export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const token = authHeader.substring(7);
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json(user);
  } catch (error) {
    return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
  }
}
```

---

## Phase 6: Testing & Deployment (Week 5-6)

### 6.1 Testing Checklist

```markdown
## Pre-Release Testing Checklist

### Authentication
- [ ] Login dengan kredensial valid
- [ ] Login dengan kredensial invalid (error handling)
- [ ] Token expiration & refresh
- [ ] Logout clears semua data
- [ ] Auto-login setelah app restart

### Map & Location
- [ ] Map loads correctly
- [ ] User location marker appears
- [ ] Business markers display correctly
- [ ] SLS polygon boundaries visible
- [ ] Toggle SLS visibility works
- [ ] Center on user button works
- [ ] Map performance dengan 100+ markers

### Camera & Photo
- [ ] Camera permission request
- [ ] Camera preview loads
- [ ] Flash toggle works
- [ ] Photo capture successful
- [ ] GPS coordinates embedded in photo
- [ ] High accuracy GPS (<10m)

### SLS Detection
- [ ] Auto-detect SLS dari koordinat
- [ ] Display SLS info di camera screen
- [ ] Handle koordinat di luar SLS

### Business Form
- [ ] Form validation works (Zod)
- [ ] All fields editable
- [ ] Photo preview shows
- [ ] SLS info auto-populated
- [ ] Koordinat auto-populated
- [ ] Save to local database
- [ ] Error handling

### Offline Mode
- [ ] App works tanpa internet
- [ ] Save business offline
- [ ] View businesses offline
- [ ] Sync queue shows unsynced count

### Sync
- [ ] Sync button shows correct count
- [ ] Sync uploads to server
- [ ] Mark as synced after upload
- [ ] Handle sync errors
- [ ] Conflict resolution

### Performance
- [ ] App startup < 3 seconds
- [ ] Map scrolling smooth (60fps)
- [ ] Form input responsive
- [ ] Memory usage < 200MB
- [ ] Battery usage reasonable
```

### 6.2 Build & Deploy

```bash
# Development build
npx expo start

# Create development build
npx expo run:android

# Create production build
eas build --platform android --profile production

# Submit to Play Store
eas submit --platform android
```

**eas.json:**
```json
{
  "cli": {
    "version": ">= 5.0.0"
  },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal"
    },
    "preview": {
      "distribution": "internal",
      "android": {
        "buildType": "apk"
      }
    },
    "production": {
      "android": {
        "buildType": "app-bundle"
      }
    }
  },
  "submit": {
    "production": {
      "android": {
        "serviceAccountKeyPath": "./google-service-account.json",
        "track": "internal"
      }
    }
  }
}
```

---

## 📊 Timeline Summary

| Week | Phase | Tasks | Deliverable |
|------|-------|-------|-------------|
| 1 | Setup | Project init, dependencies, structure | Working skeleton app |
| 1-2 | Infrastructure | Auth, database, API client | Core services working |
| 2 | Navigation | Stack, tabs, routing | Navigation complete |
| 2-3 | Core Screens | Login, Home/Map, Camera | Main user flow |
| 3-4 | Features | Business form, sync, offline | Full feature parity |
| 4-5 | Backend | JWT endpoints, API updates | Mobile-ready backend |
| 5-6 | Testing | QA, bug fixes, optimization | Production ready |
| 6 | Deployment | Build, Play Store submission | Live app |

---

## 📁 Files to Migrate (Summary)

### ✅ REUSE (Copy & Minor Edit)
```
src/hooks/useSLSDetection.ts     → 95% reuse
src/store/useMapStore.ts         → 95% reuse
src/lib/mock-data.ts             → 100% reuse
src/types/*.ts                   → 100% reuse
Zod validation schemas           → 100% reuse
```

### ⚠️ ADAPT (Significant Changes)
```
src/components/forms/BusinessForm.tsx  → Logic reuse, UI rewrite
src/components/sync/SyncButton.tsx     → Logic reuse, UI rewrite
```

### ❌ REWRITE (New Implementation)
```
src/components/map/Map.tsx        → react-native-maps
src/components/camera/*           → expo-camera
src/components/ui/*               → react-native-paper
src/lib/db.ts                     → expo-sqlite
Authentication                    → Custom JWT
Navigation                        → React Navigation
Styling                          → StyleSheet
```

---

## 🎯 Success Criteria

1. **Performance**: 60 FPS map scrolling, < 3s startup
2. **GPS Accuracy**: < 10m dalam kondisi normal
3. **Offline**: 100% functional tanpa internet
4. **Sync**: Reliable sync dengan conflict handling
5. **UX**: Native feel, familiar Android patterns
6. **Deployment**: Available di Play Store

---

## 📞 Support & Resources

- [React Native Docs](https://reactnative.dev/)
- [Expo Docs](https://docs.expo.dev/)
- [React Navigation](https://reactnavigation.org/)
- [React Native Maps](https://github.com/react-native-maps/react-native-maps)
- [React Native Paper](https://callstack.github.io/react-native-paper/)

---

**Dokumen ini adalah living document. Update sesuai progress development.**

*Last Updated: 13 Desember 2025*
