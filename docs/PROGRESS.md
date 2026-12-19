# PROGRESS — Status, Riwayat, & Saran Tindak Lanjut

Diperbarui: `2026-12-19`.

## 1. Snapshot Saat Ini
- **Branch**: `master` (belum ada remote git).
- **Commit terakhir**: `a6d88a7` (`chore: bersihkan sisa Firebase dan sinkronkan dokumentasi`).
- **Verifikasi terakhir**: `npm run lint` lolos, `npm test` 16/16 lulus, `npm run build` berhasil (`dist/` segar, chunk JS `565.41 kB`).
- **Perubahan belum di-commit**:
  - [src/App.tsx](../src/App.tsx) — optimasi loading sesi/profil (*stale-while-revalidate* dengan cache `localStorage`, skip `TOKEN_REFRESHED`, `isSameProfile`, tahan `usePipData` sampai `authUser` ada, defer DB call di `onAuthStateChange`, guard race condition).
  - [AGENTS.md](../AGENTS.md), [docs/PRD.md](PRD.md), [docs/GUARDS.md](GUARDS.md), [docs/PROGRESS.md](PROGRESS.md) — dokumentasi konteks, PRD, guard anti-regresi, dan progres.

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

## 3. Backlog Saran (Prioritas Menurun)

### Prioritas Tinggi (Cegah Bug Berulang & Regresi Keamanan)
1. **Mapping error spesifik di `handleCreateStaff`** ([server/authApi.ts](../server/authApi.ts)):
   - Petakan error Supabase Auth (`email_exists` / `already registered`, `email_provider_disabled`) ke status 409/400 dengan pesan terstruktur agar cabang UI di [UsersManagementModal.tsx](../src/components/UsersManagementModal.tsx) benar-benar aktif dan admin tidak melihat pesan generik 500.
2. **Tambah unit test untuk auth helper & cache profil**:
   - Uji helper `readStoredSessionUserId`, `readCachedProfile`, `isSameProfile` (ekstrak ke modul kecil di `src/pip/` atau `src/auth/`) dan tambah test handler `handleLogin` / `handleCreateStaff` dengan mock Supabase client (termasuk kasus email duplikat & lockout).
3. **Aktifkan aturan ESLint nyata**:
   - Lengkapi [eslint.config.js](../eslint.config.js) dengan rules TypeScript & React Hooks agar bug dependency `useEffect` (seperti churn Realtime atau stale closure) tertangkap otomatis sebelum commit.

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
