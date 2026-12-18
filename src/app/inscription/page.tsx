import type { Metadata } from "next";
import { Suspense } from "react";
import EnTetePublic, { PiedPublic } from "@/components/entete-public";
import { Message } from "@/components/ui";
import { chargerEditionActive, etatInscriptions } from "@/lib/edition";
import { createClient } from "@/lib/supabase/server";
import Formulaire from "./formulaire";

export const metadata: Metadata = { title: "Inscription pilote" };

export default function Inscription() {
  return (
    <main className="flex flex-1 flex-col">
      <EnTetePublic />
      <div className="mx-auto w-full max-w-3xl p-5">
        <h1 className="mb-4 text-2xl font-bold">Inscription pilote</h1>
        <Suspense fallback={<p className="text-mute">Chargement…</p>}>
          <Contenu />
        </Suspense>
      </div>
      <PiedPublic />
    </main>
  );
}

async function Contenu() {
  const donnees = await chargerEditionActive();
  if (!donnees) return <Message type="info">Aucune édition n’est ouverte pour le moment.</Message>;
  const etat = etatInscriptions(donnees.edition);
  let apercu = false;
  if (etat !== "ouvert") {
    const { data } = await (await createClient()).rpc("est_admin");
    apercu = data === true;
    if (!apercu)
      return (
        <Message type="info">
          {etat === "avant"
            ? "Les inscriptions ne sont pas encore ouvertes. Reviens bientôt!"
            : "Les inscriptions sont fermées. Aucune inscription n’est acceptée le matin de la course."}
        </Message>
      );
  }
  return (
    <Formulaire
      categories={donnees.categories}
      compatibles={donnees.compatibles}
      dateCourse={donnees.edition.date_course}
      apercu={apercu}
    />
  );
}
