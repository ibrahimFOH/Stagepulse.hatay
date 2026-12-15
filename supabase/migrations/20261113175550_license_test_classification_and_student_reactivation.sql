
alter table public.sesm_license_keys
  add column if not exists license_kind text not null default 'unclassified'
  check (license_kind in ('sale','test','unclassified'));

update public.sesm_license_keys
set license_kind = 'test'
where notes = 'STAGEPULSE_EDUCATION_TEST'
  and license_kind <> 'test';

update public.sesm_students s
set is_active = true, updated_at = now()
from public.sesm_license_keys l
where l.id = s.license_id
  and l.license_kind = 'test'
  and s.is_active = false;

update public.sesm_license_keys
set is_active = true
where license_kind = 'test'
  and is_active = false;
