// Règles partagées entre le navigateur et le serveur.
export type CatRegle = { id: string; discipline: string; niveau: string | null; groupe_course: string | null };

export const NUMERO_OK = /^[A-Z0-9]{1,4}$/;

export function incompatibles(a: CatRegle, b: CatRegle, compatibles: [string, string][]) {
  if (a.id === b.id) return null;
  if (a.groupe_course && a.groupe_course === b.groupe_course) return "même course, une seule cylindrée";
  if (
    a.discipline === b.discipline && a.niveau && b.niveau && a.niveau !== b.niveau &&
    !compatibles.some(([x, y]) => (x === a.id && y === b.id) || (x === b.id && y === a.id))
  )
    return "même discipline, autre niveau";
  return null;
}

export const DISCIPLINES: Record<string, string> = {
  VTT: "VTT (Quad)", MX: "Motocross", NEIGE: "Motoneige", SXS: "Side by side", R3: "3 roues", KIDS: "Minis pour enfants",
};
