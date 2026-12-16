"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function FormulaireConnexion() {
  const [courriel, setCourriel] = useState("");
  const [etat, setEtat] = useState<"saisie" | "envoi" | "envoye" | "erreur" | "attente">("saisie");

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    setEtat("envoi");
    const { error } = await createClient().auth.signInWithOtp({
      email: courriel.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/confirm`, shouldCreateUser: false },
    });
    setEtat(!error || error.code === "otp_disabled" || error.status === 422 ? "envoye" : error.status === 429 ? "attente" : "erreur");
  }

  if (etat === "envoye") {
    return (
      <p className="rounded-lg border border-line bg-card p-4 text-sm">
        Si cette adresse fait partie du comité, un lien vient d’être envoyé. Vérifie ta boîte courriel (et les indésirables).
      </p>
    );
  }

  return (
    <form onSubmit={envoyer} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm font-medium">
        Adresse courriel
        <input
          type="email"
          required
          autoComplete="email"
          value={courriel}
          onChange={(e) => setCourriel(e.target.value)}
          className="rounded-lg border border-line bg-card px-3 py-2 text-base"
        />
      </label>
      <button
        type="submit"
        disabled={etat === "envoi"}
        className="rounded-lg bg-blue px-4 py-2 font-semibold text-white disabled:opacity-60"
      >
        {etat === "envoi" ? "Envoi…" : "Recevoir mon lien"}
      </button>
      {etat === "attente" && (
        <p className="text-sm text-red-600">
          Un lien vient déjà d’être envoyé. Attends une minute avant d’en demander un autre.
        </p>
      )}
      {etat === "erreur" && (
        <p className="text-sm text-red-600">
          L’envoi a échoué. Attends une minute et réessaie.
        </p>
      )}
    </form>
  );
}
