-- Perbaikan audit must-fix:
-- 1. Cabut privilege SELECT yang tidak perlu dari role anon.
-- 2. Buat pip_login_failure atomik (INSERT ... ON CONFLICT) agar dua percobaan
--    gagal bersamaan untuk email baru tidak gagal dengan unique violation.
-- 3. Tambah RPC transaksional (SECURITY INVOKER) untuk create, update admin,
--    dan impor massal taruna + taruna_nisn agar tidak pernah tersimpan setengah.
--
-- PERINGATAN URUTAN: jalankan file ini di Supabase SQL Editor BERSAMAAN dengan
-- deploy aplikasi yang memanggil pip_create_taruna, pip_update_taruna_admin,
-- dan pip_import_taruna_batch.

-- ---------------------------------------------------------------------------
-- 1. Cabut SELECT dari anon (RLS sudah membatasi ke authenticated)
-- ---------------------------------------------------------------------------
revoke select on public.taruna, public."auditLogs" from anon;

-- ---------------------------------------------------------------------------
-- 2. pip_login_failure atomik
-- ---------------------------------------------------------------------------
create or replace function public.pip_login_failure(p_email text)
returns table(locked boolean, remaining_seconds integer, failed_attempts integer, max_attempts integer)
language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(p_email);
begin
  -- Buang entri lama dan batasi ukuran tabel.
  delete from public.loginAttempts
    where ("lockedUntil" is not null and "lockedUntil" < now() - interval '1 day')
       or ("lockedUntil" is null and "lastUpdatedAt" < now() - interval '1 day');
  delete from public.loginAttempts
    where "email" in (
      select "email" from public.loginAttempts
      order by "lastUpdatedAt" desc offset 10000
    );

  insert into public.loginAttempts ("email", "failedAttempts", "lockedUntil", "lastUpdatedAt")
  values (v_email, 1, null, now())
  on conflict ("email") do update
    set "failedAttempts" = case
          when public.loginAttempts."lockedUntil" is not null
               and public.loginAttempts."lockedUntil" > now()
            then public.loginAttempts."failedAttempts"
          when public.loginAttempts."lockedUntil" is not null
               and public.loginAttempts."lockedUntil" <= now()
            then 1
          when public.loginAttempts."failedAttempts" + 1 >= 5
            then 5
          else public.loginAttempts."failedAttempts" + 1
        end,
        "lockedUntil" = case
          when public.loginAttempts."lockedUntil" is not null
               and public.loginAttempts."lockedUntil" > now()
            then public.loginAttempts."lockedUntil"
          when public.loginAttempts."lockedUntil" is not null
               and public.loginAttempts."lockedUntil" <= now()
            then null
          when public.loginAttempts."failedAttempts" + 1 >= 5
            then now() + interval '5 minutes'
          else null
        end,
        "lastUpdatedAt" = now();

  return query select * from public.pip_login_status(v_email);
end; $$;

revoke all on function public.pip_login_failure(text) from public, anon, authenticated;
grant execute on function public.pip_login_failure(text) to service_role;

-- ---------------------------------------------------------------------------
-- 3. RPC transaksional taruna + taruna_nisn (SECURITY INVOKER: RLS & trigger tetap berlaku)
-- ---------------------------------------------------------------------------
create or replace function public.pip_create_taruna(p_taruna jsonb, p_nisn text)
returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_id uuid;
begin
  if not public.pip_is_admin() then
    raise exception 'only admin may create taruna';
  end if;

  insert into public.taruna (
    "nama", "kelas", "waliKelas", "jurusan", "tahap", "nominal",
    "rekeningAktif", "noRekening", "tanggalAktivasi",
    "danaMasuk", "tanggalDanaMasuk",
    "danaDitarik", "tanggalTarik",
    "kanalPencairan", "checkedDocs", "catatan",
    "updatedByUid", "updatedByName", "createdAt", "updatedAt"
  )
  values (
    p_taruna->>'nama',
    p_taruna->>'kelas',
    coalesce(p_taruna->>'waliKelas', ''),
    p_taruna->>'jurusan',
    p_taruna->>'tahap',
    (p_taruna->>'nominal')::bigint,
    coalesce((p_taruna->>'rekeningAktif')::boolean, false),
    coalesce(p_taruna->>'noRekening', ''),
    coalesce(p_taruna->>'tanggalAktivasi', ''),
    coalesce((p_taruna->>'danaMasuk')::boolean, false),
    coalesce(p_taruna->>'tanggalDanaMasuk', ''),
    coalesce((p_taruna->>'danaDitarik')::boolean, false),
    coalesce(p_taruna->>'tanggalTarik', ''),
    coalesce(p_taruna->>'kanalPencairan', ''),
    coalesce(array(select jsonb_array_elements_text(coalesce(p_taruna->'checkedDocs', '[]'::jsonb))), '{}'::text[]),
    coalesce(p_taruna->>'catatan', ''),
    p_taruna->>'updatedByUid',
    p_taruna->>'updatedByName',
    p_taruna->>'createdAt',
    p_taruna->>'updatedAt'
  )
  returning "id" into v_id;

  insert into public.taruna_nisn ("tarunaId", "nisn")
  values (v_id, p_nisn);

  return v_id;
end; $$;

create or replace function public.pip_update_taruna_admin(p_id uuid, p_taruna jsonb, p_nisn text)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  if not public.pip_is_admin() then
    raise exception 'only admin may update taruna master data';
  end if;

  update public.taruna
  set
    "nama" = p_taruna->>'nama',
    "kelas" = p_taruna->>'kelas',
    "waliKelas" = coalesce(p_taruna->>'waliKelas', ''),
    "jurusan" = p_taruna->>'jurusan',
    "tahap" = p_taruna->>'tahap',
    "nominal" = (p_taruna->>'nominal')::bigint,
    "rekeningAktif" = coalesce((p_taruna->>'rekeningAktif')::boolean, false),
    "noRekening" = coalesce(p_taruna->>'noRekening', ''),
    "tanggalAktivasi" = coalesce(p_taruna->>'tanggalAktivasi', ''),
    "danaMasuk" = coalesce((p_taruna->>'danaMasuk')::boolean, false),
    "tanggalDanaMasuk" = coalesce(p_taruna->>'tanggalDanaMasuk', ''),
    "danaDitarik" = coalesce((p_taruna->>'danaDitarik')::boolean, false),
    "tanggalTarik" = coalesce(p_taruna->>'tanggalTarik', ''),
    "kanalPencairan" = coalesce(p_taruna->>'kanalPencairan', ''),
    "checkedDocs" = coalesce(array(select jsonb_array_elements_text(coalesce(p_taruna->'checkedDocs', '[]'::jsonb))), '{}'::text[]),
    "catatan" = coalesce(p_taruna->>'catatan', ''),
    "updatedByUid" = p_taruna->>'updatedByUid',
    "updatedByName" = p_taruna->>'updatedByName',
    "updatedAt" = p_taruna->>'updatedAt'
  where "id" = p_id;

  if not found then
    raise exception 'taruna not found: %', p_id;
  end if;

  insert into public.taruna_nisn ("tarunaId", "nisn")
  values (p_id, p_nisn)
  on conflict ("tarunaId") do update set "nisn" = excluded."nisn";
end; $$;

create or replace function public.pip_import_taruna_batch(p_rows jsonb)
returns integer
language plpgsql security invoker set search_path = public as $$
declare
  v_row jsonb;
  v_count integer := 0;
begin
  if not public.pip_is_admin() then
    raise exception 'only admin may import taruna';
  end if;

  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'p_rows must be a json array';
  end if;

  for v_row in select jsonb_array_elements(p_rows) loop
    perform public.pip_create_taruna(v_row - 'nisn', v_row->>'nisn');
    v_count := v_count + 1;
  end loop;

  return v_count;
end; $$;

revoke all on function public.pip_create_taruna(jsonb, text) from public, anon;
revoke all on function public.pip_update_taruna_admin(uuid, jsonb, text) from public, anon;
revoke all on function public.pip_import_taruna_batch(jsonb) from public, anon;
grant execute on function public.pip_create_taruna(jsonb, text) to authenticated, service_role;
grant execute on function public.pip_update_taruna_admin(uuid, jsonb, text) to authenticated, service_role;
grant execute on function public.pip_import_taruna_batch(jsonb) to authenticated, service_role;
