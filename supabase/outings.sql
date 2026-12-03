-- PicNiche : Sorties (trouver quelqu'un pour aller sur un spot / être pris en photo).
-- À coller une fois dans Supabase > SQL Editor > Run (après schema.sql).

create table public.outings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  spot_id text not null check (char_length(spot_id) between 1 and 80),
  spot_name text not null check (char_length(spot_name) between 1 and 80),
  city text not null check (city in ('lyon', 'paris', 'marseille')),
  starts_at timestamptz not null,
  looking_for text not null check (looking_for in ('company', 'photographer', 'both')),
  message text not null default '' check (char_length(message) <= 500),
  max_people int not null default 3 check (max_people between 1 and 10),
  cancelled boolean not null default false,
  created_at timestamptz not null default now()
);
create index outings_city_date on public.outings (city, starts_at);

create table public.outing_members (
  outing_id uuid not null references public.outings(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  primary key (outing_id, user_id)
);

create table public.outing_messages (
  id bigint generated always as identity primary key,
  outing_id uuid not null references public.outings(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index outing_messages_outing on public.outing_messages (outing_id, created_at);

create table public.reports (
  id bigint generated always as identity primary key,
  reporter_id uuid not null default auth.uid() references auth.users on delete cascade,
  outing_id uuid references public.outings(id) on delete set null,
  reported_user uuid references public.profiles(id) on delete set null,
  reason text not null check (char_length(reason) between 1 and 500),
  created_at timestamptz not null default now()
);

-- Fonctions d'accès (security definer : évite les boucles entre règles).
create function public.is_outing_owner(oid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.outings where id = oid and user_id = auth.uid())
$$;
create function public.is_outing_member(oid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_outing_owner(oid) or exists (
    select 1 from public.outing_members where outing_id = oid and user_id = auth.uid() and status = 'accepted'
  )
$$;
-- Nombre de participants acceptés, lisible par tous les membres connectés (colonne calculée).
create function public.accepted_count(o public.outings) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.outing_members where outing_id = o.id and status = 'accepted'
$$;

alter table public.outings enable row level security;
create policy "sorties visibles par les membres" on public.outings for select to authenticated using (true);
create policy "creer une sortie" on public.outings for insert to authenticated
  with check (auth.uid() = user_id and starts_at > now() and not cancelled);
create policy "modifier sa sortie" on public.outings for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "supprimer une sortie" on public.outings for delete using (auth.uid() = user_id or public.is_admin());

alter table public.outing_members enable row level security;
create policy "voir les participants" on public.outing_members for select
  using (auth.uid() = user_id or public.is_outing_member(outing_id));
create policy "demander a venir" on public.outing_members for insert to authenticated
  with check (auth.uid() = user_id and status = 'pending' and not public.is_outing_owner(outing_id));
create policy "accepter ou refuser" on public.outing_members for update using (public.is_outing_owner(outing_id));
create policy "quitter ou retirer" on public.outing_members for delete
  using (auth.uid() = user_id or public.is_outing_owner(outing_id));

alter table public.outing_messages enable row level security;
create policy "lire la discussion" on public.outing_messages for select using (public.is_outing_member(outing_id));
create policy "ecrire dans la discussion" on public.outing_messages for insert to authenticated
  with check (auth.uid() = user_id and public.is_outing_member(outing_id));
create policy "effacer son message" on public.outing_messages for delete using (auth.uid() = user_id or public.is_admin());

alter table public.reports enable row level security;
create policy "signaler" on public.reports for insert to authenticated with check (auth.uid() = reporter_id);
create policy "lire les signalements" on public.reports for select using (public.is_admin());
