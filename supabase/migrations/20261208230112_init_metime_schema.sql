create table if not exists public.watchlist (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  media_id integer not null,
  media_type text not null check (media_type in ('movie', 'tv')),
  payload jsonb not null,
  created_at timestamptz not null default now(),
  unique (user_id, media_id, media_type)
);

create table if not exists public.continue_watching (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  media_id integer not null,
  media_type text not null check (media_type in ('movie', 'tv')),
  season integer,
  episode integer,
  payload jsonb not null,
  watched_at timestamptz not null default now(),
  unique (user_id, media_id, media_type)
);

alter table public.watchlist enable row level security;
alter table public.continue_watching enable row level security;

create policy "Users manage own watchlist"
  on public.watchlist for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own watch history"
  on public.continue_watching for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);