import type { Metadata } from "next";
import Link from "next/link";
import EnTetePublic, { PiedPublic } from "@/components/entete-public";
import { GUIDE } from "@/lib/guide";

export const metadata: Metadata = { title: "Guide du participant" };

export default function Guide() {
  return (
    <main className="flex flex-1 flex-col">
      <EnTetePublic />
      <div className="mx-auto w-full max-w-4xl p-5">
        <h1 className="text-2xl font-bold">Guide du participant 2027</h1>
        <p className="mt-1 text-mute">
          À lire avant de t’inscrire. En confirmant ton inscription, tu t’engages à respecter ces
          règles, toi et tes accompagnateurs.
        </p>
        <nav className="my-4 flex flex-wrap gap-2 text-sm">
          {GUIDE.map(([id, titre]) => (
            <a key={id} href={`#${id}`} className="rounded-full border border-line px-3 py-1 hover:border-blue">{titre}</a>
          ))}
        </nav>
        {GUIDE.map(([id, titre, html]) => (
          <section key={id} id={id} className="contenu mb-4 scroll-mt-4 rounded-xl border border-line bg-card p-4">
            <h2 className="mb-2 text-lg font-semibold">{titre}</h2>
            <div dangerouslySetInnerHTML={{ __html: html }} />
          </section>
        ))}
        <Link href="/inscription" className="inline-block rounded-lg bg-blue px-5 py-3 font-semibold text-white">S’inscrire</Link>
      </div>
      <PiedPublic />
    </main>
  );
}
