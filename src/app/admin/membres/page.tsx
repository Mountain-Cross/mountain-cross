import type { Metadata } from "next";
import { Suspense } from "react";
import { courrielsParId } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import Cadre from "../cadre";
import { FormInvitation, LigneMembre } from "./formulaires";

export const metadata: Metadata = { title: "Membres du comité" };

export default function Membres() {
  return (
    <Suspense fallback={<p className="p-6 text-mute">Chargement…</p>}>
      <Cadre onglet="membres">
        <Contenu />
      </Cadre>
    </Suspense>
  );
}

async function Contenu() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const { data: membres } = await supabase
    .from("membres")
    .select("user_id, nom, role, created_at")
    .order("created_at");
  const courriels = await courrielsParId();
  const ordre = { admin: 0, officiel: 1, benevole: 2 } as Record<string, number>;
  const liste = (membres ?? [])
    .map((m) => ({ ...m, courriel: courriels.get(m.user_id) ?? "?" }))
    .sort((a, b) => ordre[a.role] - ordre[b.role] || a.courriel.localeCompare(b.courriel));

  return (
    <>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Inviter un membre</h2>
        <p className="text-sm text-mute">
          La personne reçoit un courriel pour activer son compte. Ensuite, elle se connecte sur
          mountain-cross.ca/connexion avec son adresse.
        </p>
        <FormInvitation />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Membres ({liste.length})</h2>
        {liste.map((m) => (
          <LigneMembre key={m.user_id} m={m} moi={m.user_id === auth.user?.id} />
        ))}
      </section>
    </>
  );
}
