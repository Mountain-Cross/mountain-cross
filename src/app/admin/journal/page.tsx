import type { Metadata } from "next";
import { Suspense } from "react";
import { courrielsParId } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import Cadre from "../cadre";

export const metadata: Metadata = { title: "Journal des modifications" };

type Ligne = {
  id: number;
  user_id: string | null;
  table_nom: string;
  action: string;
  avant: Record<string, unknown> | null;
  apres: Record<string, unknown> | null;
  created_at: string;
};

const TABLES: Record<string, string> = { categories: "Catégorie", editions: "Édition" };
const ACTIONS: Record<string, string> = { INSERT: "Ajout", UPDATE: "Modification", DELETE: "Suppression" };
const IGNORES = new Set(["id", "created_at", "edition_id"]);

const texte = (v: unknown) => (v === null || v === undefined ? "∅" : Array.isArray(v) ? v.join(" / ") : String(v));

export default function Journal() {
  return (
    <Suspense fallback={<p className="p-6 text-mute">Chargement…</p>}>
      <Cadre onglet="journal">
        <Contenu />
      </Cadre>
    </Suspense>
  );
}

async function Contenu() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("journal")
    .select("id, user_id, table_nom, action, avant, apres, created_at")
    .order("id", { ascending: false })
    .limit(200)
    .returns<Ligne[]>();
  const courriels = await courrielsParId();
  const date = new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" });

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">Journal des modifications</h2>
      <p className="text-sm text-mute">Les 200 dernières modifications de l’édition et des catégories.</p>
      {(data ?? []).length === 0 && <p className="text-mute">Aucune modification pour l’instant.</p>}
      {(data ?? []).map((l) => {
        const ref = l.apres ?? l.avant ?? {};
        const objet = String(ref.nom ?? ref.annee ?? "");
        const champs =
          l.action === "UPDATE" && l.avant && l.apres
            ? Object.keys(l.apres).filter(
                (k) => !IGNORES.has(k) && JSON.stringify(l.avant![k]) !== JSON.stringify(l.apres![k]),
              )
            : [];
        return (
          <div key={l.id} className="rounded-xl border border-line bg-card p-3 text-sm">
            <p>
              <span className="font-medium">
                {ACTIONS[l.action] ?? l.action} · {TABLES[l.table_nom] ?? l.table_nom} {objet}
              </span>
              <span className="text-mute">
                {" "}· {date.format(new Date(l.created_at))} · {l.user_id ? courriels.get(l.user_id) ?? "?" : "système"}
              </span>
            </p>
            {champs.length > 0 && (
              <ul className="mt-1 text-xs text-mute">
                {champs.map((k) => (
                  <li key={k}>
                    {k} : {texte(l.avant![k])} → <span className="text-ink">{texte(l.apres![k])}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </section>
  );
}
