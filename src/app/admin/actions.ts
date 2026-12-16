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
    const nom = String(form.get("nom") ?? "").trim();
    if (!nom) return { ok: false, message: "Le nom est obligatoire." };
    const maj = {
      nom,
      prix: nombre(form.get("prix"), 0, 1000),
      max_par_vague: nombre(form.get("max_par_vague"), 1, 60),
      nb_qualifs: nombre(form.get("nb_qualifs"), 0, 60),
      qualifies_directs: nombre(form.get("qualifies_directs"), 0, 60),
      repeches: nombre(form.get("repeches"), 0, 60),
      places_finale: nombre(form.get("places_finale"), 1, 60),
      finale_b: form.get("finale_b") === "on",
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
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Enregistré" };
  } catch {
    return { ok: false, message: "Vérifie les valeurs saisies." };
  }
}

export async function ajouterCategorie(_prev: Resultat, form: FormData): Promise<Resultat> {
  const nom = String(form.get("nom") ?? "").trim();
  const discipline = String(form.get("discipline"));
  const niveau = String(form.get("niveau") ?? "") || null;
  const editionId = String(form.get("edition_id"));
  if (!nom) return { ok: false, message: "Le nom est obligatoire." };
  if (!["VTT", "MX", "NEIGE", "SXS", "R3", "KIDS"].includes(discipline)) return { ok: false, message: "Discipline invalide." };
  if (niveau && !["Débutant", "Inter", "Pro"].includes(niveau)) return { ok: false, message: "Niveau invalide." };
  let prix: number;
  try {
    prix = nombre(form.get("prix"), 0, 1000);
  } catch {
    return { ok: false, message: "Prix invalide." };
  }
  const supabase = await createClient();
  const { data: dernier } = await supabase
    .from("categories")
    .select("ordre")
    .eq("edition_id", editionId)
    .order("ordre", { ascending: false })
    .limit(1)
    .maybeSingle();
  const code =
    nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 24) +
    "-" + Math.random().toString(36).slice(2, 6);
  const { error } = await supabase.from("categories").insert({
    edition_id: editionId, nom, discipline, niveau, prix, code, ordre: (dernier?.ordre ?? 0) + 1,
  });
  if (error) return { ok: false, message: "Ajout refusé (accès administrateur requis)." };
  revalidatePath("/admin", "layout");
  return { ok: true, message: `« ${nom} » ajoutée` };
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
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Enregistré" };
}

export async function deconnexion() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/connexion");
}
