-- Tambahkan privilege service_role pada taruna_nisn (terlewat saat 0002 pertama dijalankan).
-- service_role bypass RLS tetapi tetap membutuhkan GRANT tabel.
grant all on public.taruna_nisn to service_role;
