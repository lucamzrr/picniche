-- PicNiche : comptes, favoris, propositions de spots.
-- À coller une fois dans Supabase > SQL Editor > Run.

-- Profils publics (pseudo + avatar), créés automatiquement à l'inscription.
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text not null check (char_length(username) between 1 and 30),
  avatar_url text check (avatar_url is null or avatar_url ~ '^https://'),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "profils visibles par tous" on public.profiles for select using (true);
create policy "modifier son profil" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username, avatar_url) values (
    new.id,
    left(coalesce(
      nullif(trim(new.raw_user_meta_data->>'username'), ''),
      nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
      nullif(trim(new.raw_user_meta_data->>'name'), ''),
      split_part(new.email, '@', 1),
      'Membre'
    ), 30),
    nullif(coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture'), '')
  );
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Équipe de modération.
create table public.admins (user_id uuid primary key references auth.users on delete cascade);
alter table public.admins enable row level security;
create policy "voir son statut" on public.admins for select using (auth.uid() = user_id);
create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid())
$$;

-- Favoris synchronisés.
create table public.favorites (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  spot_id text not null check (char_length(spot_id) between 1 and 80),
  created_at timestamptz not null default now(),
  primary key (user_id, spot_id)
);
alter table public.favorites enable row level security;
create policy "mes favoris" on public.favorites for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Propositions de spots (en attente de validation).
create table public.submissions (
  id text primary key check (id ~ '^[A-Za-z0-9_-]{1,60}$'),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  proposal jsonb not null check (pg_column_size(proposal) < 20000),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
alter table public.submissions enable row level security;
create policy "proposer un spot" on public.submissions for insert with check (auth.uid() = user_id and status = 'pending' and decided_at is null);
create policy "voir ses propositions" on public.submissions for select using (auth.uid() = user_id or public.is_admin());
create policy "moderer les propositions" on public.submissions for update using (public.is_admin());

-- Spots validés, visibles par tous.
create table public.community (
  id text primary key,
  author_id uuid references public.profiles(id) on delete set null,
  proposal jsonb not null,
  address_verified boolean not null default false,
  approved_at timestamptz not null default now()
);
alter table public.community enable row level security;
create policy "spots publics" on public.community for select using (true);
create policy "publier un spot" on public.community for insert with check (public.is_admin());
create policy "corriger un spot" on public.community for update using (public.is_admin());
create policy "retirer un spot" on public.community for delete using (public.is_admin());

-- Photos (spots proposés + avatars), 5 Mo max, chacun dans son dossier.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']);
create policy "envoyer ses photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
