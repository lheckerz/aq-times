-- Crawler intake for Tournaments & Events. The daily crawler (api/crawl-events.js) calls this with the shared AI secret.
-- Trusted structured sources go live; anything AI-extracted from news/search waits as 'pending' for an admin.
create or replace function public.events_ingest(p_secret text, p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r jsonb; n_new int := 0; n_skip int := 0; v_src text; v_reg text;
begin
  if p_secret is null or p_secret <> (select value from private_config where key = 'ai_secret') then
    raise exception 'forbidden';
  end if;
  for r in select * from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) loop
   begin
    v_src := coalesce(r->>'source_url', ''); v_reg := coalesce(r->>'reg_url', '');
    if coalesce(r->>'title','') = '' or (r->>'start_date') is null or (r->>'start_date')::date < current_date
       or (v_src <> '' and exists (select 1 from events where source_url = v_src or reg_url = v_src))
       or (v_reg <> '' and exists (select 1 from events where reg_url = v_reg)) then
      n_skip := n_skip + 1; continue;
    end if;
    insert into events (title, sport, level, start_date, end_date, city, state, country, venue, organizer, description, reg_url, info_url, contact, reg_deadline, fee, source, source_url, status)
    values (left(r->>'title', 200),
      case when r->>'sport' in ('badminton','pickleball','tennis','multi') then r->>'sport' else 'badminton' end,
      case when r->>'level' in ('community','state','national','international','world') then r->>'level' else 'community' end,
      (r->>'start_date')::date, nullif(r->>'end_date','')::date,
      coalesce(r->>'city',''), coalesce(r->>'state',''), coalesce(nullif(upper(r->>'country'),''),'MY'),
      left(coalesce(r->>'venue',''),200), left(coalesce(r->>'organizer',''),200), left(coalesce(r->>'description',''),600),
      v_reg, coalesce(r->>'info_url',''), left(coalesce(r->>'contact',''),120), nullif(r->>'reg_deadline','')::date, left(coalesce(r->>'fee',''),80),
      'crawler', v_src, case when r->>'status' = 'published' then 'published' else 'pending' end)
    on conflict do nothing;
    if found then n_new := n_new + 1; else n_skip := n_skip + 1; end if;
   exception when others then n_skip := n_skip + 1;
   end;
  end loop;
  return jsonb_build_object('added', n_new, 'skipped', n_skip);
end $$;
revoke all on function public.events_ingest(text, jsonb) from public;
grant execute on function public.events_ingest(text, jsonb) to anon, authenticated;
