-- Étape 1 : éditions, catégories, membres du comité, journal

create type public.role_membre as enum ('admin', 'officiel', 'benevole');

create table public.editions (
  id uuid primary key default gen_random_uuid(),
  annee int not null unique,
  numero int not null,
  date_course date not null,
  lieu text not null,
  ouverture_inscriptions timestamptz,
  date_limite date,
  active boolean not null default false,
  created_at timestamptz not null default now()
);
-- Une seule édition active à la fois
create unique index editions_une_active on public.editions (active) where active;

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references public.editions (id) on delete cascade,
  code text not null,
  nom text not null,
  discipline text not null check (discipline in ('VTT', 'MX', 'NEIGE', 'SXS', 'R3', 'KIDS')),
  niveau text check (niveau in ('Débutant', 'Inter', 'Pro')),
  groupe_course text,                       -- ex. 'mxp' : même course, classements séparés
  prix numeric(6, 2) not null default 25 check (prix >= 0),
  actif boolean not null default true,
  ordre int not null default 0,
  -- Format de course
  format text not null default 'auto' check (format in ('auto', 'heats', 'qualif')),
  seuil int not null default 25 check (seuil > 0),
  max_par_vague int not null default 10 check (max_par_vague > 0),
  nb_qualifs int not null default 2,
  qualifies_directs int not null default 3,
  repeches int not null default 2,
  places_finale int not null default 10,
  finale_b boolean not null default false,
  -- Bourses
  bourse_pct numeric(5, 2) not null default 4 check (bourse_pct >= 0 and bourse_pct <= 100),
  partage int[] not null default '{50,30,20}',
  bourse_ajust numeric(8, 2)[],            -- montants ajustés à la main (1er, 2e, 3e), null = calculé
  created_at timestamptz not null default now(),
  unique (edition_id, code)
);

-- Paires de catégories de niveaux différents permises ensemble (ex. Motoneige Inter + Pro)
create table public.categories_compatibles (
  categorie_a uuid not null references public.categories (id) on delete cascade,
  categorie_b uuid not null references public.categories (id) on delete cascade,
  primary key (categorie_a, categorie_b),
  check (categorie_a <> categorie_b)
);

create table public.membres (
  user_id uuid primary key references auth.users (id) on delete cascade,
  nom text,
  role public.role_membre not null,
  created_at timestamptz not null default now()
);

create table public.journal (
  id bigint generated always as identity primary key,
  user_id uuid default auth.uid(),
  table_nom text not null,
  action text not null,
  ligne_id uuid,
  avant jsonb,
  apres jsonb,
  created_at timestamptz not null default now()
);

-- Fonctions de rôle (security definer pour éviter la récursion RLS)
create or replace function public.role_courant()
returns public.role_membre
language sql stable security definer set search_path = ''
as $$ select role from public.membres where user_id = (select auth.uid()) $$;

create or replace function public.est_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce((select role = 'admin' from public.membres where user_id = (select auth.uid())), false) $$;

-- Journal automatique
create or replace function public.journaliser()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.journal (table_nom, action, ligne_id, avant, apres)
  values (
    tg_table_name, tg_op,
    coalesce((to_jsonb(new) ->> 'id')::uuid, (to_jsonb(old) ->> 'id')::uuid),
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end
  );
  return coalesce(new, old);
end $$;

create trigger journal_editions after insert or update or delete on public.editions
  for each row execute function public.journaliser();
create trigger journal_categories after insert or update or delete on public.categories
  for each row execute function public.journaliser();

-- Sécurité (RLS)
alter table public.editions enable row level security;
alter table public.categories enable row level security;
alter table public.categories_compatibles enable row level security;
alter table public.membres enable row level security;
alter table public.journal enable row level security;

create policy "Lecture publique" on public.editions for select to anon, authenticated using (true);
create policy "Admins modifient" on public.editions for all to authenticated
  using ((select public.est_admin())) with check ((select public.est_admin()));

create policy "Lecture publique" on public.categories for select to anon, authenticated using (true);
create policy "Admins modifient" on public.categories for all to authenticated
  using ((select public.est_admin())) with check ((select public.est_admin()));

create policy "Lecture publique" on public.categories_compatibles for select to anon, authenticated using (true);
create policy "Admins modifient" on public.categories_compatibles for all to authenticated
  using ((select public.est_admin())) with check ((select public.est_admin()));

create policy "Voir son rôle ou admin" on public.membres for select to authenticated
  using (user_id = (select auth.uid()) or (select public.est_admin()));
create policy "Admins gèrent" on public.membres for all to authenticated
  using ((select public.est_admin())) with check ((select public.est_admin()));

create policy "Admins lisent" on public.journal for select to authenticated using ((select public.est_admin()));

-- Accès API (l'octroi automatique est désactivé sur ce projet)
grant usage on schema public to anon, authenticated;
grant select on public.editions, public.categories, public.categories_compatibles to anon, authenticated;
grant insert, update, delete on public.editions, public.categories, public.categories_compatibles to authenticated;
grant select, insert, update, delete on public.membres to authenticated;
grant select on public.journal to authenticated;
revoke execute on function public.journaliser() from public, anon, authenticated;
grant execute on function public.est_admin(), public.role_courant() to authenticated;
