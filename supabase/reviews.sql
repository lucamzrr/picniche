-- PicNiche : avis sur les spots (une note de 1 à 5 + un commentaire par membre et par spot).
-- À coller une fois dans Supabase > SQL Editor > Run (après schema.sql).

create table public.spot_reviews (
  spot_id text not null check (char_length(spot_id) between 1 and 80),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  comment text not null default '' check (char_length(comment) <= 600),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (spot_id, user_id)
);
create index spot_reviews_spot on public.spot_reviews (spot_id, created_at desc);

alter table public.spot_reviews enable row level security;
create policy "avis visibles par tous" on public.spot_reviews for select using (true);
create policy "donner son avis" on public.spot_reviews for insert to authenticated with check (auth.uid() = user_id);
create policy "modifier son avis" on public.spot_reviews for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "supprimer un avis" on public.spot_reviews for delete using (auth.uid() = user_id or public.is_admin());

