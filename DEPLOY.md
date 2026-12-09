# Pantau PIP — Deploy Supabase + Vercel

## Status
Kode di folder ini sudah dimigrasikan dari Firebase ke Supabase. Folder asli
(`AppData\Local\Temp\opencode\PIP-Pantau-check`) sengaja **tidak disentuh** dan
masih berjalan di `http://localhost:3000` sebagai baseline.

Yang sudah terverifikasi: `npm run lint`, `npm run build`, 10 unit test, UI lokal
di `http://localhost:3001`, dan sintaks SQL migration (61 statement).

## 1. Supabase
1. Buat project Supabase baru.
2. SQL Editor → jalankan seluruh isi `supabase/migrations/0001_initial_schema.sql`.
   Ini membuat tabel `users`, `taruna`, `auditLogs`, `loginAttempts`, RLS,
   trigger immutable, realtime, dan fungsi lockout.
3. Authentication → Providers → aktifkan **Email**. Tombol Google sudah dihapus
   dari UI, jadi provider Google tidak perlu dikonfigurasi.
4. Buat admin pertama: Authentication → Users → **Add user**, pakai salah satu
   email bootstrap (`yogirananto@gmail.com` atau `yogi172@admin.smk.belajar.id`),
   isi password, lalu **centang Auto Confirm**. Semua akun yang dibuat lewat
   aplikasi juga otomatis terverifikasi (`email_confirm: true`), jadi tidak perlu
   klik tautan email. Tanpa verifikasi, aplikasi akan menolak login.
5. Login pertama di aplikasi: karena email termasuk daftar bootstrap, profil
   dibuat otomatis dengan `role = admin`. Email lain akan menjadi `pending`
   sampai diubah admin.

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
- Tutorial lama menyebut **Settings → API → Project API keys**; di dashboard
  sekarang menu dananya **Settings → API Keys**.

Pemetaan ke variabel di atas:
```
VITE_SUPABASE_URL        = Project URL
VITE_SUPABASE_ANON_KEY   = publishable key (atau legacy anon)
                           // boleh juga ditulis VITE_SUPABASE_PUBLISHABLE_KEY
                           // sesuai hasil copy dari dialog Connect (framework React)
SUPABASE_URL             = Project URL (sama)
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

`vercel.json` sudah mengatur `vite build` → `dist` dan SPA rewrite.
Tiga endpoint ada di `api/auth/`:
`login-status` (baca status kunci), `login` (satu-satunya jalur masuk;
server yang memeriksa sandi dan mencatat kegagalan), `create-staff`.

## 4. Data
Backup lama (`PIPantau_backup_*.json`) memakai format berbeda (`status` angka,
kelas `X TKJ 1`, `docs` objek), jadi belum bisa diimpor langsung ke tabel
`taruna`. Konversi dulu ke CSV dengan kolom sesuai `src/pip/types.ts`, lalu
import lewat Supabase Table Editor.

## 5. Uji setelah deploy
- [ ] Login email berhasil, session tersimpan.
- [ ] Login Google kembali ke halaman utama (bukan loop).
- [ ] Admin bisa membuat akun wali kelas; wali hanya melihat kelasnya.
- [ ] Kepala sekolah hanya bisa baca.
- [ ] Ubah satu taruna → tabel lain ikut berubah (realtime).
- [ ] 5 kali password salah → tombol terkunci 5 menit, tetap terkunci setelah
      serverless function berpindah instance (bukti lockout tersimpan di DB).
- [ ] Audit log tidak bisa diubah/dihapus.
