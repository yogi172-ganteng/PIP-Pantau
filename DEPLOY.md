# Pantau PIP — Deploy Supabase + Vercel

## Status
Aplikasi ini memakai **Supabase** (PostgreSQL, Supabase Auth, Realtime) dan
siap dideploy ke Vercel dengan serverless function di `api/auth/`.

Yang sudah terverifikasi: `npm run lint` (`tsc --noEmit`),
`npm run build`, dan 25 unit test (`npm test`).

## 1. Supabase
1. Buat project Supabase baru.
2. SQL Editor → jalankan migrasi secara berurutan:
   - `supabase/migrations/0001_initial_schema.sql` — membuat tabel `users`,
     `taruna`, `auditLogs`, `loginAttempts`, RLS, trigger immutable, realtime,
     dan fungsi lockout.
   - `supabase/migrations/0002_nisn_side_table.sql` — memisahkan kolom `nisn`
     ke tabel `public.taruna_nisn` agar tidak terbaca role `kepala_smk`.
     Jalankan berurutan dengan deploy aplikasi versi terbaru (aplikasi lama
     masih menulis kolom `nisn` ke `taruna`).
   - `supabase/migrations/0003_taruna_nisn_service_role_grant.sql` — memastikan
     privilege `service_role` pada `public.taruna_nisn`.
   - `supabase/migrations/0004_audit_must_fix.sql` — mencabut `SELECT` dari `anon`,
     membuat `pip_login_failure` atomik (`INSERT ... ON CONFLICT`), dan menambah
     RPC transaksional (`pip_create_taruna`, `pip_update_taruna_admin`,
     `pip_import_taruna_batch`). **Wajib dijalankan bersamaan dengan deploy kode
     terbaru.**
   - `supabase/migrations/0005_login_attempts_index.sql` — index aditif pada
     `loginAttempts("lastUpdatedAt" desc)` untuk mempercepat cleanup entri lama.
3. Authentication → Providers → aktifkan **Email**. Login Google sudah dihapus
   dari UI, jadi provider Google tidak perlu dikonfigurasi.
4. Buat admin pertama secara manual (tidak ada daftar bootstrap email otomatis —
   `BOOTSTRAPPED_ADMIN_EMAILS` dan fungsi `pip_is_bootstrapped_admin()` sengaja
   dikosongkan):
   - Authentication → Users → **Add user**, isi email & password, lalu
     **centang Auto Confirm**.
   - SQL Editor → tambahkan baris profil ke tabel `public.users` memakai `id`
     user tersebut dengan `role = 'admin'`, misalnya:
     ```sql
     insert into public.users ("uid", "email", "displayName", "role", "assignedClass", "createdAt", "updatedAt")
     values (
       '<USER_UUID>',
       'admin@sekolah.sch.id',
       'Admin PIP',
       'admin',
       '',
       now()::text,
       now()::text
     );
     ```
   Semua akun staf yang dibuat lewat aplikasi otomatis terverifikasi
   (`email_confirm: true`). Tanpa verifikasi email, aplikasi akan menolak login.

## 2. Environment
Salin `.env.local.example` menjadi `.env.local` dan isi:

```
VITE_SUPABASE_URL=...
VITE_SUPABASE_ANON_KEY=...
SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...
```

`SUPABASE_SERVICE_ROLE_KEY` **hanya** untuk server/Vercel. Jangan pernah
memberi prefix `VITE_` pada kunci itu.

Sumber nilai (Supabase Dashboard → buka project):
- **Project URL** dan **publishable key** (`sb_publishable_...`): tombol **Connect**
  di kanan atas, atau **Project Settings → API Keys**.
- **Secret key** (`sb_secret_...`): **Project Settings → API Keys → Publishable and
  secret API keys**. Kalau belum ada, klik **Create new API Keys**.
- Proyek lama: tab **Legacy API Keys** berisi `anon` dan `service_role` (awalan
  `eyJ...`) — masih bisa dipakai, tapi Supabase menghapusnya akhir 2026.

Pemetaan ke variabel di atas:
```
VITE_SUPABASE_URL         = Project URL
VITE_SUPABASE_ANON_KEY    = publishable key (atau legacy anon)
                            // boleh juga ditulis VITE_SUPABASE_PUBLISHABLE_KEY
SUPABASE_URL              = Project URL (sama)
SUPABASE_SERVICE_ROLE_KEY = secret key (atau legacy service_role)
                            // nama SUPABASE_SECRET_KEY juga diterima server
```
Kalau secret/service_role key pernah masuk repo atau frontend, rotasi di halaman
**API Keys** — jangan cukup menghapusnya dari kode.

Di Vercel: Project → Settings → Environment Variables, isi keempat nilai di atas.

## 3. Vercel
```
npm i -g vercel
vercel link
vercel env pull .env.local
vercel --prod
```

`vercel.json` mengatur `buildCommand` (`npm run build`) dan `outputDirectory`
(`dist`). Tidak ada SPA rewrite karena aplikasi tidak memakai routing berbasis
path. Tiga endpoint serverless ada di `api/auth/`:
- `login-status` — baca status kunci login.
- `login` — satu-satunya jalur masuk; server memeriksa sandi dan mencatat kegagalan.
- `create-staff` — membuat akun staf oleh admin.

## 4. Data
Backup lama (`PIPantau_backup_*.json`) memakai format berbeda (`status` angka,
kelas `X TKJ 1`, `docs` objek), jadi belum bisa diimpor langsung ke tabel
`taruna`. Konversi dulu ke CSV sesuai format impor di `src/pip/csv.ts` dan
`src/pip/types.ts`, lalu impor lewat menu Impor CSV di sidebar.

## 5. Uji setelah deploy
- [ ] Login email/password berhasil, session tersimpan setelah refresh.
- [ ] Admin bisa membuat akun wali kelas & kepala sekolah; wali hanya melihat kelasnya.
- [ ] Kepala sekolah hanya bisa baca dan tidak bisa mengakses `taruna_nisn`.
- [ ] Ubah satu taruna → tampilan lain ikut berubah (realtime).
- [ ] 5 kali password salah → akun terkunci 5 menit, tetap terkunci meski
      serverless function berpindah instance (bukti lockout tersimpan di DB).
- [ ] Audit log tidak bisa diubah/dihapus.
