import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import EnTetePublic, { PiedPublic } from "@/components/entete-public";
import { Message } from "@/components/ui";
import { texteDecharge } from "@/lib/decharge";
import { ageAuJour } from "@/lib/edition";
import { createAdminClient } from "@/lib/supabase/admin";
import FormulaireParent from "./formulaire";

export const metadata: Metadata = { title: "Autorisation parentale", robots: { index: false } };

export default function Autorisation({ params }: PageProps<"/autorisation/[jeton]">) {
  return (
    <main className="flex flex-1 flex-col">
      <EnTetePublic />
      <div className="mx-auto w-full max-w-3xl p-5">
        <h1 className="mb-3 text-2xl font-bold">Autorisation parentale</h1>
        <Suspense fallback={<p className="text-mute">Chargement…</p>}>
          <Contenu params={params} />
        </Suspense>
      </div>
      <PiedPublic />
    </main>
  );
}

async function Contenu({ params }: { params: PageProps<"/autorisation/[jeton]">["params"] }) {
  const { jeton } = await params;
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(jeton)) notFound();
  const { data: a } = await createAdminClient()
    .from("autorisations_parentales")
    .select("nom, courriel, nom2, courriel2, signee, inscriptions(prenom, nom, date_naissance, courriel, telephone, editions(date_course))")
    .eq("jeton", jeton)
    .maybeSingle<{
      nom: string; courriel: string; nom2: string | null; courriel2: string | null; signee: boolean;
      inscriptions: { prenom: string; nom: string; date_naissance: string; courriel: string; telephone: string; editions: { date_course: string } };
    }>();
  if (!a) notFound();
  const i = a.inscriptions;
  if (a.signee) return <Message type="ok">Cette autorisation a déjà été signée. Merci!</Message>;
  const texte = texteDecharge({ pn: `${i.prenom} ${i.nom}`, nais: i.date_naissance, mail: i.courriel, tel: i.telephone, minor: true, p1: a.nom, m1: a.courriel, p2: a.nom2, m2: a.courriel2 });
  return (
    <div className="flex flex-col gap-4">
      <p>
        Vous recevez cette demande parce que <b>{i.prenom} {i.nom}</b> ({ageAuJour(i.date_naissance, i.editions.date_course)} ans le jour de la course) s’est inscrit(e) au Mountain Cross de Vallée-Jonction. Veuillez lire l’entente et la signer.
      </p>
      <div className="contenu max-h-[28rem] overflow-auto rounded-lg border border-line bg-card p-3 text-sm" dangerouslySetInnerHTML={{ __html: texte }} />
      <FormulaireParent jeton={jeton} nomDefaut={a.nom} />
    </div>
  );
}
