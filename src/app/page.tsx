import Image from "next/image";
import { EDITION } from "@/lib/evenement";

const sections = [
  { titre: "Inscription", texte: `Ouverture le ${EDITION.ouvertureInscriptions}. Date limite : ${EDITION.dateLimite}.` },
  { titre: "Guide du participant", texte: "Règlements, catégories, staging et déroulement de la journée." },
  { titre: "Résultats", texte: "Classements en direct le jour de la course." },
];

export default function Accueil() {
  return (
    <main className="flex-1">
      <header className="bg-night text-white">
        <div className="mx-auto flex max-w-4xl flex-col items-center gap-6 px-5 py-10 text-center">
          <Image src="/logo.jpg" alt="Mountain Cross" width={312} height={150} priority />
          <div>
            <p className="text-sm uppercase tracking-widest text-blue">{EDITION.numero}e édition</p>
            <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{EDITION.date}</h1>
            <p className="mt-2 text-white/80">{EDITION.lieu}</p>
          </div>
        </div>
      </header>

      <section className="mx-auto grid max-w-4xl gap-4 px-5 py-8 sm:grid-cols-3">
        {sections.map((s) => (
          <div key={s.titre} className="rounded-xl border border-line bg-card p-5">
            <h2 className="font-semibold">{s.titre}</h2>
            <p className="mt-1 text-sm text-mute">{s.texte}</p>
            <p className="mt-3 text-xs font-medium text-blue">Bientôt disponible</p>
          </div>
        ))}
      </section>

      <section className="mx-auto max-w-4xl px-5 pb-10">
        <Image
          src="/affiche-2027.jpg"
          alt="Affiche du Mountain Cross 2027"
          width={1733}
          height={907}
          className="h-auto w-full rounded-xl"
        />
      </section>

      <footer className="border-t border-line py-6 text-center text-xs text-mute">
        © {EDITION.annee} {EDITION.organisation}
      </footer>
    </main>
  );
}
