# Security Specification — Pantau PIP SimPel BNI (SMK Maritim Nusantara Kupang)

## 1. Data Invariants

1. **Identity & Bootstrapped Admin Integrity**:
   - Only `yogirananto@gmail.com` and `yogi172@admin.smk.belajar.id` with `email_verified == true` may self-provision as `admin`.
   - Any other verified Google user self-registering in `/users/{userId}` is forced into `role == 'pending'` and `assignedClass == ''`.
   - Staff accounts (`kepala_smk`, `wali_kelas`) may only be provisioned or reassigned by an authenticated, email-verified `admin`.
2. **RBAC Isolation**:
   - `kepala_smk` is strictly read-only across `/taruna` and `/auditLogs` and cannot create, update, or delete any document.
   - `wali_kelas` may only read and update `/taruna` documents matching `profile.assignedClass`, and may only mutate operational disbursement/document/note fields (`rekeningAktif`, `noRekening`, `tanggalAktivasi`, `danaMasuk`, `noSk`, `tanggalDanaMasuk`, `danaDitarik`, `tanggalTarik`, `kanalPencairan`, `checkedDocs`, `catatan`, `updatedByUid`, `updatedByName`, `updatedAt`).
3. **3-Stage Disbursement Invariants**:
   - `danaDitarik == true` requires `danaMasuk == true`.
   - `danaMasuk == true` requires `rekeningAktif == true`.
4. **Immutable Audit Trail**:
   - `/auditLogs/{logId}` is append-only (`update` and `delete` are unconditionally denied), and `actorUid` must equal `request.auth.uid`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Unverified Admin Spoof**: `create /users/{uid}` with `role: 'admin'`, `email: 'yogirananto@gmail.com'`, `email_verified: false`.
2. **Self-Assigned Admin Escalation**: Non-admin user creating `/users/{uid}` with `role: 'admin'` or updating own `/users/{uid}` `role` from `'pending'` to `'admin'`.
3. **Shadow Field Injection on User**: `create /users/{uid}` with valid keys plus extra ghost field `isSuperAdmin: true`.
4. **Kepala Sekolah Mutation**: User with `role: 'kepala_smk'` attempting `create`, `update`, or `delete` on `/taruna/{id}`.
5. **Cross-Class Wali Kelas Read/Write**: `wali_kelas` assigned to `'XI NKPI 1'` attempting `get` or `update` on `/taruna/{id}` where `kelas == 'XII TKN 1'`.
6. **Wali Kelas Identity Tampering**: `wali_kelas` attempting to update `nama`, `nisn`, `kelas`, or `nominal` on a Taruna in their assigned class.
7. **State Shortcutting (Dana Ditarik without Dana Masuk)**: `admin` or `wali_kelas` writing `rekeningAktif: true, danaMasuk: false, danaDitarik: true`.
8. **State Shortcutting (Dana Masuk without Rekening Aktif)**: Writing `rekeningAktif: false, danaMasuk: true, danaDitarik: false`.
9. **Invalid NISN Format**: Writing `nisn: '12345'` or `nisn: '123456789A'` (must be 10 numeric digits).
10. **Audit Log Tampering**: Any user (including `admin`) attempting `update` or `delete` on `/auditLogs/{logId}`.
11. **Audit Actor Spoofing**: Creating `/auditLogs/{logId}` with `actorUid` different from `request.auth.uid`.
12. **Resource Exhaustion / ID Poisoning**: Creating `/taruna/{veryLongId}` (>128 chars) or `catatan` > 1000 chars or `checkedDocs` > 20 items.
