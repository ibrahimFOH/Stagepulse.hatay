create policy sesm_session_events_deny_client
on public.sesm_session_events
for all
to anon, authenticated
using (false)
with check (false);
