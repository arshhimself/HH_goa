create table if not exists public.passes (
  id text primary key,
  serial integer not null unique,
  format text not null check (format in ('pfp', 'pass')),
  image_url text not null,
  og_url text not null,
  name text not null default '',
  title text not null default '',
  role text not null default '',
  stack text not null default '',
  handle text not null default '',
  theme text not null default 'sunrise',
  frame_style text not null default 'credential',
  photo_tone text not null default 'natural',
  detail_density text not null default 'standard',
  created_at_ms bigint not null,
  created_at timestamptz not null default now()
);

create table if not exists public.pass_counters (
  name text primary key,
  value integer not null
);

insert into public.pass_counters (name, value)
values ('hhgoa_serial', 246)
on conflict (name) do nothing;

create or replace function public.hhgoa_next_serial()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  next_value integer;
begin
  update public.pass_counters
  set value = value + 1
  where name = 'hhgoa_serial'
  returning value into next_value;

  if next_value is null then
    insert into public.pass_counters (name, value)
    values ('hhgoa_serial', 247)
    returning value into next_value;
  end if;

  return next_value;
end;
$$;

alter table public.passes enable row level security;
alter table public.pass_counters enable row level security;

drop policy if exists "public read passes" on public.passes;
create policy "public read passes"
on public.passes for select
using (true);
