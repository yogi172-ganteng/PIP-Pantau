-- Pantau PIP â€” Supabase schema, RLS, realtime, and login-lockout RPC.
-- Jalankan file ini di Supabase SQL Editor (atau `supabase db push`).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- ---------------------------------------------------------------------------
-- Tables (nama kolom sengaja camelCase agar cocok dengan tipe TypeScript)
-- ---------------------------------------------------------------------------
create table if not exists public.users (
  "uid" uuid primary key references auth.users(id) on delete cascade,
  "email" text not null check (char_length("email") between 3 and 254),
  "displayName" text not null check (char_length("displayName") between 1 and 120),
  "role" text not null check ("role" in ('admin', 'kepala_smk', 'wali_kelas', 'pending')),
  "assignedClass" text not null default '' check (char_length("assignedClass") <= 40),
  "createdAt" text not null,
  "updatedAt" text not null,
  constraint users_wali_has_class check ("role" <> 'wali_kelas' or char_length("assignedClass") >= 1)
);

create table if not exists public.taruna (
  "id" uuid primary key default gen_random_uuid(),
  "nama" text not null check (char_length("nama") between 1 and 120),
  "nisn" text not null check ("nisn" ~ '^[0-9]{10}$'),
  "kelas" text not null check (char_length("kelas") between 1 and 40),
  "waliKelas" text not null default '' check (char_length("waliKelas") <= 120),
  "jurusan" text not null check ("jurusan" in (
    'Nautika Kapal Penangkapan Ikan', 'Teknika Kapal Niaga', 'Nautika Kapal Niaga'
  )),
  "tahap" text not null check (char_length("tahap") between 4 and 16),
  "nominal" bigint not null check ("nominal" between 0 and 50000000),
  "rekeningAktif" boolean not null default false,
  "noRekening" text not null default '' check (char_length("noRekening") <= 40),
  "tanggalAktivasi" text not null default '' check (char_length("tanggalAktivasi") <= 20),
  "danaMasuk" boolean not null default false,
  "tanggalDanaMasuk" text not null default '' check (char_length("tanggalDanaMasuk") <= 20),
  "danaDitarik" boolean not null default false,
  "tanggalTarik" text not null default '' check (char_length("tanggalTarik") <= 20),
  "kanalPencairan" text not null default '' check (char_length("kanalPencairan") <= 60),
  "checkedDocs" text[] not null default '{}' check (cardinality("checkedDocs") <= 20),
  "catatan" text not null default '' check (char_length("catatan") <= 1000),
  "updatedByUid" text not null check (char_length("updatedByUid") between 1 and 128),
  "updatedByName" text not null check (char_length("updatedByName") between 1 and 120),
  "createdAt" text not null,
  "updatedAt" text not null,
  constraint taruna_stage_order check (
    (not "danaDitarik" or "danaMasuk") and (not "danaMasuk" or "rekeningAktif")
  )
);

create table if not exists public."auditLogs" (
  "id" uuid primary key default gen_random_uuid(),
  "tarunaId" text not null,
  "tarunaNama" text not null check (char_length("tarunaNama") between 1 and 120),
  "kelas" text not null check (char_length("kelas") between 1 and 40),
  "action" text not null check (char_length("action") between 1 and 60),
  "summary" text not null check (char_length("summary") between 1 and 500),
  "actorUid" text not null,
  "actorName" text not null check (char_length("actorName") between 1 and 120),
  "actorRole" text not null check ("actorRole" in ('admin', 'wali_kelas')),
  "createdAt" text not null
);

create table if not exists public.loginAttempts (
  "email" text primary key,
  "failedAttempts" integer not null default 0,
  "lockedUntil" timestamptz,
  "lastUpdatedAt" timestamptz not null default now()
);

-- Helpers (security definer: aman dipanggil dari RLS tanpa rekursi)
-- ---------------------------------------------------------------------------
create or replace function public.pip_my_email()
returns text language sql stable security definer set search_path = auth, public as $$
  select lower(coalesce((select email from auth.users where id = auth.uid()), ''));
$$;

create or replace function public.pip_is_verified()
returns boolean language sql stable security definer set search_path = auth, public as $$
  select exists (
    select 1 from auth.users
    where id = auth.uid() and email_confirmed_at is not null
  );
$$;

create or replace function public.pip_is_bootstrapped_admin()
returns boolean language sql stable security definer set search_path = auth, public as $$
  select public.pip_is_verified()
    and public.pip_my_email() in ('yogirananto@gmail.com', 'yogi172@admin.smk.belajar.id');
$$;

create or replace function public.pip_my_role()
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select "role" from public.users where "uid" = auth.uid()), '');
$$;

create or replace function public.pip_my_class()
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select "assignedClass" from public.users where "uid" = auth.uid()), '');
$$;

create or replace function public.pip_is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select public.pip_is_bootstrapped_admin()
    or (public.pip_is_verified() and public.pip_my_role() = 'admin');
$$;

create or replace function public.pip_is_kepala_smk()
returns boolean language sql stable security definer set search_path = public as $$
  select public.pip_is_verified() and public.pip_my_role() = 'kepala_smk';
$$;

create or replace function public.pip_is_wali_kelas()
returns boolean language sql stable security definer set search_path = public as $$
  select public.pip_is_verified()
    and public.pip_my_role() = 'wali_kelas'
    and public.pip_my_class() <> '';
$$;

-- ---------------------------------------------------------------------------
-- Immutable-field triggers
-- ---------------------------------------------------------------------------
create or replace function public.pip_users_immutable()
returns trigger language plpgsql as $$
begin
  if new."uid" <> old."uid" or new."email" <> old."email" or new."createdAt" <> old."createdAt" then
    raise exception 'uid, email, and createdAt are immutable';
  end if;
  return new;
end; $$;

drop trigger if exists users_immutable on public.users;
create trigger users_immutable before update on public.users
  for each row execute function public.pip_users_immutable();

create or replace function public.pip_taruna_immutable()
returns trigger language plpgsql as $$
begin
  if new."createdAt" <> old."createdAt" then
    raise exception 'createdAt is immutable';
  end if;
  if not public.pip_is_admin() then
    if new."nama" <> old."nama" or new."nisn" <> old."nisn"
       or new."kelas" <> old."kelas" or new."nominal" <> old."nominal"
       or new."jurusan" <> old."jurusan" or new."tahap" <> old."tahap"
       or new."waliKelas" <> old."waliKelas" then
      raise exception 'only admin may change master data';
    end if;
  end if;
  return new;
end; $$;

drop trigger if exists taruna_immutable on public.taruna;
create trigger taruna_immutable before update on public.taruna
  for each row execute function public.pip_taruna_immutable();

create or replace function public.pip_audit_append_only()
returns trigger language plpgsql as $$
begin
  raise exception 'auditLogs is append-only';
end; $$;

drop trigger if exists audit_append_only on public."auditLogs";
create trigger audit_append_only before update or delete on public."auditLogs"
  for each row execute function public.pip_audit_append_only();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.users enable row level security;
alter table public.taruna enable row level security;
alter table public."auditLogs" enable row level security;
alter table public.loginAttempts enable row level security;

drop policy if exists users_select on public.users;
create policy users_select on public.users for select to authenticated
  using ("uid" = auth.uid() or public.pip_is_admin());

drop policy if exists users_insert_self on public.users;
create policy users_insert_self on public.users for insert to authenticated with check (
  "uid" = auth.uid()
  and public.pip_is_verified()
  and "email" = public.pip_my_email()
  and "role" = 'pending'
  and "assignedClass" = ''
);

drop policy if exists users_insert_admin on public.users;
create policy users_insert_admin on public.users for insert to authenticated
  with check (public.pip_is_admin());

drop policy if exists users_update_admin on public.users;
create policy users_update_admin on public.users for update to authenticated
  using (public.pip_is_admin()) with check (public.pip_is_admin());

drop policy if exists users_delete_admin on public.users;
create policy users_delete_admin on public.users for delete to authenticated
  using (public.pip_is_admin() and "uid" <> auth.uid());

drop policy if exists taruna_select on public.taruna;
create policy taruna_select on public.taruna for select to authenticated using (
  public.pip_is_admin() or public.pip_is_kepala_smk()
  or (public.pip_is_wali_kelas() and "kelas" = public.pip_my_class())
);

drop policy if exists taruna_insert_admin on public.taruna;
create policy taruna_insert_admin on public.taruna for insert to authenticated
  with check (public.pip_is_admin());

drop policy if exists taruna_update on public.taruna;
create policy taruna_update on public.taruna for update to authenticated
  using (
    public.pip_is_admin()
    or (public.pip_is_wali_kelas() and "kelas" = public.pip_my_class())
  )
  with check (
    public.pip_is_admin()
    or (public.pip_is_wali_kelas() and "kelas" = public.pip_my_class())
  );

drop policy if exists taruna_delete_admin on public.taruna;
create policy taruna_delete_admin on public.taruna for delete to authenticated
  using (public.pip_is_admin());

drop policy if exists audit_select on public."auditLogs";
create policy audit_select on public."auditLogs" for select to authenticated using (
  public.pip_is_admin() or public.pip_is_kepala_smk()
  or (public.pip_is_wali_kelas() and "kelas" = public.pip_my_class())
);

drop policy if exists audit_insert on public."auditLogs";
create policy audit_insert on public."auditLogs" for insert to authenticated with check (
  "actorUid" = auth.uid()::text
  and (
    (public.pip_is_admin() and "actorRole" = 'admin')
    or (
      public.pip_is_wali_kelas()
      and "actorRole" = 'wali_kelas'
      and "kelas" = public.pip_my_class()
    )
  )
);

-- loginAttempts: tidak ada policy sama sekali; hanya service_role yang lewat RLS.

-- PostgREST menolak akses lebih dulu kalau role tidak punya privilege tabel,
-- jadi grant diperlukan walau RLS sudah membatasi baris.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.users, public.taruna, public."auditLogs" to authenticated;
grant select on public.taruna, public."auditLogs" to anon;
grant all on public.users, public.taruna, public."auditLogs", public.loginAttempts to service_role;

-- NISN harus unik; dicek juga di aplikasi sebelum import.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'taruna_nisn_unique' and conrelid = 'public.taruna'::regclass
  ) then
    alter table public.taruna add constraint taruna_nisn_unique unique ("nisn");
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Realtime (wajib untuk menggantikan onSnapshot Firestore)
-- ---------------------------------------------------------------------------
alter table public.users replica identity full;
alter table public.taruna replica identity full;
alter table public."auditLogs" replica identity full;

do $$
declare t text;
begin
  foreach t in array array['users', 'taruna', 'auditLogs'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Login lockout RPC (dipanggil hanya dengan SUPABASE_SERVICE_ROLE_KEY)
-- ---------------------------------------------------------------------------
create or replace function public.pip_login_status(p_email text)
returns table(locked boolean, remaining_seconds integer, failed_attempts integer, max_attempts integer)
language plpgsql security definer set search_path = public as $$
declare v public.loginAttempts%rowtype;
begin
  max_attempts := 5;
  select * into v from public.loginAttempts where "email" = lower(p_email);

  if not found or (v."lockedUntil" is not null and v."lockedUntil" <= now()) then
    if found then
      delete from public.loginAttempts where "email" = lower(p_email);
    end if;
    locked := false; remaining_seconds := 0; failed_attempts := 0;
    return next;
    return;
  end if;

  failed_attempts := v."failedAttempts";
  if v."lockedUntil" is not null and v."lockedUntil" > now() then
    locked := true;
    remaining_seconds := greatest(1, ceil(extract(epoch from (v."lockedUntil" - now())))::integer);
  else
    locked := false;
    remaining_seconds := 0;
  end if;
  return next;
end; $$;

create or replace function public.pip_login_failure(p_email text)
returns table(locked boolean, remaining_seconds integer, failed_attempts integer, max_attempts integer)
language plpgsql security definer set search_path = public as $$
declare
  v public.loginAttempts%rowtype;
  next_attempts integer;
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

  select * into v from public.loginAttempts where "email" = lower(p_email) for update;

  if not found then
    insert into public.loginAttempts ("email", "failedAttempts", "lockedUntil", "lastUpdatedAt")
    values (lower(p_email), 1, null, now());
  elsif v."lockedUntil" is not null and v."lockedUntil" > now() then
    null; -- sudah terkunci, biarkan
  else
    next_attempts := v."failedAttempts" + 1;
    if next_attempts >= 5 then
      update public.loginAttempts
        set "failedAttempts" = 5,
            "lockedUntil" = now() + interval '5 minutes',
            "lastUpdatedAt" = now()
        where "email" = lower(p_email);
    else
      update public.loginAttempts
        set "failedAttempts" = next_attempts,
            "lockedUntil" = null,
            "lastUpdatedAt" = now()
        where "email" = lower(p_email);
    end if;
  end if;

  return query select * from public.pip_login_status(p_email);
end; $$;

create or replace function public.pip_login_success(p_email text)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.loginAttempts where "email" = lower(p_email);
end; $$;

revoke all on function public.pip_login_status(text) from public, anon, authenticated;
revoke all on function public.pip_login_failure(text) from public, anon, authenticated;
revoke all on function public.pip_login_success(text) from public, anon, authenticated;
grant execute on function public.pip_login_status(text) to service_role;
grant execute on function public.pip_login_failure(text) to service_role;
grant execute on function public.pip_login_success(text) to service_role;
