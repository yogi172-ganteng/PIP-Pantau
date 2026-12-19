# PROGRESS — Status, Riwayat, & Saran Tindak Lanjut

Diperbarui: `2026-12-19`.

## 1. Snapshot Saat Ini
- **Branch**: `main` (terhubung ke `https://github.com/yogi172-ganteng/PIP-Pantau`; versi Firebase lama diarsipkan di `archive-firebase`).
- **Commit terakhir**: `b958847` (`chore: selesaikan nice-to-have audit (#13-#16) dan test red-green`).
- **Deploy produksi**: `https://pip-pantau.vercel.app` (live dari `b958847`; seluruh migrasi `0001`–`0005` sudah dijalankan).
- **Perubahan belum di-commit**:
  - `.gitattributes` — seragamkan EOL ke LF.
  - `README.md` — panduan ringkas operator/developer.
  - `vite.config.ts` — ganti `__dirname` → `import.meta.dirname`.
  - `src/App.tsx` — lazy-load `AuditLogSection`, `TarunaModals`, dan `UsersManagementModal`.

## 2. Tonggak Selesai
- `e08b256` — Fondasi PIP-Pantau + perbaikan aksesibilitas & dashboard.
- `6657dbe` — Redesain Rekap, tipografi, font tunggal, penyederhanaan navigasi.
- `6f4fdc9` — Perbaikan audit, rekap kompetensi, panel login terang.
- `b81cc60` — Kosongkan daftar bootstrap admin (`BOOTSTRAPPED_ADMIN_EMAILS = []`).
- `b8313bf` — Audit putaran 2 + pemisahan NISN ke tabel samping `public.taruna_nisn`.
- `144d1bd` — Status hasil lebih jelas, tab drawer responsif, label kompetensi rapi.
- `f6c5100` — Refactor pemecahan tanggung jawab `App`, drawer, dan schema.
- `3e0de2c` — Rombak layout Rekap (narasi perkembangan & strip macet).
- `bfa9c07` — Impor/Ekspor CSV di drawer sidebar mobile.
- `7cc266e` — Hapus top bar, CSV pindah ke sidebar, section Taruna dengan Catatan di Rekap.
- `a6d88a7` — Bersihkan sisa Firebase/Firestore (pesan error `UsersManagementModal`, link `SUPABASE_AUTH_USERS_URL`, komentar SQL, folder kosong `node_modules/@firebase`, `@google`, `@google-cloud`, `dev-3003.log`, `scripts/`), sinkronkan `DEPLOY.md`, rapikan `package.json` (`name` & `clean` lintas OS).
- `7423a7c` — Optimasi loading sesi/profil (*stale-while-revalidate*, skip `TOKEN_REFRESHED`, tahan `usePipData` sampai `authUser` ada) + tambah `AGENTS.md`, `docs/PRD.md`, `docs/GUARDS.md`, dan `docs/PROGRESS.md`.
- `4e86cc6` — Must-fix audit #1–#5 (`0004_audit_must_fix.sql`, RPC atomik, `pip_login_failure` atomik, cabut `anon` SELECT, `mapCreateUserError`, escaping formula CSV). Dideploy ke `https://pip-pantau.vercel.app`.
- `820ae2c` — Should-fix audit #6–#12 (clear `selectedTarunaId` bulk delete, `parseCsvNominal`, pisahkan `rekeningAktif` dari `danaMasuk`, hapus ESLint no-op, ekstrak & test `profileCache` + `handleLogin`, hapus kode mati `ErrorBoundary` / `LEGACY_DUMMY_DOC_IDS` / `extractAvailableClasses` / `canReadTaruna`).
- `b958847` — Nice-to-have audit #13–#16 (`AuthGate` cleanup, Realtime selective refetch via `createDirtyTableBatcher`, index `0005_login_attempts_index.sql`, chunking NISN 200 baris via `chunkItems`, dan backup GitHub `main` + `archive-firebase`).

## 3. Backlog Saran (Prioritas Menurun)

### Prioritas Tinggi (Cegah Bug Berulang & Regresi Keamanan)
1. ~~**Perluas unit test untuk cache profil & `handleLogin`**~~ *(Selesai: [profileCache.ts](../src/pip/profileCache.ts), [profileCache.test.ts](../src/pip/profileCache.test.ts), dan test `handleLogin` di [authApi.test.ts](../server/authApi.test.ts).)*
2. ~~**Bersihkan konfigurasi ESLint no-op**~~ *(Selesai: `eslint` & `eslint.config.js` dihapus karena `typescript-eslint` belum mendukung TS 7; pasang kembali setelah dukungan TS 7 tersedia.)*
3. ~~**Audit temuan *should-fix* dari `/ponytail-audit`**~~ *(Semua #6–#12 selesai.)*
   - ~~Bersihkan `selectedTarunaId` saat bulk delete di [usePipMutations.ts](../src/hooks/usePipMutations.ts).~~ *(Selesai.)*
   - ~~Perbaiki `parseCsvNominal` agar nilai `0` / negatif tidak diam-diam berubah menjadi `1800000`.~~ *(Selesai.)*
   - ~~Konfirmasi aturan bisnis `rekeningAktif` otomatis mengaktifkan `danaMasuk` di [src/pip/schema.ts](../src/pip/schema.ts).~~ *(Selesai: Opsi B — dipisahkan agar `rekeningAktif` tidak menyalakan `danaMasuk`.)*
   - ~~Hapus kode mati (`JSON.parse` di `ErrorBoundary.tsx`, `LEGACY_DUMMY_DOC_IDS` di `types.ts`, `extractAvailableClasses` di `analytics.ts`, `canReadTaruna` di `schema.ts`).~~ *(Selesai.)*
4. ~~**Audit temuan *nice-to-have* #13–#16**~~ *(Selesai: `AuthGate` cleanup, Realtime selective refetch via `createDirtyTableBatcher`, index `0005_login_attempts_index.sql`, dan chunking NISN 200 baris via `chunkItems`.)*

### Prioritas Sedang (Stabilitas & Kesiapan Operasional)
4. **Siapkan remote Git & CI minimal**:
   - Hubungkan remote git (backup kode) dan tambahkan workflow CI yang menjalankan `npm run lint`, `npm test`, dan `npm run build` di setiap push/PR.
5. **Uji manual e2e pasca-deploy sesuai checklist [DEPLOY.md](../DEPLOY.md)**:
   - Pastikan RLS `taruna_nisn` menolak `kepala_smk`, lockout 5x bertahan lintas instance serverless, dan audit log immutable.
6. **Validasi runtime `env` startup server**:
   - Beri log/peringatan jelas saat `SUPABASE_URL` atau `SUPABASE_SERVICE_ROLE_KEY` belum terisi sebelum request pertama masuk.

### Prioritas Rendah (Perapian Teknis)
7. ~~**Hilangkan warning build Vite**~~ *(Selesai: `__dirname` diganti `import.meta.dirname` dan modal/audit di-lazy-load di `src/App.tsx`.)*
8. ~~**Seragamkan line ending (`.gitattributes`)**~~ *(Selesai.)*
9. ~~**Tambahkan `README.md` singkat**~~ *(Selesai.)*
10. **Pantau dukungan TypeScript 7 di `typescript-eslint`**:
    - Per `2026-12-19`, baik `latest` (`8.76.0`) maupun `canary` (`8.76.1-alpha.19`) masih membatasi `typescript: '>=4.8.4 <6.1.0'`. Pasang kembali ESLint setelah dukungan TS 7 rilis resmi.

## 4. Log Keputusan Penting (Ringkas)
- **Supabase Auth lewat endpoint server (`/api/auth/login`)**: dipilih agar brute-force lockout tersimpan di Postgres (`loginAttempts`) dan tidak bergantung memori instance serverless.
- **NISN dipisah ke `public.taruna_nisn`**: dipilih agar role `kepala_smk` benar-benar tidak dapat membaca NISN di level API/DB, bukan sekadar disembunyikan di CSS/UI.
- **Cache profil hanya untuk paint awal**: `localStorage` dipakai agar UX instan tanpa mengorbankan otorisasi karena `usePipData` tetap menunggu `authUser` dan semua query dijaga RLS.
