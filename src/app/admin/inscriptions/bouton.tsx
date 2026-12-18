"use client";

import { useState, useTransition } from "react";
import { supprimerTests } from "./actions";

export default function BoutonSupprimerTests({ nombre }: { nombre: number }) {
  const [msg, setMsg] = useState("");
  const [envoi, demarrer] = useTransition();
  if (!nombre) return msg ? <span className="text-xs text-green-600">{msg}</span> : null;
  return (
    <span className="flex items-center gap-2">
      <button
        disabled={envoi}
        onClick={() => {
          if (!window.confirm(`Supprimer définitivement les ${nombre} inscription(s) de test?`)) return;
          demarrer(async () => setMsg((await supprimerTests()).message));
        }}
        className="rounded-md border border-red-500/40 px-3 py-1.5 text-sm text-red-600"
      >
        Supprimer les {nombre} inscriptions de test
      </button>
      {msg && <span className="text-xs">{msg}</span>}
    </span>
  );
}
