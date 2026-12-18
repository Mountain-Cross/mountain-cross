import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plaque } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import Cadre from "../cadre";
import BoutonSupprimerTests from "./bouton";

export const metadata: Metadata = { title: "Inscriptions" };

type Ligne = {
  id: string; code: string; prenom: string; nom: string; date_naissance: string; ville: string; province: string; pays: string;
  telephone: string; courriel: string; mineur: boolean; montant_total: number; statut_paiement: string; test: boolean; created_at: string;
  inscription_categories: { numero: string; marque: string | null; modele: string | null; cylindree: string | null; categories: { nom: string } }[];
  autorisations_parentales: { nom: string; signee: boolean } | null;
  signatures: { signataire: string }[];
};

export default function Inscriptions({ searchParams }: PageProps<"/admin/inscriptions">) {
  return (
    <Suspense fallback={<p className="p-6 text-mute">Chargement…</p>}>
      <Cadre onglet="inscriptions">
        <Contenu searchParams={searchParams} />
      </Cadre>
    </Suspense>
  );
}

async function Contenu({ searchParams }: { searchParams: PageProps<"/admin/inscriptions">["searchParams"] }) {
  const { vue } = await searchParams;
  const filtre = vue === "test" ? "test" : vue === "reelles" ? "reelles" : "toutes";
  const supabase = await createClient();
  const { data: ed } = await supabase.from("editions").select("id").eq("active", true).maybeSingle();
  const { data } = await supabase
    .from("inscriptions")
    .select("id, code, prenom, nom, date_naissance, ville, province, pays, telephone, courriel, mineur, montant_total, statut_paiement, test, created_at, inscription_categories(numero, marque, modele, cylindree, categories(nom)), autorisations_parentales(nom, signee), signatures(signataire)")
    .eq("edition_id", ed?.id ?? "")
    .order("created_at", { ascending: false })
    .returns<Ligne[]>();
  const toutes = data ?? [];
  const nbTest = toutes.filter((i) => i.test).length;
  const liste = toutes.filter((i) => (filtre === "toutes" ? true : filtre === "test" ? i.test : !i.test));
  const total = liste.reduce((s, i) => s + Number(i.montant_total), 0);
  const date = new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" });
  const onglet = (v: string, t: string, n: number) => (
    <Link href={`/admin/inscriptions?vue=${v}`} className={`rounded-full px-3 py-1 text-sm ${filtre === v ? "bg-blue text-white" : "border border-line"}`}>{t} ({n})</Link>
  );

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Inscriptions</h2>
        <BoutonSupprimerTests nombre={nbTest} />
      </div>
      <div className="flex flex-wrap gap-2">
        {onglet("reelles", "Réelles", toutes.length - nbTest)}
        {onglet("test", "Test", nbTest)}
        {onglet("toutes", "Toutes", toutes.length)}
      </div>
      <p className="text-sm text-mute">{liste.length} inscription(s) · {total} $ à percevoir sur place</p>
      {liste.length === 0 && <p className="text-mute">Aucune inscription.</p>}
      {liste.map((i) => {
        const participant = i.signatures.some((s) => s.signataire === "participant");
        return (
          <div key={i.id} className="rounded-xl border border-line bg-card p-3 text-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-medium">
                  {i.prenom} {i.nom}
                  {i.test && <span className="ml-2 rounded bg-amber-500/20 px-1.5 text-xs">TEST</span>}
                  {i.mineur && <span className="ml-2 rounded bg-blue/15 px-1.5 text-xs">Mineur</span>}
                </p>
                <p className="text-xs text-mute">
                  {i.date_naissance} · {i.ville}, {i.province} {i.pays !== "CA" && `(${i.pays})`} · {i.telephone} · {i.courriel}
                </p>
                <p className="text-xs text-mute">Inscrit le {date.format(new Date(i.created_at))} · code <Link href={`/inscription/confirmation/${i.code}`} className="font-mono underline" target="_blank">{i.code}</Link></p>
              </div>
              <div className="text-right">
                <p className="font-semibold">{Number(i.montant_total)}&nbsp;$</p>
                <p className="text-xs">{i.statut_paiement}</p>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              {i.inscription_categories.map((c) => (
                <span key={c.categories.nom} className="flex items-center gap-1 text-xs"><Plaque n={c.numero} /> {c.categories.nom}{c.marque && <span className="text-mute"> · {[c.marque, c.modele, c.cylindree && /^\d+$/.test(c.cylindree) ? `${c.cylindree} cc` : c.cylindree].filter(Boolean).join(" ")}</span>}</span>
              ))}
            </div>
            <p className="mt-2 text-xs">
              Décharge : {participant ? "✓ signée par le pilote" : "✗ non signée"}
              {i.mineur && (i.autorisations_parentales?.signee ? ` · ✓ autorisation de ${i.autorisations_parentales.nom}` : ` · ⏳ autorisation parentale en attente (${i.autorisations_parentales?.nom ?? "?"})`)}
            </p>
          </div>
        );
      })}
    </section>
  );
}
