# Mountain Cross Vallée-Jonction

Site d'inscription et de gestion de course du Mountain Cross (33e édition, samedi 13 mars 2027, Club de Ski Beauce).

## Technologies

- Next.js (App Router, TypeScript, Tailwind CSS), hébergé sur Vercel
- Supabase (base de données Postgres, comptes, temps réel), à partir de l'Étape 1
- Resend (courriels) et Twilio (SMS)

## Démarrer en local

```bash
npm install
cp .env.example .env.local   # puis remplir les clés
npm run dev                  # http://localhost:3000
```

## Dossiers

- `src/app` : pages du site
- `src/lib` : logique partagée
- `docs/maquette` : maquette cliquable validée par le comité (référence pour les écrans et les règles)
- `docs/REGLES.md` : règles d'affaires (catégories, numéros, formats de course, bourses)

## Échéancier

| Étape | Dates | Contenu |
|---|---|---|
| 0 | 14 au 20 déc. 2026 | Base du site, dépôt, Vercel, domaine |
| 1 | 21 déc. au 3 janv. | Base de données, comptes, éditions et catégories |
| 2 | 4 au 17 janv. | Inscription en ligne, numéros, décharge |
| 3 | 18 au 24 janv. | Tests et ouverture des inscriptions le 25 janvier |
| 4 | 25 janv. au 7 févr. | Bénévoles (accueil, paiement comptant), messages |
| 5 | 8 au 21 févr. | Officiels : heats, qualifications, LCQ, finales, mode hors ligne |
| 6 | 22 févr. au 6 mars | Résultats en direct, bourses, exports |
| Gel | 7 au 12 mars | Corrections seulement |
| Course | 13 mars 2027 | |
