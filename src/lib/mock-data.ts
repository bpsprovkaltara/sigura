// Mock data untuk development tanpa database

export const MOCK_USERS = [
  {
    id: "mock-admin-1",
    email: "admin@bps.go.id",
    password: "$2a$12$8J9YqZQJ5kZqJ5kZqJ5kZu8J9YqZQJ5kZqJ5kZqJ5kZqJ5kZqJ5kZ", // admin123
    name: "Administrator",
    role: "ADMIN" as const,
    phone: "081234567890",
    nip: "198501012009011001",
    isActive: true,
    createdAt: new Date("2024-01-01"),
    updatedAt: new Date("2024-01-01"),
  },
  {
    id: "mock-enum-1",
    email: "enumerator@bps.go.id",
    password: "$2a$12$8J9YqZQJ5kZqJ5kZqJ5kZu8J9YqZQJ5kZqJ5kZqJ5kZqJ5kZqJ5kZ", // enumerator123
    name: "Petugas Lapangan 1",
    role: "ENUMERATOR" as const,
    phone: "082345678901",
    nip: "199001012015011001",
    isActive: true,
    createdAt: new Date("2024-01-15"),
    updatedAt: new Date("2024-01-15"),
  },
  {
    id: "mock-super-1",
    email: "supervisor@bps.go.id",
    password: "$2a$12$8J9YqZQJ5kZqJ5kZqJ5kZu8J9YqZQJ5kZqJ5kZqJ5kZqJ5kZqJ5kZ", // supervisor123
    name: "Supervisor Wilayah",
    role: "SUPERVISOR" as const,
    phone: "083456789012",
    nip: "199501012018011001",
    isActive: true,
    createdAt: new Date("2024-01-10"),
    updatedAt: new Date("2024-01-10"),
  },
];

export const MOCK_BUSINESSES = [
  {
    id: "mock-biz-1",
    name: "Warung Sari Rasa",
    ownerName: "Ibu Sari",
    address: "Jl. Sudirman No. 123, Tanjung Selor",
    category: "I" as const, // Penyediaan Akomodasi dan Makan Minum
    kbli: "56101",
    status: "ACTIVE" as const,
    latitude: 2.8372,
    longitude: 117.3679,
    accuracy: 15.5,
    photoUrl: null,
    photoBlob: null,
    slsCode: "6501010001",
    userId: "mock-enum-1",
    createdAt: new Date("2024-11-01"),
    updatedAt: new Date("2024-11-01"),
    syncedAt: new Date("2024-11-01"),
    user: {
      id: "mock-enum-1",
      name: "Petugas Lapangan 1",
      email: "enumerator@bps.go.id",
    },
  },
  {
    id: "mock-biz-2",
    name: "Toko Elektronik Jaya",
    ownerName: "Bapak Jaya",
    address: "Jl. Pahlawan No. 45, Tanjung Selor",
    category: "G" as const, // Perdagangan Besar dan Eceran
    kbli: "47591",
    status: "ACTIVE" as const,
    latitude: 2.8395,
    longitude: 117.3702,
    accuracy: 12.3,
    photoUrl: null,
    photoBlob: null,
    slsCode: "6501010001",
    userId: "mock-enum-1",
    createdAt: new Date("2024-11-05"),
    updatedAt: new Date("2024-11-05"),
    syncedAt: new Date("2024-11-05"),
    user: {
      id: "mock-enum-1",
      name: "Petugas Lapangan 1",
      email: "enumerator@bps.go.id",
    },
  },
  {
    id: "mock-biz-3",
    name: "Bengkel Motor Sejahtera",
    ownerName: "Pak Sejahtera",
    address: "Jl. Gatot Subroto No. 78, Tanjung Selor",
    category: "G" as const, // Perdagangan (termasuk reparasi)
    kbli: "45201",
    status: "ACTIVE" as const,
    latitude: 2.8410,
    longitude: 117.3650,
    accuracy: 18.7,
    photoUrl: null,
    photoBlob: null,
    slsCode: "6501010002",
    userId: "mock-enum-1",
    createdAt: new Date("2024-11-10"),
    updatedAt: new Date("2024-11-10"),
    syncedAt: new Date("2024-11-10"),
    user: {
      id: "mock-enum-1",
      name: "Petugas Lapangan 1",
      email: "enumerator@bps.go.id",
    },
  },
  {
    id: "mock-biz-4",
    name: "Restoran Nusantara",
    ownerName: "Ibu Nusa",
    address: "Jl. Diponegoro No. 23, Tanjung Selor",
    category: "I" as const, // Penyediaan Akomodasi dan Makan Minum
    kbli: "56102",
    status: "INACTIVE" as const,
    latitude: 2.8350,
    longitude: 117.3720,
    accuracy: 20.1,
    photoUrl: null,
    photoBlob: null,
    slsCode: "6501010001",
    userId: "mock-enum-1",
    createdAt: new Date("2024-11-12"),
    updatedAt: new Date("2024-11-12"),
    syncedAt: new Date("2024-11-12"),
    user: {
      id: "mock-enum-1",
      name: "Petugas Lapangan 1",
      email: "enumerator@bps.go.id",
    },
  },
  {
    id: "mock-biz-5",
    name: "Apotek Sehat Sentosa",
    ownerName: "Apt. Sentosa",
    address: "Jl. Ahmad Yani No. 56, Tanjung Selor",
    category: "G" as const, // Perdagangan Besar dan Eceran
    kbli: "47730",
    status: "ACTIVE" as const,
    latitude: 2.8380,
    longitude: 117.3690,
    accuracy: 10.5,
    photoUrl: null,
    photoBlob: null,
    slsCode: "6501010002",
    userId: "mock-enum-1",
    createdAt: new Date("2024-11-15"),
    updatedAt: new Date("2024-11-15"),
    syncedAt: new Date("2024-11-15"),
    user: {
      id: "mock-enum-1",
      name: "Petugas Lapangan 1",
      email: "enumerator@bps.go.id",
    },
  },
];

export const MOCK_SLS_BOUNDARIES = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: {
        slsCode: "6501010001",
        slsName: "SLS 001 Tanjung Selor Hilir",
        kecamatan: "Tanjung Selor",
        kabupaten: "Bulungan",
        provinsi: "Kalimantan Utara",
      },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [117.360, 2.830],
            [117.375, 2.830],
            [117.375, 2.845],
            [117.360, 2.845],
            [117.360, 2.830],
          ],
        ],
      },
    },
    {
      type: "Feature",
      properties: {
        slsCode: "6501010002",
        slsName: "SLS 002 Tanjung Selor Hulu",
        kecamatan: "Tanjung Selor",
        kabupaten: "Bulungan",
        provinsi: "Kalimantan Utara",
      },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [117.360, 2.835],
            [117.370, 2.835],
            [117.370, 2.848],
            [117.360, 2.848],
            [117.360, 2.835],
          ],
        ],
      },
    },
  ],
};

// Helper untuk verify password (untuk demo, selalu return true untuk password yang benar)
export const DEMO_PASSWORD = "admin123"; // Password yang sama untuk semua user demo
