import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

export type CategorieInscription = {
  id: string;
  nom: string;
  discipline: string;
  niveau: string | null;
  groupe_course: string | null;
  prix: number;
};

export type EditionActive = {
  id: string;
  annee: number;
  numero: number;
  date_course: string;
  lieu: string;
  ouverture_inscriptions: string | null;
  date_limite: string | null;
};

export async function chargerEditionActive() {
  const admin = createAdminClient();
  const { data: edition } = await admin
    .from("editions")
    .select("id, annee, numero, date_course, lieu, ouverture_inscriptions, date_limite")
    .eq("active", true)
    .maybeSingle<EditionActive>();
  if (!edition) return null;
  const [{ data: categories }, { data: compat }] = await Promise.all([
    admin
      .from("categories")
      .select("id, nom, discipline, niveau, groupe_course, prix")
      .eq("edition_id", edition.id)
      .eq("actif", true)
      .order("ordre")
      .returns<CategorieInscription[]>(),
    admin.from("categories_compatibles").select("categorie_a, categorie_b"),
  ]);
  return {
    edition,
    categories: categories ?? [],
    compatibles: (compat ?? []).map((c) => [c.categorie_a, c.categorie_b] as [string, string]),
  };
}

export function etatInscriptions(e: EditionActive, maintenant = new Date()) {
  if (!e.ouverture_inscriptions || maintenant < new Date(e.ouverture_inscriptions)) return "avant" as const;
  const aujourdhui = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(maintenant);
  if (e.date_limite && aujourdhui > e.date_limite) return "apres" as const;
  return "ouvert" as const;
}

export const ageAuJour = (naissance: string, jour: string) => {
  const [a, m, j] = naissance.split("-").map(Number);
  const [A, M, J] = jour.split("-").map(Number);
  return A - a - (M < m || (M === m && J < j) ? 1 : 0);
};
