-- Édition 2027 et ses 18 catégories (paramètres de course à confirmer par le comité)
insert into public.editions (annee, numero, date_course, lieu, date_limite, active)
values (2027, 33, '2027-03-13', 'Club de Ski Beauce, Vallée-Jonction', '2027-03-12', true);

insert into public.categories
  (edition_id, ordre, code, nom, discipline, niveau, groupe_course, prix, max_par_vague, nb_qualifs, qualifies_directs, repeches, places_finale, finale_b)
select e.id, c.ordre, c.code, c.nom, c.discipline, c.niveau, c.groupe_course, c.prix, c.mx, c.q, c.dir, c.rep, c.fin, c.fb
from public.editions e,
(values
  (1,  'vdr',    'VTT Débutant Amateur Open Rubber (2x4 Sport)', 'VTT',   'Débutant', null,  25, 10, 2, 3, 2, 10, true),
  (2,  'vdv',    'VTT Débutant Amateur Vissé (2x4 Sport)',       'VTT',   'Débutant', null,  25, 10, 2, 3, 2, 10, false),
  (3,  'vir',    'VTT Intermédiaire Open Rubber (2x4 Sport)',    'VTT',   'Inter',    null,  25, 10, 2, 3, 2, 10, true),
  (4,  'vpr',    'VTT Pro Open Rubber (2x4 Sport)',              'VTT',   'Pro',      null,  25,  8, 4, 2, 1, 12, true),
  (5,  'vpv',    'VTT Pro Open Vissé (2x4 Sport)',               'VTT',   'Pro',      null,  25, 10, 2, 3, 2, 10, false),
  (6,  'vfem',   'VTT Femmes Open Rubber',                       'VTT',   null,       null,  25, 10, 1, 5, 3,  8, false),
  (7,  'v4r',    'VTT 4x4 Open Rubber',                          'VTT',   null,       null,  25, 10, 1, 5, 3,  8, false),
  (8,  'v4v',    'VTT 4x4 Vissé',                                'VTT',   null,       null,  25, 10, 1, 5, 3,  8, false),
  (9,  'v400',   'VTT Sport 2x4 Rubber 400 et moins',            'VTT',   null,       null,  25, 10, 2, 3, 2, 10, false),
  (10, 'mxd',    'MX Débutant Open Amateur Vissé',               'MX',    'Débutant', null,  25, 10, 3, 2, 1, 10, true),
  (11, 'mxp250', 'MX Pro 250 Vissé',                             'MX',    'Pro',      'mxp', 25, 10, 2, 4, 2, 12, false),
  (12, 'mxp450', 'MX Pro 450 Vissé',                             'MX',    'Pro',      'mxp', 25, 10, 2, 4, 2, 12, false),
  (13, 'mni',    'Motoneige Inter (700 et moins)',               'NEIGE', 'Inter',    null,  25, 10, 2, 3, 2, 10, false),
  (14, 'mnp',    'Motoneige Pro Sport Open',                     'NEIGE', 'Pro',      null,  25, 10, 2, 3, 2, 10, false),
  (15, 'mvp',    'Motoneige Vieux-Pot Open',                     'NEIGE', null,       null,  10, 10, 1, 5, 3,  8, false),
  (16, 'sxs',    'Side by side Open Vissé',                      'SXS',   null,       null,  25,  8, 1, 4, 2,  8, false),
  (17, 'r3',     '3 roues for the show',                         'R3',    null,       null,  10, 10, 1, 5, 3,  8, false),
  (18, 'kv',     'Minis VTT pour enfants',                       'KIDS',  null,       null,   5, 10, 1, 5, 3, 10, false),
  (19, 'km',     'Minis Motoneige pour enfants',                 'KIDS',  null,       null,   5, 10, 1, 5, 3, 10, false)
) as c(ordre, code, nom, discipline, niveau, groupe_course, prix, mx, q, dir, rep, fin, fb)
where e.annee = 2027;

insert into public.categories_compatibles (categorie_a, categorie_b)
select a.id, b.id
from public.categories a
join public.categories b on a.edition_id = b.edition_id
join public.editions e on e.id = a.edition_id and e.annee = 2027
where (a.code, b.code) in (('vir', 'vpv'), ('mni', 'mnp'));
