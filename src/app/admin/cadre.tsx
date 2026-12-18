import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { deconnexion } from "./actions";

export const ROLES = { admin: "Administrateur", officiel: "Officiel", benevole: "Bénévole" } as const;
export type Role = keyof typeof ROLES;

const ONGLETS = [
  { href: "/admin", id: "edition", titre: "Édition et catégories" },
  { href: "/admin/inscriptions", id: "inscriptions", titre: "Inscriptions" },
  { href: "/admin/membres", id: "membres", titre: "Membres" },
  { href: "/admin/journal", id: "journal", titre: "Journal" },
] as const;

// En-tête, onglets et vérification du rôle administrateur.
export default async function Cadre({
  onglet,
  children,
}: {
  onglet: (typeof ONGLETS)[number]["id"];
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/connexion");

  const { data: membre } = await supabase
    .from("membres")
    .select("role")
    .eq("user_id", auth.user.id)
    .maybeSingle<{ role: Role }>();
  const admin = membre?.role === "admin";

  return (
    <main className="flex-1">
      <header className="bg-night text-white">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
          <h1 className="font-bold">Mountain Cross · Administration</h1>
          <form action={deconnexion} className="flex flex-wrap items-center gap-3 text-sm">
            {admin && (
              <Link href="/inscription" className="rounded-md bg-blue px-3 py-1 font-semibold text-white">
                Simuler une inscription
              </Link>
            )}
            <span className="text-white/70">
              {auth.user.email}
              {membre && ` · ${ROLES[membre.role]}`}
            </span>
            <button className="rounded-md border border-white/30 px-2 py-1">Déconnexion</button>
          </form>
        </div>
        {admin && (
          <nav className="flex gap-1 overflow-x-auto px-3 text-sm">
            {ONGLETS.map((o) => (
              <Link
                key={o.id}
                href={o.href}
                className={`whitespace-nowrap rounded-t-md px-3 py-2 ${
                  o.id === onglet ? "bg-bg text-ink" : "text-white/70 hover:text-white"
                }`}
              >
                {o.titre}
              </Link>
            ))}
          </nav>
        )}
      </header>
      {admin ? (
        <div className="mx-auto flex max-w-5xl flex-col gap-8 p-5">{children}</div>
      ) : (
        <div className="mx-auto max-w-xl p-6">
          <h2 className="text-xl font-semibold">Accès en attente</h2>
          <p className="mt-2 text-mute">
            Ton compte est actif, mais cette section est réservée aux administrateurs. Les écrans
            des bénévoles et des officiels arriveront bientôt.
          </p>
        </div>
      )}
    </main>
  );
}
