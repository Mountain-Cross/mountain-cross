import type { Metadata } from "next";
import EnTetePublic, { PiedPublic } from "@/components/entete-public";

export const metadata: Metadata = { title: "Politique de confidentialité" };

export default function Confidentialite() {
  return (
    <main className="flex flex-1 flex-col">
      <EnTetePublic />
      <article className="contenu mx-auto w-full max-w-3xl p-5">
        <h1 className="mb-3 text-2xl font-bold">Politique de confidentialité</h1>
        <p>
          Mountain-Cross Vallée-Jonction recueille des renseignements personnels pour organiser sa
          course et assurer la sécurité des participants, conformément à la Loi sur la protection
          des renseignements personnels dans le secteur privé du Québec (Loi 25).
        </p>
        <h3>Responsable de la protection des renseignements personnels</h3>
        <p>Eric Laflamme · <a className="underline" href="mailto:ericlaflamme@hotmail.com">ericlaflamme@hotmail.com</a></p>
        <h3>Renseignements recueillis et utilisation</h3>
        <ul>
          <li>Identité et coordonnées du pilote (nom, date de naissance, ville, téléphone, courriel) : gérer l’inscription, vérifier l’âge et communiquer avec toi au sujet de la course.</li>
          <li>Contact d’urgence : joindre un proche en cas d’accident.</li>
          <li>Parent ou tuteur (pilote mineur) : obtenir l’autorisation parentale.</li>
          <li>Décharge signée (nom tapé, cases cochées, date, heure, adresse IP, signature facultative) : preuve d’acceptation exigée par notre assureur.</li>
          <li>Catégories, numéros, présence, paiement et résultats : déroulement de la course et publication des résultats (nom, numéro et classement seulement).</li>
        </ul>
        <h3>Communication à des tiers</h3>
        <p>
          Les renseignements ne sont ni vendus ni partagés à des fins publicitaires. Ils peuvent être
          transmis à notre assureur en cas de réclamation. Ils sont hébergés au Canada (Supabase,
          région Canada Central) et les courriels sont envoyés par notre fournisseur Resend.
        </p>
        <h3>Conservation</h3>
        <p>
          Les renseignements sont conservés 3 ans après la date de la course, pour répondre aux
          exigences de l’assureur, puis détruits.
        </p>
        <h3>Accès et sécurité</h3>
        <p>
          Seuls les membres autorisés du comité (administrateurs, bénévoles d’accueil et officiels)
          y ont accès, selon leur rôle. Chaque modification est journalisée.
        </p>
        <h3>Tes droits</h3>
        <p>
          Tu peux demander l’accès à tes renseignements, leur correction ou leur retrait, ou porter
          plainte, en écrivant au responsable ci-dessus. Tu peux aussi t’adresser à la Commission
          d’accès à l’information du Québec.
        </p>
      </article>
      <PiedPublic />
    </main>
  );
}
