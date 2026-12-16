import type { Metadata } from "next";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import Cadre from "./cadre";
import { FormAjoutCategorie, FormCategorie, FormEdition, type Categorie, type Edition } from "./formulaires";

export const metadata: Metadata = { title: "Administration" };

export default function Admin() {
  return (
    <Suspense fallback={<p className="p-6 text-mute">Chargement…</p>}>
      <Cadre onglet="edition">
        <Contenu />
      </Cadre>
    </Suspense>
  );
}

async function Contenu() {
  const supabase = await createClient();
  const { data: edition } = await supabase
    .from("editions")
    .select("id, annee, numero, date_course, lieu, ouverture_inscriptions, date_limite")
    .eq("active", true)
    .maybeSingle<Edition>();
  if (!edition) return <p>Aucune édition active.</p>;

  const { data: categories } = await supabase
    .from("categories")
    .select(
      "id, nom, groupe_course, prix, actif, format, seuil, bourse_pct, partage, max_par_vague, nb_qualifs, qualifies_directs, repeches, places_finale, finale_b",
    )
    .eq("edition_id", edition.id)
    .order("ordre")
    .returns<Categorie[]>();

  return (
    <>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">
          Édition {edition.annee} ({edition.numero}e)
        </h2>
        <FormEdition e={edition} />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Catégories ({categories?.length ?? 0})</h2>
        <p className="text-sm text-mute">
          Format auto : moins de présents que le seuil = 2 heats, sinon qualifications. La bourse
          d’une catégorie = son % × le total des inscriptions payées de toutes les catégories. Une
          catégorie inactive n’est plus offerte à l’inscription.
        </p>
        {categories?.map((c) => <FormCategorie key={c.id} c={c} />)}
        <FormAjoutCategorie editionId={edition.id} />
      </section>
    </>
  );
}
