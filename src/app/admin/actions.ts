"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Resultat = { ok: boolean; message: string } | null;

const nombre = (v: FormDataEntryValue | null, min = 0, max = Infinity) => {
  const n = Number(String(v ?? "").replace(",", "."));
  if (!Number.isFinite(n) || n < min || n > max) throw new Error("Valeur invalide");
  return n;
};

export async function enregistrerCategorie(_prev: Resultat, form: FormData): Promise<Resultat> {
  try {
    const partage = [form.get("p1"), form.get("p2"), form.get("p3")].map((v) => nombre(v, 0, 100));
    if (partage.reduce((a, b) => a + b, 0) !== 100) {
      return { ok: false, message: "Le partage 1er / 2e / 3e doit totaliser 100 %." };
    }
    const format = String(form.get("format"));
    if (!["auto", "heats", "qualif"].includes(format)) throw new Error("Format invalide");
    const maj = {
      prix: nombre(form.get("prix"), 0, 1000),
      format,
      seuil: nombre(form.get("seuil"), 1, 500),
      bourse_pct: nombre(form.get("bourse_pct"), 0, 100),
      partage,
      actif: form.get("actif") === "on",
    };
    const supabase = await createClient();
    const { error, count } = await supabase
      .from("categories")
      .update(maj, { count: "exact" })
      .eq("id", String(form.get("id")));
    if (error || !count) return { ok: false, message: "Enregistrement refusé (accès administrateur requis)." };
    revalidatePath("/admin");
    return { ok: true, message: "Enregistré" };
  } catch {
    return { ok: false, message: "Vérifie les valeurs saisies." };
  }
}

export async function enregistrerEdition(_prev: Resultat, form: FormData): Promise<Resultat> {
  const vide = (v: FormDataEntryValue | null) => (String(v ?? "").trim() === "" ? null : String(v));
  const ouverture = vide(form.get("ouverture_inscriptions"));
  const maj = {
    date_course: String(form.get("date_course")),
    lieu: String(form.get("lieu")).trim(),
    // Heure de l'Est saisie dans le formulaire
    ouverture_inscriptions: ouverture ? `${ouverture}:00-05:00` : null,
    date_limite: vide(form.get("date_limite")),
  };
  if (!maj.date_course || !maj.lieu) return { ok: false, message: "La date et le lieu sont obligatoires." };
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("editions")
    .update(maj, { count: "exact" })
    .eq("id", String(form.get("id")));
  if (error || !count) return { ok: false, message: "Enregistrement refusé (accès administrateur requis)." };
  revalidatePath("/admin");
  return { ok: true, message: "Enregistré" };
}

export async function deconnexion() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/connexion");
}
