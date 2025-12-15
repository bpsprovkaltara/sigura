# SIGURA Code Conversion Guide

## Panduan Konversi Kode Next.js → React Native

---

## 1. JSX Elements

### Container Elements

**Next.js:**
```tsx
<div className="container">
  <section className="content">
    <article>...</article>
  </section>
</div>
```

**React Native:**
```tsx
import { View } from 'react-native';

<View style={styles.container}>
  <View style={styles.content}>
    <View>{/* article content */}</View>
  </View>
</View>
```

### Text Elements

**Next.js:**
```tsx
<h1>Heading</h1>
<p>Paragraph text</p>
<span>Inline text</span>
<label>Form label</label>
```

**React Native:**
```tsx
import { Text } from 'react-native';

<Text style={styles.h1}>Heading</Text>
<Text style={styles.p}>Paragraph text</Text>
<Text style={styles.span}>Inline text</Text>
<Text style={styles.label}>Form label</Text>
```

### Images

**Next.js:**
```tsx
import Image from 'next/image';

<Image
  src="/logo.png"
  alt="Logo"
  width={100}
  height={100}
/>

// atau
<img src={photoUrl} alt="Photo" className="w-full h-48 object-cover" />
```

**React Native:**
```tsx
import { Image } from 'react-native';

// Local image
<Image
  source={require('@/assets/images/logo.png')}
  style={{ width: 100, height: 100 }}
  resizeMode="contain"
/>

// Remote image
<Image
  source={{ uri: photoUrl }}
  style={styles.photo}
  resizeMode="cover"
/>

const styles = StyleSheet.create({
  photo: {
    width: '100%',
    height: 192,
  },
});
```

---

## 2. Styling

### Tailwind → StyleSheet Mapping

| Tailwind | StyleSheet |
|----------|------------|
| `p-4` | `padding: 16` |
| `px-4` | `paddingHorizontal: 16` |
| `py-4` | `paddingVertical: 16` |
| `pt-4` | `paddingTop: 16` |
| `m-4` | `margin: 16` |
| `mx-auto` | `alignSelf: 'center'` |
| `w-full` | `width: '100%'` |
| `h-screen` | `flex: 1` |
| `flex` | `display: 'flex'` (default) |
| `flex-row` | `flexDirection: 'row'` |
| `flex-col` | `flexDirection: 'column'` (default) |
| `items-center` | `alignItems: 'center'` |
| `justify-center` | `justifyContent: 'center'` |
| `justify-between` | `justifyContent: 'space-between'` |
| `gap-4` | `gap: 16` |
| `rounded-lg` | `borderRadius: 8` |
| `rounded-full` | `borderRadius: 9999` |
| `bg-white` | `backgroundColor: '#FFFFFF'` |
| `bg-gray-100` | `backgroundColor: '#F3F4F6'` |
| `text-gray-900` | `color: '#111827'` |
| `text-sm` | `fontSize: 14` |
| `text-lg` | `fontSize: 18` |
| `text-2xl` | `fontSize: 24` |
| `font-bold` | `fontWeight: 'bold'` |
| `font-medium` | `fontWeight: '500'` |
| `text-center` | `textAlign: 'center'` |
| `shadow-md` | See shadow example below |
| `border` | `borderWidth: 1` |
| `border-gray-200` | `borderColor: '#E5E7EB'` |
| `overflow-hidden` | `overflow: 'hidden'` |
| `absolute` | `position: 'absolute'` |
| `inset-0` | `top: 0, right: 0, bottom: 0, left: 0` |
| `z-10` | `zIndex: 10` |

### Shadow Example

**Tailwind:**
```tsx
<div className="shadow-md">...</div>
```

**React Native:**
```tsx
<View style={styles.card}>...</View>

const styles = StyleSheet.create({
  card: {
    // iOS shadow
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    // Android shadow
    elevation: 3,
  },
});
```

### Complete Card Example

**Next.js:**
```tsx
<div className="bg-white rounded-xl shadow-lg p-4 mx-4 my-2">
  <h3 className="text-lg font-bold text-gray-900">Card Title</h3>
  <p className="text-sm text-gray-500 mt-2">Card description here</p>
  <div className="flex justify-between items-center mt-4">
    <span className="text-xs text-gray-400">Info</span>
    <button className="bg-blue-500 text-white px-4 py-2 rounded-lg">
      Action
    </button>
  </div>
</div>
```

**React Native:**
```tsx
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

<View style={styles.card}>
  <Text style={styles.title}>Card Title</Text>
  <Text style={styles.description}>Card description here</Text>
  <View style={styles.footer}>
    <Text style={styles.info}>Info</Text>
    <TouchableOpacity style={styles.button}>
      <Text style={styles.buttonText}>Action</Text>
    </TouchableOpacity>
  </View>
</View>

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#111827',
  },
  description: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 8,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
  },
  info: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  button: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
});
```

---

## 3. Form Components

### Input Field

**Next.js (shadcn/ui):**
```tsx
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

<div>
  <Label htmlFor="name">Nama Usaha</Label>
  <Input
    id="name"
    placeholder="Masukkan nama usaha"
    value={value}
    onChange={(e) => onChange(e.target.value)}
  />
</div>
```

**React Native (react-native-paper):**
```tsx
import { TextInput } from 'react-native-paper';

<TextInput
  label="Nama Usaha"
  placeholder="Masukkan nama usaha"
  value={value}
  onChangeText={onChange}
  mode="outlined"
/>
```

### Select/Dropdown

**Next.js (shadcn/ui):**
```tsx
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

<Select value={value} onValueChange={onChange}>
  <SelectTrigger>
    <SelectValue placeholder="Pilih kategori" />
  </SelectTrigger>
  <SelectContent>
    <SelectItem value="UMK">UMK</SelectItem>
    <SelectItem value="UMB">UMB</SelectItem>
  </SelectContent>
</Select>
```

**React Native:**
```tsx
import { Picker } from '@react-native-picker/picker';

<View style={styles.pickerContainer}>
  <Text style={styles.label}>Kategori</Text>
  <Picker
    selectedValue={value}
    onValueChange={onChange}
    style={styles.picker}
  >
    <Picker.Item label="Pilih kategori" value="" />
    <Picker.Item label="UMK" value="UMK" />
    <Picker.Item label="UMB" value="UMB" />
  </Picker>
</View>

// Atau dengan react-native-paper
import { Menu, Button } from 'react-native-paper';

const [visible, setVisible] = useState(false);

<Menu
  visible={visible}
  onDismiss={() => setVisible(false)}
  anchor={
    <Button onPress={() => setVisible(true)}>
      {value || 'Pilih kategori'}
    </Button>
  }
>
  <Menu.Item onPress={() => { onChange('UMK'); setVisible(false); }} title="UMK" />
  <Menu.Item onPress={() => { onChange('UMB'); setVisible(false); }} title="UMB" />
</Menu>
```

### Button

**Next.js:**
```tsx
import { Button } from '@/components/ui/button';

<Button
  onClick={handleSubmit}
  disabled={isLoading}
  variant="default"
>
  {isLoading ? 'Menyimpan...' : 'Simpan'}
</Button>
```

**React Native:**
```tsx
import { Button, ActivityIndicator } from 'react-native-paper';

<Button
  mode="contained"
  onPress={handleSubmit}
  disabled={isLoading}
  loading={isLoading}
>
  {isLoading ? 'Menyimpan...' : 'Simpan'}
</Button>

// Atau custom button
import { TouchableOpacity, Text, ActivityIndicator } from 'react-native';

<TouchableOpacity
  onPress={handleSubmit}
  disabled={isLoading}
  style={[styles.button, isLoading && styles.buttonDisabled]}
>
  {isLoading ? (
    <ActivityIndicator color="#FFFFFF" />
  ) : (
    <Text style={styles.buttonText}>Simpan</Text>
  )}
</TouchableOpacity>
```

---

## 4. React Hook Form Integration

### Form Setup (SAMA untuk keduanya)

```tsx
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

// Schema (100% SAMA)
const businessSchema = z.object({
  name: z.string().min(1, 'Nama usaha wajib diisi'),
  ownerName: z.string().min(1, 'Nama pemilik wajib diisi'),
  address: z.string().min(1, 'Alamat wajib diisi'),
  category: z.enum(['UMK', 'UMB']).optional(),
  phone: z.string().optional(),
});

type BusinessForm = z.infer<typeof businessSchema>;
```

### Form Component

**Next.js:**
```tsx
const { control, handleSubmit, formState: { errors } } = useForm<BusinessForm>({
  resolver: zodResolver(businessSchema),
});

<form onSubmit={handleSubmit(onSubmit)}>
  <Controller
    control={control}
    name="name"
    render={({ field }) => (
      <div>
        <Label>Nama Usaha</Label>
        <Input {...field} />
        {errors.name && <span className="text-red-500">{errors.name.message}</span>}
      </div>
    )}
  />
  <Button type="submit">Simpan</Button>
</form>
```

**React Native:**
```tsx
const { control, handleSubmit, formState: { errors } } = useForm<BusinessForm>({
  resolver: zodResolver(businessSchema),
});

<View>
  <Controller
    control={control}
    name="name"
    render={({ field: { onChange, onBlur, value } }) => (
      <View>
        <TextInput
          label="Nama Usaha"
          value={value}
          onChangeText={onChange}
          onBlur={onBlur}
          error={!!errors.name}
          mode="outlined"
        />
        {errors.name && (
          <HelperText type="error">{errors.name.message}</HelperText>
        )}
      </View>
    )}
  />
  <Button mode="contained" onPress={handleSubmit(onSubmit)}>
    Simpan
  </Button>
</View>
```

---

## 5. Navigation

### Link/Router

**Next.js:**
```tsx
import Link from 'next/link';
import { useRouter } from 'next/navigation';

// Link
<Link href="/businesses">Lihat Semua</Link>

// Programmatic
const router = useRouter();
router.push('/businesses');
router.push(`/businesses/${id}`);
router.back();
```

**React Native:**
```tsx
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const navigation = useNavigation<NavigationProp>();

// Navigate
navigation.navigate('Businesses');
navigation.navigate('BusinessDetail', { businessId: id });
navigation.goBack();

// Link as TouchableOpacity
<TouchableOpacity onPress={() => navigation.navigate('Businesses')}>
  <Text>Lihat Semua</Text>
</TouchableOpacity>
```

---

## 6. Lists & FlatList

**Next.js:**
```tsx
<div className="space-y-4">
  {businesses.map((business) => (
    <BusinessCard key={business.id} business={business} />
  ))}
</div>
```

**React Native:**
```tsx
import { FlatList } from 'react-native';

<FlatList
  data={businesses}
  keyExtractor={(item) => item.id}
  renderItem={({ item }) => <BusinessCard business={item} />}
  contentContainerStyle={{ padding: 16, gap: 16 }}
  ItemSeparatorComponent={() => <View style={{ height: 16 }} />}
  ListEmptyComponent={<Text>Tidak ada data</Text>}
  refreshControl={
    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
  }
/>
```

---

## 7. Modal/Dialog

**Next.js (shadcn/ui):**
```tsx
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

<Dialog open={isOpen} onOpenChange={setIsOpen}>
  <DialogContent>
    <DialogHeader>
      <DialogTitle>Edit Usaha</DialogTitle>
    </DialogHeader>
    <BusinessForm business={business} />
  </DialogContent>
</Dialog>
```

**React Native:**
```tsx
import Modal from 'react-native-modal';

<Modal
  isVisible={isOpen}
  onBackdropPress={() => setIsOpen(false)}
  onSwipeComplete={() => setIsOpen(false)}
  swipeDirection="down"
  style={styles.modal}
>
  <View style={styles.modalContent}>
    <View style={styles.modalHeader}>
      <Text style={styles.modalTitle}>Edit Usaha</Text>
      <TouchableOpacity onPress={() => setIsOpen(false)}>
        <X size={24} color="#000" />
      </TouchableOpacity>
    </View>
    <BusinessForm business={business} />
  </View>
</Modal>

const styles = StyleSheet.create({
  modal: {
    justifyContent: 'flex-end',
    margin: 0,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
});
```

---

## 8. Toast/Notifications

**Next.js (Sonner):**
```tsx
import { toast } from 'sonner';

toast.success('Data berhasil disimpan');
toast.error('Gagal menyimpan data');
toast.loading('Menyimpan...');
```

**React Native:**
```tsx
import Toast from 'react-native-toast-message';

Toast.show({
  type: 'success',
  text1: 'Berhasil',
  text2: 'Data berhasil disimpan',
});

Toast.show({
  type: 'error',
  text1: 'Gagal',
  text2: 'Gagal menyimpan data',
});

// Di App.tsx, tambahkan:
import Toast from 'react-native-toast-message';

export default function App() {
  return (
    <>
      <NavigationContainer>...</NavigationContainer>
      <Toast />
    </>
  );
}
```

---

## 9. Icons

**Next.js (Lucide):**
```tsx
import { MapPin, Camera, Plus } from 'lucide-react';

<MapPin className="w-4 h-4 text-gray-500" />
<Camera size={24} color="#000" />
<Plus className="h-6 w-6" />
```

**React Native (Lucide):**
```tsx
import { MapPin, Camera, Plus } from 'lucide-react-native';

<MapPin size={16} color="#6B7280" />
<Camera size={24} color="#000000" />
<Plus size={24} color="#FFFFFF" />
```

---

## 10. Conditional Rendering

**Next.js:**
```tsx
{isLoading && <Spinner />}

{data ? (
  <DataView data={data} />
) : (
  <EmptyState />
)}

<div className={cn(
  "base-class",
  isActive && "active-class",
  isError && "error-class"
)}>
```

**React Native:**
```tsx
{isLoading && <ActivityIndicator />}

{data ? (
  <DataView data={data} />
) : (
  <EmptyState />
)}

<View style={[
  styles.base,
  isActive && styles.active,
  isError && styles.error,
]}>
```

---

## 11. API Calls

### Fetch (SAMA pattern)

**Next.js:**
```tsx
const response = await fetch('/api/businesses', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(data),
});
const result = await response.json();
```

**React Native:**
```tsx
// Sama pattern, hanya URL berbeda
const response = await fetch(`${ENV.API_BASE_URL}/businesses`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`, // Tambahkan auth
  },
  body: JSON.stringify(data),
});
const result = await response.json();

// Atau dengan axios
import axios from 'axios';

const response = await axios.post(`${ENV.API_BASE_URL}/businesses`, data);
const result = response.data;
```

---

## 12. Storage

### Local Storage → AsyncStorage

**Next.js (localStorage):**
```tsx
// Save
localStorage.setItem('key', JSON.stringify(data));

// Load
const data = JSON.parse(localStorage.getItem('key') || '{}');

// Remove
localStorage.removeItem('key');
```

**React Native (AsyncStorage):**
```tsx
import AsyncStorage from '@react-native-async-storage/async-storage';

// Save
await AsyncStorage.setItem('key', JSON.stringify(data));

// Load
const raw = await AsyncStorage.getItem('key');
const data = raw ? JSON.parse(raw) : {};

// Remove
await AsyncStorage.removeItem('key');
```

### IndexedDB → SQLite

**Next.js (Dexie/IndexedDB):**
```tsx
import { db } from '@/lib/db';

// Add
await db.businesses.add(business);

// Query
const unsynced = await db.businesses
  .where('isSynced')
  .equals(false)
  .toArray();

// Update
await db.businesses.update(id, { isSynced: true });

// Delete
await db.businesses.delete(id);
```

**React Native (SQLite):**
```tsx
import { db } from '@/services/database';

// Add
db.transaction((tx) => {
  tx.executeSql(
    'INSERT INTO businesses (...) VALUES (...)',
    [values],
    (_, result) => console.log('Inserted:', result.insertId)
  );
});

// Query
db.transaction((tx) => {
  tx.executeSql(
    'SELECT * FROM businesses WHERE isSynced = ?',
    [0],
    (_, { rows }) => {
      const businesses = rows._array;
    }
  );
});

// Update
db.transaction((tx) => {
  tx.executeSql(
    'UPDATE businesses SET isSynced = ? WHERE id = ?',
    [1, id]
  );
});

// Delete
db.transaction((tx) => {
  tx.executeSql('DELETE FROM businesses WHERE id = ?', [id]);
});
```

---

## Summary Checklist

Saat mengkonversi komponen:

- [ ] Ganti `<div>` → `<View>`
- [ ] Ganti semua text elements → `<Text>`
- [ ] Convert className → StyleSheet
- [ ] Update `onClick` → `onPress`
- [ ] Update `onChange` → `onChangeText`
- [ ] Replace Link/router → navigation
- [ ] Update fetch URL ke full URL dengan auth header
- [ ] Replace localStorage → AsyncStorage
- [ ] Replace IndexedDB → SQLite
- [ ] Test di Android device/emulator

---

**Referensi Lengkap:** `REACT_NATIVE_MIGRATION_PLAN.md`
