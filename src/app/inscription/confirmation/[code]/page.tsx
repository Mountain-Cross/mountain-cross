import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { Suspense } from "react";
import EnTetePublic, { PiedPublic } from "@/components/entete-public";
import { Message, Plaque } from "@/components/ui";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Inscription reçue", robots: { index: false } };

type Donnees = {
  prenom: string; code: string; montant_total: number; mineur: boolean; test: boolean;
  inscription_categories: { numero: string; categories: { nom: string } }[];
  autorisations_parentales: { signee: boolean; nom: string } | null;
};

export default function Confirmation({ params }: PageProps<"/inscription/confirmation/[code]">) {
  return (
    <main className="flex flex-1 flex-col">
      <EnTetePublic />
      <div className="mx-auto w-full max-w-xl p-5">
        <Suspense fallback={<p className="text-mute">Chargement…</p>}>
          <Contenu params={params} />
        </Suspense>
      </div>
      <PiedPublic />
    </main>
  );
}

async function Contenu({ params }: { params: PageProps<"/inscription/confirmation/[code]">["params"] }) {
  const { code } = await params;
  if (!/^[A-Z0-9]{8}$/.test(code)) notFound();
  const { data: i } = await createAdminClient()
    .from("inscriptions")
    .select("prenom, code, montant_total, mineur, test, inscription_categories(numero, categories(nom)), autorisations_parentales(signee, nom)")
    .eq("code", code)
    .maybeSingle<Donnees>();
  if (!i) notFound();
  const qr = await QRCode.toString(`https://mountain-cross.ca/q/${i.code}`, { type: "svg", margin: 1, width: 220 });
  const attente = i.mineur && !i.autorisations_parentales?.signee;

  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-line bg-card p-5 text-center">
      {i.test && <Message type="alerte">Inscription de TEST (aperçu administrateur).</Message>}
      <span className="rounded-full bg-green-600/15 px-3 py-1 text-sm font-medium text-green-700 dark:text-green-300">Inscription reçue</span>
      <h1 className="text-2xl font-bold">Merci {i.prenom}!</h1>
      <div className="rounded-lg bg-white p-2" dangerouslySetInnerHTML={{ __html: qr }} />
      <p className="text-sm text-mute">Ton code : <b className="font-mono">{i.code}</b>. Présente ce code QR à l’accueil des pilotes (une copie t’a été envoyée par courriel).</p>
      <div className="flex flex-wrap justify-center gap-4">
        {i.inscription_categories.map((c) => (
          <div key={c.categories.nom} className="flex flex-col items-center gap-1">
            <Plaque n={c.numero} />
            <small className="max-w-40 text-xs">{c.categories.nom}</small>
          </div>
        ))}
      </div>
      <Message type="info">À payer sur place, en argent comptant : <b>{Number(i.montant_total)}&nbsp;$</b></Message>
      {attente && <Message type="alerte">En attente de l’autorisation parentale : {i.autorisations_parentales?.nom} a reçu un lien par courriel pour signer.</Message>}
      {i.mineur && i.autorisations_parentales?.signee && <Message type="ok">Autorisation parentale signée.</Message>}
      <p className="text-sm text-mute">Samedi 13 mars 2027 · Présente-toi entre 6 h 30 et 9 h. Pit meeting obligatoire.</p>
    </div>
  );
}
