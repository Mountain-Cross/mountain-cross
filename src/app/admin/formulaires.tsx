"use client";

import { useActionState } from "react";
import { ajouterCategorie, enregistrerCategorie, enregistrerEdition, type Resultat } from "./actions";

export type Categorie = {
  id: string;
  nom: string;
  groupe_course: string | null;
  prix: number;
  actif: boolean;
  format: "auto" | "heats" | "qualif";
  seuil: number;
  bourse_pct: number;
  partage: number[];
  max_par_vague: number;
  nb_qualifs: number;
  qualifies_directs: number;
  repeches: number;
  places_finale: number;
  finale_b: boolean;
};

export type Edition = {
  id: string;
  annee: number;
  numero: number;
  date_course: string;
  lieu: string;
  ouverture_inscriptions: string | null;
  date_limite: string | null;
};

const champ = "rounded-md border border-line bg-bg px-2 py-1 text-sm";

function Etat({ r, pending }: { r: Resultat; pending: boolean }) {
  if (pending) return <span className="text-xs text-mute">Enregistrement…</span>;
  if (!r) return null;
  return <span className={`text-xs ${r.ok ? "text-green-600" : "text-red-600"}`}>{r.message}</span>;
}

export function FormCategorie({ c }: { c: Categorie }) {
  const [r, action, pending] = useActionState(enregistrerCategorie, null);
  return (
    <form action={action} className="grid gap-2 rounded-xl border border-line bg-card p-3 sm:grid-cols-[1fr_auto] sm:items-center">
      <input type="hidden" name="id" value={c.id} />
      <div className="flex flex-col gap-1">
        <input name="nom" required defaultValue={c.nom} aria-label="Nom de la catégorie" className={`${champ} font-medium`} />
        {c.groupe_course && <p className="text-xs text-mute">Course commune : {c.groupe_course.toUpperCase()}</p>}
        <details className="text-xs">
          <summary className="cursor-pointer text-mute">Paramètres de course</summary>
          <div className="mt-2 flex flex-wrap gap-2">
            {(
              [
                ["max_par_vague", "Max par vague", c.max_par_vague],
                ["nb_qualifs", "Nb de qualifs", c.nb_qualifs],
                ["qualifies_directs", "Qualifiés directs / qualif", c.qualifies_directs],
                ["repeches", "Repêchés / LCQ", c.repeches],
                ["places_finale", "Places en finale", c.places_finale],
              ] as const
            ).map(([n, t, v]) => (
              <label key={n} className="flex flex-col">{t}
                <input name={n} type="number" min="0" max="60" defaultValue={v} className={`${champ} w-20`} />
              </label>
            ))}
            <label className="flex items-center gap-1 self-end pb-1">
              <input name="finale_b" type="checkbox" defaultChecked={c.finale_b} /> Finale B
            </label>
          </div>
        </details>
      </div>
      <div className="flex flex-wrap items-end gap-2 text-xs">
        <label className="flex flex-col">Prix ($)
          <input name="prix" type="number" min="0" step="1" defaultValue={c.prix} className={`${champ} w-16`} />
        </label>
        <label className="flex flex-col">Format
          <select name="format" defaultValue={c.format} className={champ}>
            <option value="auto">Auto (selon seuil)</option>
            <option value="heats">2 heats</option>
            <option value="qualif">Qualifications</option>
          </select>
        </label>
        <label className="flex flex-col">Seuil
          <input name="seuil" type="number" min="1" defaultValue={c.seuil} className={`${champ} w-14`} />
        </label>
        <label className="flex flex-col">Bourse (%)
          <input name="bourse_pct" type="number" min="0" max="100" step="0.5" defaultValue={c.bourse_pct} className={`${champ} w-16`} />
        </label>
        <fieldset className="flex flex-col">
          <legend>1er / 2e / 3e (%)</legend>
          <div className="flex gap-1">
            {[0, 1, 2].map((i) => (
              <input key={i} name={`p${i + 1}`} type="number" min="0" max="100" defaultValue={c.partage[i] ?? 0} className={`${champ} w-12`} aria-label={`Part ${i + 1}`} />
            ))}
          </div>
        </fieldset>
        <label className="flex items-center gap-1 pb-1">
          <input name="actif" type="checkbox" defaultChecked={c.actif} /> Active
        </label>
        <button disabled={pending} className="rounded-md bg-blue px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-60">
          Enregistrer
        </button>
        <Etat r={r} pending={pending} />
      </div>
    </form>
  );
}

// Convertit un timestamp en valeur « datetime-local » à l'heure de l'Est (UTC-5 en hiver).
function versLocal(ts: string | null) {
  if (!ts) return "";
  const d = new Date(new Date(ts).getTime() - 5 * 3600 * 1000);
  return d.toISOString().slice(0, 16);
}

export function FormEdition({ e }: { e: Edition }) {
  const [r, action, pending] = useActionState(enregistrerEdition, null);
  return (
    <form action={action} className="grid gap-3 rounded-xl border border-line bg-card p-4 sm:grid-cols-2">
      <input type="hidden" name="id" value={e.id} />
      <label className="flex flex-col gap-1 text-sm">Date de la course
        <input name="date_course" type="date" required defaultValue={e.date_course} className={champ} />
      </label>
      <label className="flex flex-col gap-1 text-sm">Lieu
        <input name="lieu" required defaultValue={e.lieu} className={champ} />
      </label>
      <label className="flex flex-col gap-1 text-sm">Ouverture des inscriptions (heure de l’Est)
        <input name="ouverture_inscriptions" type="datetime-local" defaultValue={versLocal(e.ouverture_inscriptions)} className={champ} />
      </label>
      <label className="flex flex-col gap-1 text-sm">Date limite d’inscription
        <input name="date_limite" type="date" defaultValue={e.date_limite ?? ""} className={champ} />
      </label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button disabled={pending} className="rounded-md bg-blue px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          Enregistrer l’édition
        </button>
        <Etat r={r} pending={pending} />
      </div>
    </form>
  );
}

export function FormAjoutCategorie({ editionId }: { editionId: string }) {
  const [r, action, pending] = useActionState(ajouterCategorie, null);
  return (
    <details className="rounded-xl border border-dashed border-line p-3">
      <summary className="cursor-pointer font-medium text-blue">+ Ajouter une catégorie</summary>
      <form action={action} className="mt-3 flex flex-wrap items-end gap-2 text-xs">
        <input type="hidden" name="edition_id" value={editionId} />
        <label className="flex flex-1 flex-col">Nom
          <input name="nom" required className={`${champ} min-w-56`} />
        </label>
        <label className="flex flex-col">Discipline
          <select name="discipline" className={champ}>
            <option value="VTT">VTT</option>
            <option value="MX">Motocross</option>
            <option value="NEIGE">Motoneige</option>
            <option value="SXS">Side by side</option>
            <option value="R3">3 roues</option>
            <option value="KIDS">Minis pour enfants</option>
          </select>
        </label>
        <label className="flex flex-col">Niveau
          <select name="niveau" className={champ}>
            <option value="">Aucun (ouvert à tous)</option>
            <option value="Débutant">Débutant</option>
            <option value="Inter">Intermédiaire</option>
            <option value="Pro">Pro</option>
          </select>
        </label>
        <label className="flex flex-col">Prix ($)
          <input name="prix" type="number" min="0" defaultValue={25} className={`${champ} w-16`} />
        </label>
        <button disabled={pending} className="rounded-md bg-blue px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-60">
          Ajouter
        </button>
        <Etat r={r} pending={pending} />
      </form>
    </details>
  );
}
