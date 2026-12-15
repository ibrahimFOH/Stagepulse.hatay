
alter table public.sesm_session_events
  add column if not exists device_hash text
  check (device_hash is null or device_hash ~ '^[0-9a-f]{64}$');

create index if not exists sesm_session_events_device_last_seen_idx
  on public.sesm_session_events (device_hash, created_at desc)
  where device_hash is not null;

create index if not exists sesm_license_keys_kind_created_idx
  on public.sesm_license_keys (license_kind, created_at desc);
