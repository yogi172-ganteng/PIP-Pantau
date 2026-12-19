-- Index untuk mempercepat pembersihan berkala entri lama pada loginAttempts.
-- Migrasi ini murni aditif dan aman dijalankan tanpa downtime.
create index if not exists login_attempts_last_updated_at_idx
  on public.loginAttempts ("lastUpdatedAt" desc);
