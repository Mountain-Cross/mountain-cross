import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { deconnexion } from "./actions";
import { FormCategorie, FormEdition, type Categorie, type Edition } from "./formulaires";

export const metadata: Metadata = { title: "Administration" };

const ROLES = { admin: "Administrateur", officiel: "Officiel", benevole: "Bénévole" } as const;

export default function Admin() {
  return (
    <Suspense fallback={<p className="p-6 text-mute">Chargement…</p>}>
      <ContenuAdmin />
    </Suspense>
  );
}

async function ContenuAdmin() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/connexion");

  const { data: membre } = await supabase
    .from("membres")
    .select("role, nom")
    .eq("user_id", auth.user.id)
    .maybeSingle();

  const entete = (
    <header className="flex flex-wrap items-center justify-between gap-2 bg-night px-5 py-3 text-white">
      <h1 className="font-bold">Mountain Cross · Administration</h1>
      <form action={deconnexion} className="flex items-center gap-3 text-sm">
        <span className="text-white/70">
          {auth.user.email}
          {membre && ` · ${ROLES[membre.role as keyof typeof ROLES]}`}
        </span>
        <button className="rounded-md border border-white/30 px-2 py-1">Déconnexion</button>
      </form>
    </header>
  );

  if (membre?.role !== "admin") {
    return (
      <main className="flex-1">
        {entete}
        <div className="mx-auto max-w-xl p-6">
          <h2 className="text-xl font-semibold">Accès en attente</h2>
          <p className="mt-2 text-mute">
            Ton compte est créé, mais il n’a pas encore d’accès administrateur. Demande à un
            administrateur du comité de te l’accorder.
          </p>
        </div>
      </main>
    );
  }

  const { data: edition } = await supabase
    .from("editions")
    .select("id, annee, numero, date_course, lieu, ouverture_inscriptions, date_limite")
    .eq("active", true)
    .maybeSingle<Edition>();

  const { data: categories } = edition
    ? await supabase
        .from("categories")
        .select("id, nom, groupe_course, prix, actif, format, seuil, bourse_pct, partage")
        .eq("edition_id", edition.id)
        .order("ordre")
        .returns<Categorie[]>()
    : { data: [] as Categorie[] };

  return (
    <main className="flex-1">
      {entete}
      <div className="mx-auto flex max-w-5xl flex-col gap-8 p-5">
        {edition ? (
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
                Format auto : moins de présents que le seuil = 2 heats, sinon qualifications. La
                bourse d’une catégorie = son % × le total des inscriptions payées de toutes les
                catégories.
              </p>
              {categories?.map((c) => <FormCategorie key={c.id} c={c} />)}
            </section>
          </>
        ) : (
          <p>Aucune édition active.</p>
        )}
      </div>
    </main>
  );
}
