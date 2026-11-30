# Handoff Teknis — Pantau PIP SimPel BNI

Dokumen ini merangkum kondisi terkini aplikasi **Pantau PIP SimPel BNI** agar developer atau AI pada sesi berikutnya dapat langsung melanjutkan pengembangan tanpa kehilangan konteks arsitektur, aturan keamanan, maupun keputusan produk yang sudah diterapkan.

---

## 1. Ringkasan Proyek & Stack

- **Tujuan Aplikasi**: Pemantauan penyaluran dana Program Indonesia Pintar (PIP) Tabungan SimPel BNI untuk Taruna SMK pada 3 status utama: aktivasi rekening, dana masuk rekening, dan penarikan dana.
- **Frontend**: React 19, TypeScript, Vite 6 (`vite.config.ts`), Tailwind CSS v4 (`@tailwindcss/vite`), Recharts, Lucide React.
- **Backend / Dev Server**: Node HTTP server (`server.ts` -> `server/index.ts`) menggunakan `tsx`, menjalankan endpoint `/api/*` sekaligus melayani Vite middleware / static build.
- **Database & Auth**: Firebase Authentication (Google + Email/Password) & Cloud Firestore.

---

## 2. Konfigurasi Firebase & Lingkungan

| Item | Nilai / Keterangan |
| :--- | :--- |
| **Firebase Project ID** | `skillful-filament-1cxst` (`firebase-applet-config.json`) |
| **Firestore Database ID** | `ai-studio-pantaupipsimpelb-76c8df59-f327-4be0-ba4b-ff1abf4ba433` |
| **Admin Awal (*Bootstrapped*)** | `yogirananto@gmail.com` (wajib login Google terverifikasi) |
| **Koneksi Firestore** | Harus selalu menyertakan `firebaseConfig.firestoreDatabaseId` pada `getFirestore(app, ...)` di `src/firebase.ts` |

> **Prasyarat Manual di Firebase Console**: Penyedia **Email/Password** di `Authentication > Sign-in method` harus diaktifkan secara manual pada proyek `skillful-filament-1cxst` agar fitur pembuatan akun staf dan login staf tidak mengembalikan error `auth/operation-not-allowed`.

---

## 3. Arsitektur Autentikasi, RBAC & Penguncian Login

```
Login (src/components/AuthGate.tsx)
 ├─ Email & Password ──▶ POST /api/auth/login-status (cek kunci)
 │                        └─ Gagal ─▶ POST /api/auth/login-failure (5x salah -> HTTP 423, kunci 5 menit)
 │                        └─ Sukses ─▶ POST /api/auth/login-success (verifikasi Bearer ID token, reset counter)
 └─ Akun Google ───────▶ signInWithPopup (khusus Admin awal / akun Google terverifikasi)
```

### Pembagian Peran (`UserRole` di `src/pip/types.ts` & `firestore.rules`)

1. **`admin`** (Admin Sekolah / Operator PIP — wajib `email_verified == true`):
   - Akses penuh CRUD data Taruna (satuan, impor CSV, pembaruan kolektif, hapus satuan/terpilih).
   - Mengelola peran staf di `UsersManagementModal` dan membuat akun **Kepala Sekolah** (`kepala_smk`) atau **Wali Kelas** (`wali_kelas`) dengan email valid bebas dan password min. 6 karakter.
   - Pembuatan akun staf memakai *secondary Firebase App* bernama `'staff-creator'` (`createStaffAuthAccount` di `src/firebase.ts`) lalu langsung `signOut(secondaryAuth)` agar sesi Admin tidak terputus.
2. **`kepala_smk`** (Kepala Sekolah — **Hanya Baca Detail**):
   - Hanya dapat membaca ringkasan KPI, grafik, tabel, rekap kelas, riwayat audit, dan ekspor CSV.
   - Tidak memiliki kotak centang pilih baris, tombol pembaruan kolektif, maupun aksi ubah/simpan/hapus. `TarunaDetailDrawer` merender tampilan baca murni tanpa input/textarea/tombol ubah, dan `App.tsx` serta `firestore.rules` menolak seluruh mutasi dari peran ini.
3. **`wali_kelas`** (Wali Kelas — Terbatas 1 Kelas Binaan):
   - Hanya bisa membaca dan memperbarui status rekening/dana/penarikan/berkas/catatan untuk Taruna dengan `kelas == profile.assignedClass`. Tidak dapat mengubah identitas inti (`nama`, `nisn`, `kelas`, `jurusan`, `nominal`) atau menghapus Taruna.
4. **`pending`**:
   - Akun Google baru non-Admin masuk ke status tunggu hingga Admin menetapkan perannya.

### Endpoint Pengunci Login (`server/index.ts`)

- `POST /api/auth/login-status`: Mengembalikan status kunci (`423` + `remainingSeconds` jika terkunci, `200` jika bebas).
- `POST /api/auth/login-failure`: Mencatat kegagalan beruntun di `loginAttemptStore` (*in-memory* berbatas `10.000` entri); kegagalan ke-5 mengunci email tersebut selama `300 detik` (5 menit).
- `POST /api/auth/login-success`: Memverifikasi token lewat `firebase-admin/auth` (`verifyIdToken(token)` tanpa butuh IAM) lalu menghapus catatan kegagalan untuk email terkait.

---

## 4. Skema Firestore & Invarian Data

Definisi sumber kebenaran ada di `firebase-blueprint.json`, disinkronkan ke `src/pip/schema.ts` dan `firestore.rules`:

- **`/users/{uid}`**: `uid`, `email`, `displayName`, `role`, `assignedClass`, `createdAt`, `updatedAt`.
  - Pembuatan profil hanya boleh oleh pengguna terverifikasi (untuk `admin` awal / `pending`), atau oleh `admin` untuk membuat profil staf `kepala_smk` / `wali_kelas`.
- **`/taruna/{tarunaId}`**: `nama`, `nisn` (10 digit), `kelas`, `waliKelas`, `jurusan`, `tahap` (Tahun Penyaluran, default `2026`), `semesterType`, `nominal`, `rekeningAktif`, `noRekening`, `tanggalAktivasi`, `danaMasuk`, `noSk`, `tanggalDanaMasuk`, `danaDitarik`, `tanggalTarik`, `kanalPencairan`, `checkedDocs`, `catatan`, `updatedByUid`, `updatedByName`, `createdAt`, `updatedAt`.
  - **Invarian Wajib**: `danaDitarik == true` mewajibkan `danaMasuk == true`; `danaMasuk == true` mewajibkan `rekeningAktif == true`.
- **`/auditLogs/{logId}`**: Hanya *create* oleh `admin` atau `wali_kelas` (sesuai kelasnya); `update` dan `delete` selalu ditolak (`false`).

---

## 5. Fitur UI & Ketentuan Domain yang Sudah Diterapkan

- **Halaman Login (`src/components/AuthGate.tsx`)**: Judul **`Pantau PIP`**, subjudul **`Selamat Datang`**, form Email & Password dengan timer hitung mundur kunci 5 menit (`MM:SS`), serta tombol login Google. Daftar peran di footer login sudah dihapus.
- **Ringkasan & Grafik (`src/components/TarunaKpiAndFlow.tsx`, `RekeningStatusChart.tsx`, `JurusanDistributionChart.tsx`)**:
  - Judul utama **`Rekap`** dan label KPI **`Taruna Terdata`** serta **`Status Rekening`**.
  - **Grafik Donat (Recharts)**: Perbandingan `Sudah Aktif` vs `Belum Aktif`.
  - **Grafik Batang Horizontal (Recharts)**: Distribusi Taruna pada 3 kompetensi keahlian (*Nautika Kapal Penangkapan Ikan*, *Teknika Kapal Niaga*, *Nautika Kapal Niaga*).
- **Tabel Taruna (`src/components/TarunaTableSection.tsx`)**:
  - Kolom **`Nama Taruna`** dan **`Kelas`** dipisah (menampilkan `Wali: <waliKelas>` jika ada).
  - **NISN disembunyikan** dari tampilan tabel, placeholder pencarian, pencocokan search tabel, dan header drawer detail (tetap disimpan di skema, form tambah, dan ekspor/impor CSV).
  - **Paginasi**: Pilihan `10 / 25 / 50 / 100` baris per halaman beserta tombol nomor halaman & Sebelumnya/Berikutnya.
  - Tidak ada istilah `Tahap nominasi`, `SK Nominasi`, atau `SK Pemberian` pada teks UI.
- **Form Tambah Taruna (`src/components/TarunaModals.tsx`)**: Dropdown `Kompetensi Keahlian` berisi 3 jurusan maritim di atas, field `Nama Wali Kelas`, dan `Tahun Penyaluran` (default `2026`).
- **Tanpa Data Dummy**: Seed data dummy telah dihapus; `App.tsx` masih menjalankan pembersihan satu kali untuk `LEGACY_DUMMY_DOC_IDS` saat Admin masuk.

---

## 6. Build, Lint & Catatan Teknis

- **Perintah Verifikasi**:
  ```bash
  npm run build   # tsc --noEmit && vite build
  npm run lint    # eslint . (termasuk validasi keamanan firestore.rules)
  ```
- **Deploy Aturan Firestore**: Gunakan RPC `fax.DeployRules` setiap kali `firestore.rules` berubah.
- **Konfigurasi `vite.config.ts`**:
  - Sengaja **tidak** memasang `@vitejs/plugin-react` karena konflik dengan Vite 6 di lingkungan ini (`tsconfig.json` / esbuild menangani JSX).
  - `build.rollupOptions.onwarn` menyaring peringatan `MODULE_LEVEL_DIRECTIVE` untuk `"use client"` dari `lucide-react` agar build bersih.
- **Catatan Server**: Endpoint `/api/auth/login-*` menyimpan status kunci di memori proses Node (`loginAttemptStore`), sehingga akan tereset jika server di-restart.

---

## 7. Pekerjaan Terbuka / Keputusan Tertunda

1. **Fitur Ganti Sandi Staf oleh Admin (Belum Diubah)**:
   - User sempat menanyakan fitur ganti sandi staf yang lupa password, termasuk menanyakan implikasi paket **Spark**, namun meminta agar **belum ada yang diubah dulu**.
   - **Batasan Penting**:
     - Mengubah sandi user Firebase Auth lain secara langsung (`adminAuth.updateUser(uid, { password })`) membutuhkan peran IAM `roles/firebaseauth.admin` di proyek milik sendiri (berlaku baik di paket Spark milik sendiri maupun Blaze; tidak tersedia pada proyek *Starter Tier* yang dikelola Google tanpa IAM).
     - Jika tetap tanpa Admin SDK / tanpa IAM, opsi yang tersedia hanyalah mengirim tautan reset via `sendPasswordResetEmail` (hanya efektif jika email staf adalah kotak masuk email aktif).
   - Sebelum mengimplementasikan fitur ini di sesi berikutnya, konfirmasikan pilihan user terlebih dahulu (apakah memiliki akses IAM di proyek `skillful-filament-1cxst` atau memilih kirim email reset sandi).
