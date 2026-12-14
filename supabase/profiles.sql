-- Happy Labs: full profiles (display name, avatar, banner, theme, privacy, last seen).
-- Run once in Supabase > SQL Editor.

alter table public.profiles
  add column if not exists display_name text check (char_length(display_name) <= 32),
  add column if not exists bio text check (char_length(bio) <= 240),
  add column if not exists status text check (char_length(status) <= 60),
  add column if not exists pronouns text check (char_length(pronouns) <= 24),
  add column if not exists location text check (char_length(location) <= 40),
  add column if not exists fav_game text check (char_length(fav_game) <= 40),
  add column if not exists accent text check (accent ~ '^#[0-9a-fA-F]{6}$'),
  add column if not exists banner_kind text check (char_length(banner_kind) <= 40),
  add column if not exists banner_url text check (char_length(banner_url) <= 300000),
  add column if not exists avatar_url text check (char_length(avatar_url) <= 60000),
  add column if not exists avatar_emoji text check (char_length(avatar_emoji) <= 8),
  add column if not exists avatar_bg text check (avatar_bg ~ '^#[0-9a-fA-F]{6}$'),
  add column if not exists avatar_ring text check (char_length(avatar_ring) <= 12),
  add column if not exists card_style text check (char_length(card_style) <= 12),
  add column if not exists snow boolean not null default true,
  add column if not exists links jsonb not null default '[]'::jsonb,
  add column if not exists show_online boolean not null default true,
  add column if not exists last_seen timestamptz;

drop policy if exists "update own profile" on public.profiles;
create policy "update own profile" on public.profiles for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update on public.profiles to authenticated;
