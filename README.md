# Pantau PIP — SMK Maritim Nusantara Kupang

Aplikasi web pemantauan aktivasi rekening, penyaluran, dan penarikan dana Program Indonesia Pintar (PIP) berbasis **Supabase** (PostgreSQL, Auth, Realtime), React 19, Vite 8, Tailwind CSS 4, dan Express / Vercel Functions (`api/auth/`).

## Menjalankan Lokal

```bash
npm install
cp .env.example .env.local   # isi URL dan key Supabase
npm run dev                  # http://localhost:3000
```

## Perintah Penting

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Menjalankan Express + Vite middleware (memuat `.env.local`) |
| `npm run lint` | Pengecekan tipe TypeScript (`tsc --noEmit`) |
| `npm test` | Menjalankan unit test domain, cache profil, batching, lockout, dan auth API |
| `npm run build` | Build produksi frontend ke `dist/` |

## Dokumentasi

- [AGENTS.md](AGENTS.md) — ringkasan arsitektur, *hard guards*, dan aturan verifikasi
- [DEPLOY.md](DEPLOY.md) — panduan migrasi SQL (`0001`–`0005`), environment variable, dan deploy Vercel
- [docs/PRD.md](docs/PRD.md) — peran pengguna, alur domain, dan aturan tahap pencairan
- [docs/GUARDS.md](docs/GUARDS.md) — invarian keamanan, database/RLS, dan checklist anti-regresi
- [docs/PROGRESS.md](docs/PROGRESS.md) — riwayat perubahan dan status proyek

## Produksi

URL aktif: `https://pip-pantau.vercel.app`
