-- Pisahkan NISN ke tabel sendiri agar tidak terbaca role kepala_smk lewat API.
--
-- PERINGATAN URUTAN: jalankan file ini HANYA berurutan dengan deploy aplikasi
-- yang sudah membaca/menulis public.taruna_nisn. Aplikasi versi sebelum migrasi
-- ini mengirim kolom nisn ke tabel taruna dan akan gagal setelah kolom di-drop.
-- Urutan aman: (1) jalankan SQL ini di Supabase SQL Editor, (2) deploy aplikasi
-- yang sudah mendukung taruna_nisn — dalam jendela singkat yang sama.

create table if not exists public.taruna_nisn (
  "tarunaId" uuid primary key references public.taruna(id) on delete cascade,
  "nisn" text not null check ("nisn" ~ '^[0-9]{10}$')
);
create unique index if not exists taruna_nisn_nisn_unique on public.taruna_nisn ("nisn");

insert into public.taruna_nisn ("tarunaId", "nisn")
select "id", "nisn" from public.taruna
on conflict ("tarunaId") do nothing;

-- Trigger immutable lama mereferensikan kolom nisn: buat ulang tanpanya sebelum drop.
create or replace function public.pip_taruna_immutable()
returns trigger language plpgsql as $$
begin
  if new."createdAt" <> old."createdAt" then
    raise exception 'createdAt is immutable';
  end if;
  if not public.pip_is_admin() then
    if new."nama" <> old."nama"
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

-- NISN adalah master data: hanya admin boleh mengubah.
create or replace function public.pip_taruna_nisn_immutable()
returns trigger language plpgsql as $$
begin
  if not public.pip_is_admin() then
    raise exception 'only admin may change nisn';
  end if;
  return new;
end; $$;

drop trigger if exists taruna_nisn_immutable on public.taruna_nisn;
create trigger taruna_nisn_immutable before update on public.taruna_nisn
  for each row execute function public.pip_taruna_nisn_immutable();

alter table public.taruna drop column "nisn";

alter table public.taruna_nisn enable row level security;

drop policy if exists taruna_nisn_select on public.taruna_nisn;
create policy taruna_nisn_select on public.taruna_nisn for select to authenticated using (
  public.pip_is_admin()
  or (
    public.pip_is_wali_kelas()
    and exists (
      select 1 from public.taruna t
      where t."id" = "tarunaId" and t."kelas" = public.pip_my_class()
    )
  )
);

drop policy if exists taruna_nisn_write_admin on public.taruna_nisn;
create policy taruna_nisn_write_admin on public.taruna_nisn for all to authenticated
  using (public.pip_is_admin()) with check (public.pip_is_admin());

grant select, insert, update, delete on public.taruna_nisn to authenticated;
-- service_role bypass RLS tapi tetap butuh privilege tabel.
grant all on public.taruna_nisn to service_role;
