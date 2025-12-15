# SIGURA React Native Migration - Quick Start Guide

## Panduan Cepat Memulai Migrasi

---

## Step 1: Setup Project Baru

```bash
# Buat folder baru di luar pustaka
cd ~/Projects
npx create-expo-app sigura-mobile --template expo-template-blank-typescript
cd sigura-mobile
```

## Step 2: Install Dependencies

```bash
# Core Navigation
npx expo install react-native-screens react-native-safe-area-context
npx expo install @react-navigation/native @react-navigation/native-stack @react-navigation/bottom-tabs
npx expo install react-native-gesture-handler react-native-reanimated

# Maps
npx expo install react-native-maps

# Camera & Location
npx expo install expo-camera expo-location expo-image-picker

# Storage
npx expo install @react-native-async-storage/async-storage expo-sqlite expo-secure-store

# UI
npx expo install react-native-paper react-native-vector-icons
npm install lucide-react-native react-native-toast-message react-native-modal

# Forms & State (SAMA dengan Next.js!)
npm install react-hook-form @hookform/resolvers zod zustand

# Network
npm install axios date-fns
```

## Step 3: Copy Reusable Files dari Next.js

```bash
# Dari folder pustaka, copy file-file ini:

# Types (100% reusable)
cp -r src/types/* ../sigura-mobile/src/types/

# Store (95% reusable)
cp src/store/useMapStore.ts ../sigura-mobile/src/store/

# Hooks (95% reusable)
cp src/hooks/useSLSDetection.ts ../sigura-mobile/src/hooks/

# Mock data (100% reusable)
cp src/lib/mock-data.ts ../sigura-mobile/src/lib/

# Validation schemas (extract dari BusinessForm)
# Manual copy zod schemas
```

## Step 4: Setup Project Structure

```bash
cd sigura-mobile

# Create folder structure
mkdir -p src/{screens,components,navigation,hooks,store,services,lib,types,theme,config}
mkdir -p src/screens/{auth,main,business}
mkdir -p src/components/{ui,business,map,camera,sync}
mkdir -p src/services/{api,database,storage}
mkdir -p assets/{images,fonts,icons}
```

## Step 5: Configure Environment

**app.json** - Tambahkan permissions:

```json
{
  "expo": {
    "name": "SIGURA",
    "slug": "sigura",
    "android": {
      "package": "com.bps.kaltara.sigura",
      "permissions": [
        "android.permission.CAMERA",
        "android.permission.ACCESS_FINE_LOCATION"
      ],
      "config": {
        "googleMaps": {
          "apiKey": "YOUR_API_KEY"
        }
      }
    },
    "plugins": [
      "expo-camera",
      "expo-location"
    ]
  }
}
```

## Step 6: Create Theme

**src/theme/index.ts:**

```typescript
export const colors = {
  primary: '#0F172A',
  secondary: '#3B82F6',
  background: '#FFFFFF',
  surface: '#F8FAFC',
  error: '#EF4444',
  success: '#22C55E',
  warning: '#F59E0B',
  gray: {
    50: '#F9FAFB',
    100: '#F3F4F6',
    200: '#E5E7EB',
    300: '#D1D5DB',
    400: '#9CA3AF',
    500: '#6B7280',
    600: '#4B5563',
    700: '#374151',
    800: '#1F2937',
    900: '#111827',
  },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const typography = {
  h1: { fontSize: 32, fontWeight: 'bold' },
  h2: { fontSize: 24, fontWeight: 'bold' },
  h3: { fontSize: 20, fontWeight: '600' },
  body: { fontSize: 16 },
  caption: { fontSize: 12 },
};
```

## Step 7: Create API Config

**src/config/env.ts:**

```typescript
export const ENV = {
  // Ganti dengan IP komputer development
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

## Step 8: Run Development

```bash
# Start Expo
npx expo start

# Run di Android (dengan device/emulator connected)
npx expo run:android

# Atau scan QR code dengan Expo Go app
```

---

## Component Migration Mapping

| Next.js | React Native | Package |
|---------|--------------|---------|
| `<div>` | `<View>` | react-native |
| `<span>`, `<p>` | `<Text>` | react-native |
| `<input>` | `<TextInput>` | react-native-paper |
| `<button>` | `<Button>`, `<TouchableOpacity>` | react-native-paper |
| `<img>` | `<Image>` | react-native |
| `next/link` | `navigation.navigate()` | @react-navigation |
| `useRouter` | `useNavigation()` | @react-navigation |
| `className="..."` | `style={styles.xxx}` | StyleSheet |
| `useState`, `useEffect` | SAMA | react |
| `zustand` | SAMA | zustand |
| `react-hook-form` | SAMA | react-hook-form |
| `zod` | SAMA | zod |

---

## Styling Migration

**Next.js (Tailwind):**
```tsx
<div className="p-4 bg-white rounded-lg shadow-md">
  <h1 className="text-2xl font-bold text-gray-900">Title</h1>
  <p className="text-sm text-gray-500 mt-2">Description</p>
</div>
```

**React Native (StyleSheet):**
```tsx
<View style={styles.card}>
  <Text style={styles.title}>Title</Text>
  <Text style={styles.description}>Description</Text>
</View>

const styles = StyleSheet.create({
  card: {
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3, // Android shadow
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#111827',
  },
  description: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 8,
  },
});
```

---

## Backend Updates Required

Tambahkan endpoint baru di Next.js backend:

1. **POST /api/auth/login** - JWT login
2. **GET /api/auth/me** - Get current user from token
3. **POST /api/auth/refresh** - Refresh token

Lihat `REACT_NATIVE_MIGRATION_PLAN.md` untuk detail implementasi.

---

## Testing Workflow

```bash
# 1. Run Next.js backend (tetap jalan)
cd pustaka
npm run dev:https

# 2. Run React Native app
cd sigura-mobile
npx expo start

# 3. Test di device
# - Scan QR code dengan Expo Go
# - Atau run: npx expo run:android
```

---

## Checklist Progress

### Week 1
- [ ] Project setup & dependencies
- [ ] Folder structure created
- [ ] Theme configured
- [ ] Environment configured

### Week 2
- [ ] Auth store & API
- [ ] SQLite database setup
- [ ] Navigation configured
- [ ] Login screen

### Week 3
- [ ] Home screen (Map)
- [ ] Camera screen
- [ ] SLS detection hook

### Week 4
- [ ] Business form
- [ ] Business list
- [ ] Sync functionality

### Week 5
- [ ] Backend JWT endpoints
- [ ] Offline mode testing
- [ ] Bug fixes

### Week 6
- [ ] Performance optimization
- [ ] Build production APK
- [ ] Play Store submission

---

## Troubleshooting

### Maps tidak muncul
```bash
# Pastikan Google Maps API Key sudah di-set di app.json
# Untuk development, enable "Maps SDK for Android" di Google Cloud Console
```

### Camera permission denied
```bash
# Clear app data dan reinstall
npx expo run:android --device
```

### Location tidak akurat
```typescript
// Gunakan accuracy tinggi
const location = await Location.getCurrentPositionAsync({
  accuracy: Location.Accuracy.BestForNavigation,
});
```

### API connection refused
```typescript
// Pastikan:
// 1. Backend running di HTTPS
// 2. IP address benar di env.ts
// 3. Device/emulator bisa akses network
```

---

**Dokumentasi lengkap:** `REACT_NATIVE_MIGRATION_PLAN.md`
