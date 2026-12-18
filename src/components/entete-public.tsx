import Image from "next/image";
import Link from "next/link";

export default function EnTetePublic() {
  return (
    <header className="bg-night text-white">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-5 py-3">
        <Link href="/" aria-label="Accueil">
          <Image src="/logo.jpg" alt="Mountain Cross" width={125} height={60} />
        </Link>
        <nav className="flex gap-4 text-sm">
          <Link href="/guide" className="hover:text-blue">Guide</Link>
          <Link href="/inscription" className="hover:text-blue">S’inscrire</Link>
        </nav>
      </div>
    </header>
  );
}

export function PiedPublic() {
  return (
    <footer className="mt-auto border-t border-line py-6 text-center text-xs text-mute">
      © 2027 Mountain-Cross Vallée-Jonction ·{" "}
      <Link href="/confidentialite" className="underline">Confidentialité</Link>
    </footer>
  );
}
