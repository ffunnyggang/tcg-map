-- FUNY PIN binder trading MVP — private prices, safe public projection via a narrow RPC.
-- The original binder page/photo JSON is not modified.
create table if not exists public.binder_trade_settings (
  binder_id uuid primary key references public.binders(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  purpose text not null default 'collection'
    check (purpose in ('collection','sale','trade','both')),
  price_public boolean not null default false,
  updated_at timestamptz not null default now()
);
create table if not exists public.binder_card_entries (
  binder_id uuid not null references public.binders(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  page_id text not null check (char_length(page_id) between 1 and 64),
  image_path text not null check (char_length(image_path) between 1 and 512),
  slot smallint not null check (slot between 1 and 12),
  price_krw integer check (price_krw between 0 and 1000000000),
  price_visible boolean not null default false,
  status text not null default 'collection'
    check (status in ('collection','sale','trade','both','done')),
  note text not null default '' check (char_length(note)<=200),
  updated_at timestamptz not null default now(),
  primary key (binder_id,page_id,slot)
);
create index if not exists binder_card_entries_owner_idx
  on public.binder_card_entries(user_id,binder_id);

alter table public.binder_trade_settings enable row level security;
alter table public.binder_card_entries enable row level security;

create policy binder_trade_settings_own_select on public.binder_trade_settings
  for select to authenticated
  using (user_id=(select auth.uid())
    and exists (select 1 from public.binders b where b.id=binder_id and b.user_id=(select auth.uid())));
create policy binder_trade_settings_own_insert on public.binder_trade_settings
  for insert to authenticated
  with check (user_id=(select auth.uid())
    and exists (select 1 from public.binders b where b.id=binder_id and b.user_id=(select auth.uid())));
create policy binder_trade_settings_own_update on public.binder_trade_settings
  for update to authenticated
  using (user_id=(select auth.uid())
    and exists (select 1 from public.binders b where b.id=binder_id and b.user_id=(select auth.uid())))
  with check (user_id=(select auth.uid())
    and exists (select 1 from public.binders b where b.id=binder_id and b.user_id=(select auth.uid())));
create policy binder_trade_settings_own_delete on public.binder_trade_settings
  for delete to authenticated using (user_id=(select auth.uid()));

create policy binder_card_entries_own_select on public.binder_card_entries
  for select to authenticated
  using (user_id=(select auth.uid())
    and exists (select 1 from public.binders b where b.id=binder_id and b.user_id=(select auth.uid())));
create policy binder_card_entries_own_insert on public.binder_card_entries
  for insert to authenticated
  with check (user_id=(select auth.uid())
    and exists (select 1 from public.binders b where b.id=binder_id and b.user_id=(select auth.uid())));
create policy binder_card_entries_own_update on public.binder_card_entries
  for update to authenticated
  using (user_id=(select auth.uid())
    and exists (select 1 from public.binders b where b.id=binder_id and b.user_id=(select auth.uid())))
  with check (user_id=(select auth.uid())
    and exists (select 1 from public.binders b where b.id=binder_id and b.user_id=(select auth.uid())));
create policy binder_card_entries_own_delete on public.binder_card_entries
  for delete to authenticated using (user_id=(select auth.uid()));

revoke all on public.binder_trade_settings, public.binder_card_entries from public, anon, authenticated;
grant select,insert,update,delete on public.binder_trade_settings to authenticated;
grant select,insert,update,delete on public.binder_card_entries to authenticated;

-- A public RPC is necessary here: RLS protects the owner's private price rows,
-- but the guest viewer needs a strictly whitelisted, redacted projection.
create or replace function public.binder_public_trade(p_binder uuid)
returns jsonb
language sql stable security definer set search_path=''
as $$
  select jsonb_build_object(
    'purpose',coalesce(s.purpose,'collection'),
    'price_public',coalesce(s.price_public,false),
    'cards',coalesce((
      select jsonb_agg(jsonb_build_object(
        'page_id',c.page_id,
        'slot',c.slot,
        'status',c.status,
        'note',c.note,
        'price_krw',case
          when coalesce(s.price_public,false) and c.price_visible then c.price_krw
          else null end
      ) order by c.page_id,c.slot)
      from public.binder_card_entries c
      where c.binder_id=p.id and c.slot<=p.pockets
        and exists (
          select 1 from jsonb_array_elements(p.pages) pg
          where pg->>'id'=c.page_id and pg->>'path'=c.image_path
        )
    ),'[]'::jsonb)
  )
  from public.binder_publications p
  left join public.binder_trade_settings s on s.binder_id=p.id
  where p.id=p_binder and p.is_public and not p.hidden
  limit 1
$$;
revoke all on function public.binder_public_trade(uuid) from public;
grant execute on function public.binder_public_trade(uuid) to anon,authenticated;

create or replace function public.binder_public_trade_purposes(p_binders uuid[])
returns table (binder_id uuid, purpose text)
language sql stable security definer set search_path=''
as $$
  select p.id,coalesce(s.purpose,'collection')
  from public.binder_publications p
  left join public.binder_trade_settings s on s.binder_id=p.id
  where p.id=any(p_binders[1:40])
    and p.is_public and p.is_listed and not p.hidden
$$;
revoke all on function public.binder_public_trade_purposes(uuid[]) from public;
grant execute on function public.binder_public_trade_purposes(uuid[]) to anon,authenticated;
