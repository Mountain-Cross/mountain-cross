"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { echapper, envoyerCourriel, gabarit } from "@/lib/courriel";
import { CASES_DECHARGE, texteDecharge, VERSION_DECHARGE } from "@/lib/decharge";
import { createAdminClient } from "@/lib/supabase/admin";

export type Resultat = { ok: boolean; message: string } | null;

export async function signerAutorisation(jeton: string, cases: Record<string, boolean>, nomTape: string, dessin: string | null): Promise<Resultat> {
  const admin = createAdminClient();
  const { data: a } = await admin
    .from("autorisations_parentales")
    .select("inscription_id, nom, courriel, nom2, courriel2, signee, inscriptions(prenom, nom, date_naissance, courriel, telephone, mineur)")
    .eq("jeton", jeton)
    .maybeSingle<{
      inscription_id: string; nom: string; courriel: string; nom2: string | null; courriel2: string | null; signee: boolean;
      inscriptions: { prenom: string; nom: string; date_naissance: string; courriel: string; telephone: string; mineur: boolean };
    }>();
  if (!a) return { ok: false, message: "Lien invalide." };
  if (a.signee) return { ok: true, message: "Autorisation déjà signée." };
  if (!CASES_DECHARGE.every(([k]) => cases[k] === true)) return { ok: false, message: "Coche toutes les cases." };
  const nom = nomTape.trim().slice(0, 120);
  if (nom.length < 3) return { ok: false, message: "Tapez votre nom complet." };
  const i = a.inscriptions;
  const texte = texteDecharge({ pn: `${i.prenom} ${i.nom}`, nais: i.date_naissance, mail: i.courriel, tel: i.telephone, minor: true, p1: a.nom, m1: a.courriel, p2: a.nom2, m2: a.courriel2 });
  const h = await headers();
  const { error } = await admin.from("signatures").insert({
    inscription_id: a.inscription_id, signataire: "parent", nom_tape: nom, courriel: a.courriel, cases,
    dessin: dessin && dessin.startsWith("data:image/png;base64,") && dessin.length < 300_000 ? dessin : null,
    ip: (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || null, navigateur: (h.get("user-agent") ?? "").slice(0, 300),
    version: VERSION_DECHARGE, texte_sha256: createHash("sha256").update(texte).digest("hex"),
  });
  if (error) return { ok: false, message: "La signature n’a pas pu être enregistrée. Réessayez." };
  await admin.from("autorisations_parentales").update({ signee: true }).eq("inscription_id", a.inscription_id);
  await envoyerCourriel(i.courriel, "Autorisation parentale reçue · Mountain Cross",
    gabarit("Autorisation reçue", `<p>Bonjour ${echapper(i.prenom)},</p><p>${echapper(nom)} a signé l’autorisation parentale. Ton inscription est complète. À bientôt!</p>`));
  return { ok: true, message: "Merci! L’autorisation est signée et l’inscription est complète." };
}
