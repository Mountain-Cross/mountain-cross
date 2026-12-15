import type { Metadata } from "next";
import { Suspense } from "react";
import FormulaireConnexion from "./formulaire";

export const metadata: Metadata = { title: "Connexion du comité" };

async function MessageErreur({ searchParams }: { searchParams: PageProps<"/connexion">["searchParams"] }) {
  const { erreur } = await searchParams;
  if (!erreur) return null;
  return (
    <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-600">
      Le lien est expiré ou invalide. Demande un nouveau lien.
    </p>
  );
}

export default function Connexion({ searchParams }: PageProps<"/connexion">) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-bold">Connexion du comité</h1>
      <p className="text-sm text-mute">
        Entre ton adresse courriel. Tu recevras un lien pour te connecter, sans mot de passe.
      </p>
      <Suspense>
        <MessageErreur searchParams={searchParams} />
      </Suspense>
      <FormulaireConnexion />
    </main>
  );
}
