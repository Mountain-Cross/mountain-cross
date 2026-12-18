"use client";

import { useState, useTransition } from "react";
import ZoneSignature from "@/components/signature";
import { Case, Champ, Message } from "@/components/ui";
import { CASES_DECHARGE } from "@/lib/decharge";
import { signerAutorisation, type Resultat } from "../actions";

export default function FormulaireParent({ jeton, nomDefaut }: { jeton: string; nomDefaut: string }) {
  const [cases, setCases] = useState<Record<string, boolean>>({});
  const [nom, setNom] = useState(nomDefaut);
  const [dessin, setDessin] = useState<string | null>(null);
  const [r, setR] = useState<Resultat>(null);
  const [envoi, demarrer] = useTransition();
  if (r?.ok) return <Message type="ok">{r.message}</Message>;
  const ok = CASES_DECHARGE.every(([k]) => cases[k]) && nom.trim().length >= 3;
  return (
    <div className="flex flex-col gap-3">
      {CASES_DECHARGE.map(([k, t]) => <Case key={k} coche={!!cases[k]} onChange={(v) => setCases({ ...cases, [k]: v })}>{t}</Case>)}
      <Champ label="Nom du parent ou tuteur (tapez votre nom complet)" value={nom} onChange={(e) => setNom(e.target.value)} />
      <div>
        <p className="mb-1 text-sm font-medium">Signature <em className="font-normal text-mute">(facultative)</em></p>
        <ZoneSignature onChange={setDessin} />
      </div>
      {r && !r.ok && <Message type="erreur">{r.message}</Message>}
      <button type="button" disabled={!ok || envoi} onClick={() => demarrer(async () => setR(await signerAutorisation(jeton, cases, nom, dessin)))}
        className="self-end rounded-lg bg-blue px-5 py-2 font-semibold text-white disabled:opacity-50">
        {envoi ? "Envoi…" : "Signer l’autorisation"}
      </button>
    </div>
  );
}
