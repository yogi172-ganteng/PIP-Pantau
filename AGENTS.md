# AGENTS.md — Pantau PIP

Aplikasi pemantauan penyaluran PIP SMK Maritim Nusantara Kupang berbasis **Supabase** (PostgreSQL, Auth, Realtime) + React 19 + Vite 8 + Express / Vercel Functions (`api/auth/`).

## Context Pointers
- Perubahan fitur, peran pengguna, atau aturan bisnis → baca [docs/PRD.md](docs/PRD.md).
- Menyentuh auth, profil, RLS, migrasi SQL, NISN, tahap pencairan, CSV, atau UI tabel/drawer → baca [docs/GUARDS.md](docs/GUARDS.md).
- Menentukan prioritas perbaikan, lanjutan bug, atau audit → baca [docs/PROGRESS.md](docs/PROGRESS.md).
- Deploy, environment variable, migrasi awal, atau akun admin pertama → baca [DEPLOY.md](DEPLOY.md).

## Hard Guards
- Gunakan Supabase sebagai satu-satunya backend; simpan `SUPABASE_SERVICE_ROLE_KEY` / `SUPABASE_SECRET_KEY` hanya di server/Vercel (tanpa prefix `VITE_`).
- Jaga isolasi NISN: kolom `nisn` tinggal di `public.taruna_nisn`, disembunyikan dari `kepala_smk` baik di RLS, query [usePipData.ts](src/hooks/usePipData.ts), maupun pencarian (`matchesTarunaSearch`).
- Pertahankan daftar `BOOTSTRAPPED_ADMIN_EMAILS` kosong (`[]`) dan `pip_is_bootstrapped_admin()` selalu `false`.
- Jalankan query data dan Realtime hanya setelah sesi Supabase terkonfirmasi (`authUser` ada); abaikan `TOKEN_REFRESHED` untuk `user.id` yang sama agar layar tidak berkedip atau reconnect berulang.
- Perhatikan line ending file: beberapa file TSX memakai CRLF; pertahankan EOL asli saat mengedit.

## Verification
Sebelum menutup perubahan kode:
1. `npm run lint` (menjalankan `tsc --noEmit`; ESLint dihapus karena `typescript-eslint` belum mendukung TypeScript 7 — lihat [docs/GUARDS.md](docs/GUARDS.md)).
2. `npm test` (unit test domain, lockout, dan auth helper).
3. `npm run build` (jika menyentuh frontend/bundling; pastikan tidak ada regresi bundle).

## Docs Maintenance
Saat mengubah kontrak data, migrasi, aturan tahap, alur auth, atau menyelesaikan item backlog, perbarui bagian terkait di `docs/GUARDS.md` dan `docs/PROGRESS.md` dalam perubahan yang sama.
