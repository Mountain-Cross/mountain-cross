-- Étape 2 : inscriptions en ligne, numéros, autorisations parentales, signatures

alter table public.editions add column if not exists conservation_annees int not null default 3;

create table public.inscriptions (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references public.editions (id),
  code text not null unique,                 -- code court du QR (ex. K7Q2M9XA)
  prenom text not null,
  nom text not null,
  date_naissance date not null,
  ville text not null,
  province text not null,
  telephone text not null,
  courriel text not null,
  urgence_nom text not null,
  urgence_tel text not null,
  club text,
  commanditaire text,
  mineur boolean not null,
  montant_total numeric(8, 2) not null,
  statut_paiement text not null default 'Non payé'
    check (statut_paiement in ('Non payé', 'Payé comptant', 'Exempté', 'Commandité')),
  present boolean not null default false,
  guide_lu boolean not null,
  test boolean not null default false,       -- inscription d'essai faite par un admin avant l'ouverture
  conserver_jusqua date not null,
  created_at timestamptz not null default now()
);

create table public.inscription_categories (
  id uuid primary key default gen_random_uuid(),
  inscription_id uuid not null references public.inscriptions (id) on delete cascade,
  edition_id uuid not null references public.editions (id),
  categorie_id uuid not null references public.categories (id),
  cle_course text not null,                  -- groupe_course ou id de la catégorie : numéros uniques par course
  numero text not null check (numero ~ '^[A-Z0-9]{1,4}$'),
  prix numeric(6, 2) not null,
  unique (inscription_id, cle_course),
  unique (edition_id, cle_course, numero)
);

create table public.autorisations_parentales (
  inscription_id uuid primary key references public.inscriptions (id) on delete cascade,
  nom text not null,
  telephone text not null,
  courriel text not null,
  nom2 text,
  courriel2 text,
  jeton text not null unique,
  signee boolean not null default false
);

create table public.signatures (
  id uuid primary key default gen_random_uuid(),
  inscription_id uuid not null references public.inscriptions (id) on delete cascade,
  signataire text not null check (signataire in ('participant', 'parent')),
  nom_tape text not null,
  courriel text,
  cases jsonb not null,
  dessin text,                               -- signature manuscrite facultative (image PNG en data URL)
  ip text,
  navigateur text,
  version text not null,
  texte_sha256 text not null,
  signe_le timestamptz not null default now(),
  unique (inscription_id, signataire)
);

create index on public.inscriptions (edition_id);
create index on public.inscription_categories (categorie_id);

alter table public.inscriptions enable row level security;
alter table public.inscription_categories enable row level security;
alter table public.autorisations_parentales enable row level security;
alter table public.signatures enable row level security;

-- Aucune politique pour anon : le public passe uniquement par le serveur du site.
create policy "Équipe lit" on public.inscriptions for select to authenticated using ((select public.role_courant()) is not null);
create policy "Admins modifient" on public.inscriptions for update to authenticated using ((select public.est_admin())) with check ((select public.est_admin()));
create policy "Admins suppriment" on public.inscriptions for delete to authenticated using ((select public.est_admin()));
create policy "Équipe lit" on public.inscription_categories for select to authenticated using ((select public.role_courant()) is not null);
create policy "Équipe lit" on public.autorisations_parentales for select to authenticated using ((select public.role_courant()) is not null);
create policy "Équipe lit" on public.signatures for select to authenticated using ((select public.role_courant()) is not null);

grant select, update, delete on public.inscriptions to authenticated;
grant select on public.inscription_categories, public.autorisations_parentales, public.signatures to authenticated;
grant all on public.inscriptions, public.inscription_categories, public.autorisations_parentales, public.signatures to service_role;

create trigger journal_inscriptions after update or delete on public.inscriptions
  for each row execute function public.journaliser();

-- Numéros déjà pris pour une course (aucun renseignement personnel)
create or replace function public.numeros_pris(p_categorie uuid)
returns setof text
language sql stable security definer set search_path = ''
as $$
  select ic.numero from public.inscription_categories ic
  join public.categories c on c.id = p_categorie
  where ic.edition_id = c.edition_id and ic.cle_course = coalesce(c.groupe_course, c.id::text)
$$;
grant execute on function public.numeros_pris(uuid) to anon, authenticated, service_role;

-- Création atomique d'une inscription. p : jsonb
-- { pilote: {...}, choix: [{categorie_id, numero|null}], parent: {...}|null, signature: {...}, test: bool }
create or replace function public.creer_inscription(p jsonb)
returns table (inscription_id uuid, code text, jeton text)
language plpgsql security definer set search_path = ''
as $$
declare
  v_ed public.editions;
  v_pil jsonb := p -> 'pilote';
  v_naiss date := (v_pil ->> 'date_naissance')::date;
  v_mineur boolean;
  v_id uuid;
  v_code text;
  v_jeton text;
  v_total numeric := 0;
  v_choix jsonb;
  v_cat public.categories;
  v_cle text;
  v_num text;
  v_ids uuid[] := '{}';
begin
  select * into v_ed from public.editions where active;
  if v_ed.id is null then raise exception 'AUCUNE_EDITION'; end if;
  if not coalesce((p ->> 'test')::boolean, false) then
    if v_ed.ouverture_inscriptions is null or now() < v_ed.ouverture_inscriptions then raise exception 'FERME'; end if;
    if v_ed.date_limite is not null and (now() at time zone 'America/Toronto')::date > v_ed.date_limite then raise exception 'FERME'; end if;
  end if;
  v_mineur := v_naiss + interval '18 years' > v_ed.date_course;
  if v_mineur and jsonb_typeof(p -> 'parent') is distinct from 'object' then raise exception 'PARENT_REQUIS'; end if;
  if jsonb_array_length(coalesce(p -> 'choix', '[]')) = 0 then raise exception 'AUCUNE_CATEGORIE'; end if;

  -- Validation des combinaisons de catégories
  select array_agg((e ->> 'categorie_id')::uuid) into v_ids from jsonb_array_elements(p -> 'choix') e;
  if exists (
    select 1 from public.categories a join public.categories b on a.id < b.id
    where a.id = any (v_ids) and b.id = any (v_ids)
      and (
        (a.groupe_course is not null and a.groupe_course = b.groupe_course)
        or (a.discipline = b.discipline and a.niveau is not null and b.niveau is not null and a.niveau <> b.niveau
            and not exists (select 1 from public.categories_compatibles cc
                            where (cc.categorie_a = a.id and cc.categorie_b = b.id) or (cc.categorie_a = b.id and cc.categorie_b = a.id)))
      )
  ) then raise exception 'CATEGORIES_INCOMPATIBLES'; end if;

  loop
    v_code := substr(translate(upper(encode(extensions.gen_random_bytes(12), 'base64')), '+/=OI01', ''), 1, 8);
    exit when length(v_code) = 8 and not exists (select 1 from public.inscriptions i where i.code = v_code);
  end loop;

  insert into public.inscriptions (edition_id, code, prenom, nom, date_naissance, ville, province, telephone, courriel,
    urgence_nom, urgence_tel, club, commanditaire, mineur, montant_total, guide_lu, test, conserver_jusqua)
  values (v_ed.id, v_code, v_pil ->> 'prenom', v_pil ->> 'nom', v_naiss, v_pil ->> 'ville', v_pil ->> 'province',
    v_pil ->> 'telephone', lower(v_pil ->> 'courriel'), v_pil ->> 'urgence_nom', v_pil ->> 'urgence_tel',
    nullif(v_pil ->> 'club', ''), nullif(v_pil ->> 'commanditaire', ''), v_mineur, 0, true,
    coalesce((p ->> 'test')::boolean, false), (v_ed.date_course + make_interval(years => v_ed.conservation_annees))::date)
  returning id into v_id;

  for v_choix in select * from jsonb_array_elements(p -> 'choix') loop
    select * into v_cat from public.categories where id = (v_choix ->> 'categorie_id')::uuid and edition_id = v_ed.id and actif;
    if v_cat.id is null then raise exception 'CATEGORIE_INVALIDE'; end if;
    v_cle := coalesce(v_cat.groupe_course, v_cat.id::text);
    v_num := upper(nullif(v_choix ->> 'numero', ''));
    if v_num is null then
      -- Plus petit numéro libre de 0 à 999 (verrou pour éviter deux attributions simultanées)
      perform pg_advisory_xact_lock(hashtext(v_ed.id::text || v_cle));
      select n::text into v_num from generate_series(0, 999) n
      where n::text not in (select ic.numero from public.inscription_categories ic where ic.edition_id = v_ed.id and ic.cle_course = v_cle)
      order by n limit 1;
      if v_num is null then raise exception 'PLUS_DE_NUMERO'; end if;
    end if;
    begin
      insert into public.inscription_categories (inscription_id, edition_id, categorie_id, cle_course, numero, prix)
      values (v_id, v_ed.id, v_cat.id, v_cle, v_num, v_cat.prix);
    exception when unique_violation then
      raise exception 'NUMERO_PRIS:%:%', v_cat.nom, v_num;
    end;
    v_total := v_total + v_cat.prix;
  end loop;
  update public.inscriptions set montant_total = v_total where id = v_id;

  insert into public.signatures (inscription_id, signataire, nom_tape, courriel, cases, dessin, ip, navigateur, version, texte_sha256)
  select v_id, 'participant', s ->> 'nom_tape', lower(v_pil ->> 'courriel'), s -> 'cases', s ->> 'dessin', s ->> 'ip',
         s ->> 'navigateur', s ->> 'version', s ->> 'texte_sha256'
  from (select p -> 'signature' as s) x;

  if v_mineur then
    v_jeton := translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/=', '-_');
    insert into public.autorisations_parentales (inscription_id, nom, telephone, courriel, nom2, courriel2, jeton)
    values (v_id, p -> 'parent' ->> 'nom', p -> 'parent' ->> 'telephone', lower(p -> 'parent' ->> 'courriel'),
            nullif(p -> 'parent' ->> 'nom2', ''), nullif(lower(p -> 'parent' ->> 'courriel2'), ''), v_jeton);
  end if;

  return query select v_id, v_code, v_jeton;
end $$;
revoke execute on function public.creer_inscription(jsonb) from public, anon, authenticated;
grant execute on function public.creer_inscription(jsonb) to service_role;
