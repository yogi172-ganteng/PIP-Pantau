# PRD — Pantau PIP

## 1. Tujuan
Memantau progres aktivasi rekening, penyaluran, dan penarikan dana Program Indonesia Pintar (PIP) untuk **SMK Maritim Nusantara Kupang** secara realtime dengan pemisahan hak akses per peran dan jejak audit yang tidak dapat diubah.

## 2. Pengguna & Matriks Hak Akses

| Peran | Akses Data Taruna | Akses NISN | Mutasi Data | Manajemen Staf & Audit |
| --- | --- | --- | --- | --- |
| `admin` | Semua kelas | Baca & tulis (`taruna_nisn`) | CRUD penuh, impor CSV, ubah massal, tanggal global dana masuk | Buat akun staf, ubah peran, baca seluruh audit log |
| `wali_kelas` | Hanya `assignedClass` miliknya | Baca (`taruna_nisn` kelas binaan) | Perbarui progres pencairan, dokumen, catatan (master data & NISN dikunci trigger DB) | Tidak bisa kelola staf; baca audit log kelasnya |
| `kepala_smk` | Semua kelas (read-only) | **Dilarang** (tidak di-select & ditolak RLS) | Tidak ada | Baca seluruh audit log |
| `pending` | Tidak ada | Tidak ada | Tidak ada | Menunggu penetapan peran oleh admin (`PendingAccessView`) |

Catatan: tidak ada promosi admin otomatis saat login pertama (`BOOTSTRAPPED_ADMIN_EMAILS = []`). Admin pertama dibuat lewat Supabase Auth + baris `public.users` dengan `role = 'admin'`.

## 3. Alur & Fitur Inti
1. **Autentikasi & Lockout**:
   - Login email/password melalui endpoint server `POST /api/auth/login` (satu-satunya jalur masuk).
   - Cek status kunci via `POST /api/auth/login-status`; 5 percobaan gagal mengunci akun selama 5 menit di tabel `public.loginAttempts`.
   - Pembuatan staf (`kepala_smk` / `wali_kelas`) hanya via `POST /api/auth/create-staff` dengan bearer token admin; akun langsung `email_confirm: true`.
2. **Navigasi Utama** (`NavSection`):
   - **Rekap** (`rekap`): KPI ringkas, alur tahap (klik untuk drill-down ke Data Taruna dengan filter tahap), aging dana tertunda (`> 30 hari` dihitung untuk dana masuk yang belum ditarik), rekap kompetensi keahlian, dan daftar taruna dengan catatan.
   - **Data Taruna** (`taruna`): pencarian & filter (jurusan, kelas, tahap, tahun), aksi massal tahap/hapus, tambah taruna, dan drawer detail responsif.
   - **Audit Log** (`audit`): riwayat perubahan immutable (append-only, tidak bisa diedit/dihapus).
   - **Impor/Ekspor CSV**: berada di sidebar desktop, rail tablet, dan drawer mobile.
3. **Model Data Taruna & 3 Tahap Pencairan**:
   - Jurusan: `Nautika Kapal Penangkapan Ikan`, `Teknika Kapal Niaga`, `Nautika Kapal Niaga`.
   - Tahap berhierarki: `rekeningAktif` → `danaMasuk` → `danaDitarik`.
     - Menyalakan `danaDitarik` memastikan `danaMasuk` dan `rekeningAktif` aktif.
     - Menyalakan `danaMasuk` memastikan `rekeningAktif` aktif.
     - Menyalakan `rekeningAktif` **tidak** otomatis menyalakan `danaMasuk` (sesuai constraint DB: rekening boleh aktif sambil menunggu dana masuk).
     - Mematikan `rekeningAktif` mereset ketiganya ke `false`.
     - Mematikan `danaMasuk` mereset `danaDitarik` ke `false` sambil mempertahankan `rekeningAktif`.
   - Kanal pencairan: `Teller Bank BNI`, `Kartu ATM / Debit SimPel`.
   - Checklist 8 dokumen pendukung (`CHECKLIST_DOCS` di [src/pip/types.ts](../src/pip/types.ts)).
   - Default tahun penyaluran `2026`, nominal default `Rp 1.800.000`, batas nominal `Rp 50.000.000`.
4. **Realtime & Pengalaman Buka Halaman**:
   - Perubahan `taruna`, `auditLogs`, dan `users` dipantau via Supabase Realtime dengan debounce 500 ms.
   - Pengunjung tanpa sesi langsung melihat layar login; pengguna bersesi dengan cache profil langsung melihat kerangka dashboard sambil menyinkronkan profil di belakang layar.

## 4. Non-Goals & Batasan
- Tidak menggunakan Firebase atau login Google OAuth.
- Tidak menggunakan client-side pathname routing (SPA disajikan dari root tanpa rewrite khusus di `vercel.json`).
- Tidak mengimpor langsung format backup JSON lama (`PIPantau_backup_*.json`); konversi ke CSV terlebih dahulu.
