-- Happy Labs: usernames, friends and game invites. Run once in Supabase > SQL Editor.

create table if not exists public.profiles (
  user_id uuid primary key references auth.users on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "signed in users can read profiles" on public.profiles for select to authenticated using (true);
create policy "add own profile" on public.profiles for insert to authenticated with check (auth.uid() = user_id);

create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester uuid not null references auth.users on delete cascade,
  addressee uuid not null references auth.users on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted')),
  created_at timestamptz not null default now(),
  check (requester <> addressee)
);
create unique index if not exists friendships_pair on public.friendships (least(requester, addressee), greatest(requester, addressee));
alter table public.friendships enable row level security;
create policy "see own friendships" on public.friendships for select to authenticated using (auth.uid() in (requester, addressee));
create policy "send friend request" on public.friendships for insert to authenticated with check (auth.uid() = requester and status = 'pending');
create policy "accept friend request" on public.friendships for update to authenticated using (auth.uid() = addressee) with check (auth.uid() = addressee);
create policy "remove friendship" on public.friendships for delete to authenticated using (auth.uid() in (requester, addressee));

create table if not exists public.game_invites (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references auth.users on delete cascade,
  to_user uuid not null references auth.users on delete cascade,
  game text not null,
  room text not null,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now()
);
alter table public.game_invites enable row level security;
create policy "see own invites" on public.game_invites for select to authenticated using (auth.uid() in (from_user, to_user));
create policy "invite a friend" on public.game_invites for insert to authenticated with check (
  auth.uid() = from_user and exists (
    select 1 from public.friendships f where f.status = 'accepted'
    and ((f.requester = auth.uid() and f.addressee = to_user) or (f.addressee = auth.uid() and f.requester = to_user))));
create policy "answer invite" on public.game_invites for update to authenticated using (auth.uid() = to_user) with check (auth.uid() = to_user);
create policy "cancel invite" on public.game_invites for delete to authenticated using (auth.uid() in (from_user, to_user));

alter publication supabase_realtime add table public.friendships, public.game_invites;

-- Data API access (newer Supabase projects need explicit grants)
grant usage on schema public to authenticated;
grant select, insert on public.profiles to authenticated;
grant select, insert, update, delete on public.friendships to authenticated;
grant select, insert, update, delete on public.game_invites to authenticated;
