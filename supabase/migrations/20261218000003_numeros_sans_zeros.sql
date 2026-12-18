-- 0004, 004, 04 et 4 sont le même numéro : l'affichage garde les zéros, l'unicité les ignore.
alter table public.inscription_categories
  add column if not exists numero_cle text generated always as (coalesce(nullif(ltrim(numero, '0'), ''), '0')) stored;
alter table public.inscription_categories drop constraint if exists inscription_categories_edition_id_cle_course_numero_key;
create unique index if not exists inscription_categories_numero_unique
  on public.inscription_categories (edition_id, cle_course, numero_cle);

-- Retourne les numéros pris sous leur forme sans zéros au début
create or replace function public.numeros_pris(p_categorie uuid)
returns setof text
language sql stable security definer set search_path = ''
as $$
  select ic.numero_cle from public.inscription_categories ic
  join public.categories c on c.id = p_categorie
  where ic.edition_id = c.edition_id and ic.cle_course = coalesce(c.groupe_course, c.id::text)
$$;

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

  insert into public.inscriptions (edition_id, code, prenom, nom, date_naissance, adresse, code_postal, pays, ville, province, telephone, courriel,
    urgence_nom, urgence_tel, club, commanditaire, mineur, montant_total, guide_lu, test, conserver_jusqua)
  values (v_ed.id, v_code, v_pil ->> 'prenom', v_pil ->> 'nom', v_naiss, v_pil ->> 'adresse', v_pil ->> 'code_postal', v_pil ->> 'pays', v_pil ->> 'ville', v_pil ->> 'province',
    v_pil ->> 'telephone', lower(v_pil ->> 'courriel'), v_pil ->> 'urgence_nom', v_pil ->> 'urgence_tel',
    nullif(v_pil ->> 'club', ''), nullif(v_pil ->> 'commanditaire', ''), v_mineur, 0, true,
    coalesce((p ->> 'test')::boolean, false), (v_ed.date_course + make_interval(years => v_ed.conservation_annees))::date)
  returning id into v_id;

  for v_choix in select * from jsonb_array_elements(p -> 'choix') loop
    select * into v_cat from public.categories where id = (v_choix ->> 'categorie_id')::uuid and edition_id = v_ed.id and actif;
    if v_cat.id is null then raise exception 'CATEGORIE_INVALIDE'; end if;
    v_cle := coalesce(v_cat.groupe_course, v_cat.id::text);
    v_num := upper(nullif(v_choix ->> 'numero', ''));
    if v_num is not null then
      perform pg_advisory_xact_lock(hashtext(v_ed.id::text || v_cle));
    end if;
    if v_num is null then
      -- Plus petit numéro libre de 0 à 999 (verrou pour éviter deux attributions simultanées)
      perform pg_advisory_xact_lock(hashtext(v_ed.id::text || v_cle));
      select n::text into v_num from generate_series(0, 999) n
      where n::text not in (select ic.numero_cle from public.inscription_categories ic where ic.edition_id = v_ed.id and ic.cle_course = v_cle)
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
