# SIGURA Migration Documentation

## Dokumentasi Migrasi Next.js → React Native

---

## 📚 Daftar Dokumen

### 1. [REACT_NATIVE_MIGRATION_PLAN.md](./REACT_NATIVE_MIGRATION_PLAN.md)
**Rencana Migrasi Lengkap**

Dokumen utama berisi:
- Architecture overview (current vs target)
- Project structure untuk React Native
- Dependencies mapping
- Phase-by-phase migration plan (6 weeks)
- Code examples untuk setiap komponen utama
- Backend API updates
- Testing checklist
- Deployment guide

### 2. [MIGRATION_QUICK_START.md](./MIGRATION_QUICK_START.md)
**Panduan Cepat Memulai**

Berisi:
- Step-by-step setup project baru
- Install dependencies
- Copy reusable files
- Environment configuration
- Troubleshooting common issues

### 3. [CODE_CONVERSION_GUIDE.md](./CODE_CONVERSION_GUIDE.md)
**Panduan Konversi Kode**

Reference guide untuk:
- JSX element mapping (div → View, etc.)
- Tailwind → StyleSheet conversion
- Form component migration
- Navigation patterns
- Storage migration (IndexedDB → SQLite)
- API call patterns

---

## 📊 Migration Summary

| Aspect | Status | Details |
|--------|--------|---------|
| **Business Logic** | ✅ 90% Reusable | Hooks, stores, validation |
| **Types** | ✅ 100% Reusable | TypeScript interfaces |
| **Backend API** | ✅ 100% Compatible | REST endpoints work as-is |
| **UI Components** | ❌ Rewrite | Different component library |
| **Styling** | ❌ Rewrite | CSS → StyleSheet |
| **Storage** | ⚠️ Migrate | IndexedDB → SQLite |

**Estimated Timeline:** 6-8 weeks

---

## 🗂️ Files to Migrate

### Copy Directly (Minor Edits)
```
src/hooks/useSLSDetection.ts  → 95% reuse
src/store/useMapStore.ts      → 95% reuse
src/lib/mock-data.ts          → 100% reuse
src/types/*.ts                → 100% reuse
Zod schemas                   → 100% reuse
```

### Requires Rewrite
```
src/components/map/Map.tsx
src/components/camera/*
src/components/forms/BusinessForm.tsx
src/components/ui/*
src/lib/db.ts
Authentication
```

---

## 🚀 Getting Started

1. **Read** `REACT_NATIVE_MIGRATION_PLAN.md` for full understanding
2. **Follow** `MIGRATION_QUICK_START.md` to setup project
3. **Reference** `CODE_CONVERSION_GUIDE.md` while coding

---

## 📞 Resources

- [React Native Docs](https://reactnative.dev/)
- [Expo Docs](https://docs.expo.dev/)
- [React Navigation](https://reactnavigation.org/)
- [React Native Maps](https://github.com/react-native-maps/react-native-maps)
- [React Native Paper](https://callstack.github.io/react-native-paper/)

---

*Last Updated: 13 Desember 2025*
