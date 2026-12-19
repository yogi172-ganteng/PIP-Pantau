# GUARDS — Invarian, Gotcha, & Checklist Anti-Regresi

Daftar guard ini diturunkan dari bug, audit, dan refactor nyata di repo ini agar masalah yang sama tidak terulang.

## 1. Auth, Sesi, & Cache Profil (`src/App.tsx`, `server/authApi.ts`)
| Guard | Masalah yang Dicegah | Referensi |
| --- | --- | --- |
| Cek key `sb-*-auth-token` di `localStorage` sebelum render blocker | Layar *"Memuat sesi Pantau PIP..."* muncul walau user belum login | [src/pip/profileCache.ts](../src/pip/profileCache.ts), `src/pip/profileCache.test.ts` |
| Cache profil (`pip_cached_profile_v1`) wajib cocok `uid` & lolos validasi `role` | Dashboard kosong saat refresh / profil korup merusak state | [src/pip/profileCache.ts](../src/pip/profileCache.ts), `src/pip/profileCache.test.ts` |
| Hapus cache profil saat `!session?.user`, `SIGNED_OUT`, atau email belum terverifikasi | Sisa profil akun lama terbawa ke sesi berikutnya | [src/App.tsx](../src/App.tsx) |
| Tahan `usePipData(authUser ? profile : null)` sampai sesi terkonfirmasi | Request tabel/Realtime 401 sebelum token selesai direstore/refresh | [src/App.tsx](../src/App.tsx), [src/hooks/usePipData.ts](../src/hooks/usePipData.ts) |
| Abaikan `TOKEN_REFRESHED` saat `loadedProfileUidRef.current === user.id` | Dashboard hilang sesaat & Realtime reconnect tiap balik tab | [src/App.tsx](../src/App.tsx) |
| Gunakan `isSameProfile` sebelum `setProfile` saat refresh background | Referensi objek baru memicu `useEffect` di `usePipData` | [src/App.tsx](../src/App.tsx) |
| Defer query DB di luar callback `onAuthStateChange` (`setTimeout(..., 0)`) | Potensi deadlock auth lock pada Supabase JS v2 | [src/App.tsx](../src/App.tsx) |
| Gunakan `profileReqIdRef` untuk membatalkan hasil fetch basi | Response lama menimpa state setelah logout / ganti akun | [src/App.tsx](../src/App.tsx) |
| Client service di `handleLogin` memakai `createServiceClient()` sekali pakai | Token user yang baru login menempel ke singleton admin client | [server/authApi.ts](../server/authApi.ts) |
| `handleCreateStaff` wajib melempar error DB `callerProfile` dan memetakan error Supabase lewat `mapCreateUserError` | Error DB berubah jadi 403 palsu / error duplikat email tersembunyi jadi 500 generik | [server/authApi.ts](../server/authApi.ts), `server/authApi.test.ts` |
| `pip_login_failure` wajib memakai `INSERT ... ON CONFLICT DO UPDATE` (atomik) | Dua login gagal paralel untuk email baru memicu unique violation HTTP 500 | [0004_audit_must_fix.sql](../supabase/migrations/0004_audit_must_fix.sql), index [0005_login_attempts_index.sql](../supabase/migrations/0005_login_attempts_index.sql) |
| Pertahankan `BOOTSTRAPPED_ADMIN_EMAILS = []` dan `pip_is_bootstrapped_admin()` = `false` | Eskalasi hak akses otomatis bagi email lama | [src/pip/types.ts](../src/pip/types.ts), [0001_initial_schema.sql](../supabase/migrations/0001_initial_schema.sql), test di `src/pip/pip.test.ts` |

## 2. Database, RLS, & Migrasi (`supabase/migrations/`)
| Guard | Masalah yang Dicegah | Referensi |
| --- | --- | --- |
| NISN berada di tabel samping `public.taruna_nisn`, bukan kolom `public.taruna` | `kepala_smk` bisa membaca NISN lewat API | [0002_nisn_side_table.sql](../supabase/migrations/0002_nisn_side_table.sql) |
| Write admin `taruna` + `taruna_nisn` wajib lewat RPC transaksional (`pip_create_taruna`, `pip_update_taruna_admin`, `pip_import_taruna_batch`) berstatus `SECURITY INVOKER` | Update setengah tersimpan saat NISN bentrok / baris yatim tanpa NISN | [0004_audit_must_fix.sql](../supabase/migrations/0004_audit_must_fix.sql), [src/hooks/usePipMutations.ts](../src/hooks/usePipMutations.ts) |
| Jangan beri `GRANT SELECT` ke role `anon` pada tabel internal (`taruna`, `auditLogs`, `taruna_nisn`) | Kebocoran data publik jika policy baru lupa mencantumkan `to authenticated` | [0004_audit_must_fix.sql](../supabase/migrations/0004_audit_must_fix.sql) |
| Setiap tabel baru wajib eksplisit `GRANT` untuk `service_role` bila diakses server | Error permission denied meski `service_role` bypass RLS | [0003_taruna_nisn_service_role_grant.sql](../supabase/migrations/0003_taruna_nisn_service_role_grant.sql) |
| Pertahankan nama kolom camelCase ber-quote di SQL (`"displayName"`, `"danaMasuk"`, dst.) | Ketidakcocokan mapping antara PostgREST dan tipe TypeScript | [0001_initial_schema.sql](../supabase/migrations/0001_initial_schema.sql) |
| Migrasi breaking (`drop column`) wajib di-deploy berbarengan dengan kode aplikasi baru | Versi lama mengirim kolom yang sudah dihapus dan gagal total | [0002_nisn_side_table.sql](../supabase/migrations/0002_nisn_side_table.sql) |
| Pertahankan trigger `taruna_immutable`, `taruna_nisn_immutable`, dan proteksi `auditLogs` | `wali_kelas` mengubah master data/NISN atau mutasi audit log | [0001_initial_schema.sql](../supabase/migrations/0001_initial_schema.sql), [0002_nisn_side_table.sql](../supabase/migrations/0002_nisn_side_table.sql) |
| Jangan pernah mengembalikan kode atau pesan error Firebase | Kebingungan saat debug autentikasi (stack aktif adalah Supabase) | [src/components/UsersManagementModal.tsx](../src/components/UsersManagementModal.tsx) |

## 3. Domain PIP & CSV (`src/pip/`)
| Guard | Masalah yang Dicegah | Test Penjaga |
| --- | --- | --- |
| Hierarki 3 tahap selalu lewat `enforceStageInvariants` / `applyStageToggle`; menyalakan `rekeningAktif` tidak otomatis menyalakan `danaMasuk` | Kombinasi mustahil (`danaDitarik=true` tapi `danaMasuk=false`) atau tahap 1 terlewati otomatis | `enforceStageInvariants and applyStageToggle preserve 3-stage hierarchy` |
| Nomor rekening terisi saat impor CSV **tidak** otomatis menyalakan `rekeningAktif` | Data mentah rekening menggelembungkan metrik aktivasi | `nomor rekening terisi tidak mengaktifkan status rekening saat impor CSV` |
| Pencarian tabel (`matchesTarunaSearch`) tidak mencocokkan NISN | Bocornya NISN lewat inferensi pencarian | `matchesTarunaSearch hides NISN from table search matching` |
| Aging hanya menghitung taruna dengan `danaMasuk && !danaDitarik` | Salah hitung tunggakan untuk dana yang belum masuk atau sudah ditarik | `aging hanya menghitung dana masuk yang belum ditarik` |
| Parser CSV harus mendukung newline di dalam kutip ganda & deteksi NISN duplikat | Baris terpotong / duplikasi impor diam-diam | `parseTarunaCsv reads quoted fields containing newlines`, `findDuplicateNisns reports each repeated NISN once and ignores blanks` |
| Ekspor CSV wajib mengutip `\r` dan menetralkan awalan formula spreadsheet (`=`, `+`, `-`, `@`, tab, `\r`) pada nilai string | Formula injection di Excel/Sheets & baris rusak karena carriage return | `exportTarunaToCsv menetralkan formula spreadsheet dan mengutip carriage return` |
| Refetch Realtime memakai `createDirtyTableBatcher` agar hanya tabel berubah yang di-refetch | Satu edit taruna memicu refetch ulang seluruh 3 tabel | [src/pip/batch.ts](../src/pip/batch.ts), [src/hooks/usePipData.ts](../src/hooks/usePipData.ts), `src/pip/batch.test.ts` |
| Lookup NISN duplikat saat impor CSV dipecah per 200 baris (`chunkItems`) | Impor CSV besar gagal karena batas panjang URL PostgREST | [src/pip/batch.ts](../src/pip/batch.ts), [src/hooks/usePipMutations.ts](../src/hooks/usePipMutations.ts), `src/pip/batch.test.ts` |
| `parseCsvNominal` hanya memakai default `1800000` saat sel kosong; nilai `0` dipertahankan, nilai negatif / non-angka diteruskan agar ditolak `validateTarunaInput` | Nominal `0` atau salah ketik diam-diam menggelembung jadi Rp 1.800.000 | `validateTarunaInput rejects invalid NISN and enforces limits` |
| Kanal pencairan mempertahankan `Teller Bank BNI` & `Kartu ATM / Debit SimPel` | Hilangnya opsi bank aktif | `kanal pencairan menyediakan Teller Bank BNI dan Kartu ATM / Debit SimPel` |
| `SUPABASE_AUTH_USERS_URL` harus menuju URL dashboard (`/auth/providers`), bukan `/auth/v1/users` | Link bantuan admin mengembalikan JSON 401 di browser | [src/supabase.ts](../src/supabase.ts) |

## 4. Tooling & Risiko Terbuka yang Perlu Diingat
- **Tanpa ESLint untuk sementara**: dependency `eslint` dan `eslint.config.js` dihapus karena `typescript-eslint@8.76.0` belum mendukung `typescript@7.0.2` (`<6.1.0`). Saat ini `npm run lint` hanya menjalankan `tsc --noEmit` — tinjau dependency `useEffect` secara manual sampai `typescript-eslint` mendukung TS 7.
- **Line ending campuran (CRLF/LF)**: beberapa file TSX (mis. `src/App.tsx`, `src/components/UsersManagementModal.tsx`) memakai CRLF. Pertahankan EOL asli agar diff tidak membengkak.
- **Script lintas OS**: hindari perintah POSIX (`rm -rf`) di `package.json`; gunakan `node -e` seperti pada `clean`.
- **Ukuran bundle & Vite config**: `vite build` memberi warning non-blocking untuk `__dirname` di [vite.config.ts](../vite.config.ts) dan chunk JS utama > 500 kB.

## 5. Checklist Sebelum Commit / Rilis
- [ ] `npm run lint` exit 0.
- [ ] `npm test` seluruh test lulus (saat ini 25/25).
- [ ] `npm run build` exit 0 (saat ada perubahan UI/build).
- [ ] Pastikan migrasi `0004_audit_must_fix.sql` sudah dijalankan di Supabase SQL Editor bersamaan dengan deploy versi terbaru.
- [ ] Bila mengubah RLS/SQL: verifikasi di Supabase untuk peran `admin`, `wali_kelas`, dan `kepala_smk` (khususnya `taruna_nisn` dan `auditLogs`).
- [ ] Bila mengubah auth/session: uji skenario (a) buka tanpa login, (b) reload saat sudah login, (c) pindah tab & balik, (d) logout lalu login akun berbeda.
