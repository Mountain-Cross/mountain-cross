import Link from "next/link";

export default function PageIntrouvable() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
      <h1 className="text-2xl font-bold">Page introuvable</h1>
      <p className="text-mute">Cette page n’existe pas ou a été déplacée.</p>
      <Link href="/" className="text-blue underline">Retour à l’accueil</Link>
    </main>
  );
}
