-- Preserve the verified device identity on session audit events.
-- This is diagnostic metadata; license activations remain authoritative in
-- sesm_activations and license_core_devices.
create index if not exists sesm_session_events_device_lookup_idx
  on public.sesm_session_events (user_id, app_id, device_hash, created_at desc)
  where device_hash is not null;

comment on column public.sesm_session_events.device_hash is
  'SHA-256 device identifier captured with authenticated session verification; not an activation record.';
