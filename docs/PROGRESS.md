# PROGRESS — Status, Riwayat, & Saran Tindak Lanjut

Diperbarui: `2026-12-19`.

## 1. Snapshot Saat Ini
- **Branch**: `master` (belum ada remote git).
- **Commit terakhir**: `7423a7c` (`fix: hindari layar memuat sesi + tambah dokumentasi guard dan progres`).
- **Tindakan deploy wajib**: jalankan [0004_audit_must_fix.sql](../supabase/migrations/0004_audit_must_fix.sql) di Supabase SQL Editor bersamaan dengan deploy aplikasi ini.
- **Verifikasi terakhir**: lihat hasil run terbaru (`npm run lint`, `npm test` 19/19, `npm run build`).
- **Perubahan belum di-commit (perbaikan must-fix audit `/ponytail-audit`)**:
  - [0004_audit_must_fix.sql](../supabase/migrations/0004_audit_must_fix.sql) — cabut `GRANT SELECT` dari `anon`, `pip_login_failure` atomik (`INSERT ... ON CONFLICT`), dan 3 RPC transaksional `SECURITY INVOKER` (`pip_create_taruna`, `pip_update_taruna_admin`, `pip_import_taruna_batch`).
  - [src/hooks/usePipMutations.ts](../src/hooks/usePipMutations.ts) — mutasi admin create, update, dan impor CSV beralih ke RPC transaksional.
  - [server/authApi.ts](../server/authApi.ts) — tangkap `profileError` dan petakan error Supabase Auth lewat `mapCreateUserError`.
  - [src/pip/csv.ts](../src/pip/csv.ts) — netralkan formula injection spreadsheet & kutip `\r` saat ekspor CSV.
  - [server/authApi.test.ts](../server/authApi.test.ts), [src/pip/pip.test.ts](../src/pip/pip.test.ts) — tambah 3 test regresi.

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

## 3. Backlog Saran (Prioritas Menurun)

### Prioritas Tinggi (Cegah Bug Berulang & Regresi Keamanan)
1. ~~**Perluas unit test untuk cache profil & `handleLogin`**~~ *(Selesai: [profileCache.ts](../src/pip/profileCache.ts), [profileCache.test.ts](../src/pip/profileCache.test.ts), dan test `handleLogin` di [authApi.test.ts](../server/authApi.test.ts).)*
2. ~~**Bersihkan konfigurasi ESLint no-op**~~ *(Selesai: `eslint` & `eslint.config.js` dihapus karena `typescript-eslint` belum mendukung TS 7; pasang kembali setelah dukungan TS 7 tersedia.)*
3. ~~**Audit temuan *should-fix* dari `/ponytail-audit`**~~ *(Semua #6–#12 selesai.)*
   - ~~Bersihkan `selectedTarunaId` saat bulk delete di [usePipMutations.ts](../src/hooks/usePipMutations.ts).~~ *(Selesai.)*
   - ~~Perbaiki `parseCsvNominal` agar nilai `0` / negatif tidak diam-diam berubah menjadi `1800000`.~~ *(Selesai.)*
   - ~~Konfirmasi aturan bisnis `rekeningAktif` otomatis mengaktifkan `danaMasuk` di [src/pip/schema.ts](../src/pip/schema.ts).~~ *(Selesai: Opsi B — dipisahkan agar `rekeningAktif` tidak menyalakan `danaMasuk`.)*
   - ~~Hapus kode mati (`JSON.parse` di `ErrorBoundary.tsx`, `LEGACY_DUMMY_DOC_IDS` di `types.ts`, `extractAvailableClasses` di `analytics.ts`, `canReadTaruna` di `schema.ts`).~~ *(Selesai. Tersisa opsional nice-to-have #13–#16.)*

### Prioritas Sedang (Stabilitas & Kesiapan Operasional)
4. **Siapkan remote Git & CI minimal**:
   - Hubungkan remote git (backup kode) dan tambahkan workflow CI yang menjalankan `npm run lint`, `npm test`, dan `npm run build` di setiap push/PR.
5. **Uji manual e2e pasca-deploy sesuai checklist [DEPLOY.md](../DEPLOY.md)**:
   - Pastikan RLS `taruna_nisn` menolak `kepala_smk`, lockout 5x bertahan lintas instance serverless, dan audit log immutable.
6. **Validasi runtime `env` startup server**:
   - Beri log/peringatan jelas saat `SUPABASE_URL` atau `SUPABASE_SERVICE_ROLE_KEY` belum terisi sebelum request pertama masuk.

### Prioritas Rendah (Perapian Teknis)
7. **Hilangkan warning build Vite**:
   - Ganti `__dirname` di [vite.config.ts](../vite.config.ts) dengan `import.meta.dirname`.
   - Pertimbangkan `lazy` / `codeSplitting` untuk menekan chunk JS utama di bawah 500 kB (mis. modal jarang dipakai seperti `UsersManagementModal` & `ImportCsvModal`).
8. **Seragamkan line ending (`.gitattributes`)**:
   - Tambahkan `.gitattributes` (`* text=auto eol=lf`) supaya tidak muncul warning LF/CRLF dan diff lintas Windows/Linux tetap bersih.
9. **Tambahkan `README.md` singkat**:
   - Cukup ringkasan 10–15 baris cara jalankan lokal (`npm run dev`, `npm test`) dengan tautan ke `AGENTS.md`, `DEPLOY.md`, dan `docs/`.
10. **Pecah file UI besar bila mulai sulit dirawat**:
    - Pantau [TarunaTableSection.tsx](../src/components/TarunaTableSection.tsx) (676 baris) dan [TarunaDetailDrawer.tsx](../src/components/TarunaDetailDrawer.tsx) (537 baris); pecah hanya saat ada perubahan fitur besar di area tersebut.

## 4. Log Keputusan Penting (Ringkas)
- **Supabase Auth lewat endpoint server (`/api/auth/login`)**: dipilih agar brute-force lockout tersimpan di Postgres (`loginAttempts`) dan tidak bergantung memori instance serverless.
- **NISN dipisah ke `public.taruna_nisn`**: dipilih agar role `kepala_smk` benar-benar tidak dapat membaca NISN di level API/DB, bukan sekadar disembunyikan di CSS/UI.
- **Cache profil hanya untuk paint awal**: `localStorage` dipakai agar UX instan tanpa mengorbankan otorisasi karena `usePipData` tetap menunggu `authUser` dan semua query dijaga RLS.
