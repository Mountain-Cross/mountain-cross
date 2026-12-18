"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import QRCode from "qrcode";
import { bouton, echapper, envoyerCourriel, gabarit } from "@/lib/courriel";
import { CASES_DECHARGE, texteDecharge, VERSION_DECHARGE } from "@/lib/decharge";
import { ageAuJour, chargerEditionActive, etatInscriptions } from "@/lib/edition";
import { incompatibles, NUMERO_OK } from "@/lib/regles";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function numerosPris(categorieId: string): Promise<string[]> {
  const { data } = await createAdminClient().rpc("numeros_pris", { p_categorie: categorieId });
  return (data as string[] | null) ?? [];
}

export type Pilote = {
  prenom: string; nom: string; date_naissance: string; adresse: string; code_postal: string; pays: string; ville: string; province: string;
  telephone: string; courriel: string; urgence_nom: string; urgence_tel: string; club: string; commanditaire: string;
};
export type Vehicule = { marque: string; modele: string; cylindree: string };
export type Parent = { nom: string; telephone: string; courriel: string; nom2: string; courriel2: string };
export type Envoi = {
  pilote: Pilote;
  choix: { categorie_id: string; numero: string | null; vehicule: Vehicule }[];
  cases: Record<string, boolean>;
  nom_tape: string;
  dessin: string | null;
  parent: Parent | null;
  guide_lu: boolean;
  piege?: string; // champ caché anti-robot
};
export type Reponse = { ok: true; code: string } | { ok: false; message: string };

const COURRIEL_OK = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const txt = (s: unknown, max = 120) => String(s ?? "").trim().slice(0, max);

async function estAdmin() {
  const supabase = await createClient();
  const { data } = await supabase.rpc("est_admin");
  return data === true;
}

export async function soumettreInscription(e: Envoi): Promise<Reponse> {
  if (e.piege) return { ok: false, message: "Envoi refusé." };
  const donnees = await chargerEditionActive();
  if (!donnees) return { ok: false, message: "Aucune édition active." };
  const { edition, categories, compatibles } = donnees;
  const ouvert = etatInscriptions(edition) === "ouvert";
  const test = !ouvert && (await estAdmin());
  if (!ouvert && !test) return { ok: false, message: "Les inscriptions ne sont pas ouvertes." };

  const p: Pilote = {
    prenom: txt(e.pilote.prenom, 60), nom: txt(e.pilote.nom, 60), date_naissance: txt(e.pilote.date_naissance, 10),
    adresse: txt(e.pilote.adresse, 160), code_postal: txt(e.pilote.code_postal, 12).toUpperCase(), pays: txt(e.pilote.pays, 2).toUpperCase(),
    ville: txt(e.pilote.ville, 80), province: txt(e.pilote.province, 10), telephone: txt(e.pilote.telephone, 30),
    courriel: txt(e.pilote.courriel, 120).toLowerCase(), urgence_nom: txt(e.pilote.urgence_nom, 80),
    urgence_tel: txt(e.pilote.urgence_tel, 30), club: txt(e.pilote.club, 80), commanditaire: txt(e.pilote.commanditaire, 80),
  };
  const requis: (keyof Pilote)[] = ["prenom", "nom", "date_naissance", "adresse", "code_postal", "pays", "ville", "province", "telephone", "courriel", "urgence_nom", "urgence_tel"];
  if (requis.some((k) => !p[k])) return { ok: false, message: "Des renseignements obligatoires sont manquants." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.date_naissance)) return { ok: false, message: "Date de naissance invalide." };
  const age = ageAuJour(p.date_naissance, edition.date_course);
  if (age < 3 || age > 100) return { ok: false, message: "Date de naissance invalide." };
  if (!/^[A-Z]{2}$/.test(p.pays)) return { ok: false, message: "Pays invalide." };
  if (!COURRIEL_OK.test(p.courriel)) return { ok: false, message: "Courriel invalide." };
  const mineur = age < 18;

  // Catégories et numéros
  const choisies = e.choix.map((c) => ({ ...c, cat: categories.find((x) => x.id === c.categorie_id) }));
  if (!choisies.length || choisies.some((c) => !c.cat)) return { ok: false, message: "Choisis au moins une catégorie valide." };
  for (const a of choisies) for (const b of choisies) if (incompatibles(a.cat!, b.cat!, compatibles))
    return { ok: false, message: `${a.cat!.nom} et ${b.cat!.nom} ne peuvent pas être combinées.` };
  for (const c of choisies) if (c.numero && !NUMERO_OK.test(c.numero.toUpperCase()))
    return { ok: false, message: `Numéro invalide pour ${c.cat!.nom}.` };
  const vehicules = choisies.map((c) => ({ marque: txt(c.vehicule?.marque, 40), modele: txt(c.vehicule?.modele, 60), cylindree: txt(c.vehicule?.cylindree, 20) }));
  const iv = vehicules.findIndex((v) => !v.marque || !v.modele || !v.cylindree);
  if (iv >= 0) return { ok: false, message: `Indique la marque, le modèle et la cylindrée du véhicule pour ${choisies[iv].cat!.nom}.` };

  // Décharge
  if (!CASES_DECHARGE.every(([k]) => e.cases[k] === true)) return { ok: false, message: "Coche toutes les cases de la décharge." };
  const nomTape = txt(e.nom_tape, 120);
  if (nomTape.length < 3) return { ok: false, message: "Tape ton nom complet pour signer la décharge." };
  const dessin = e.dessin && e.dessin.startsWith("data:image/png;base64,") && e.dessin.length < 300_000 ? e.dessin : null;
  if (!e.guide_lu) return { ok: false, message: "Confirme que tu as lu le guide du participant." };

  let parent: Parent | null = null;
  if (mineur) {
    if (!e.parent) return { ok: false, message: "Les coordonnées d’un parent ou tuteur sont requises." };
    parent = {
      nom: txt(e.parent.nom, 80), telephone: txt(e.parent.telephone, 30), courriel: txt(e.parent.courriel, 120).toLowerCase(),
      nom2: txt(e.parent.nom2, 80), courriel2: txt(e.parent.courriel2, 120).toLowerCase(),
    };
    if (!parent.nom || !parent.telephone || !COURRIEL_OK.test(parent.courriel))
      return { ok: false, message: "Coordonnées du parent ou tuteur incomplètes." };
    if (parent.courriel2 && !COURRIEL_OK.test(parent.courriel2)) return { ok: false, message: "Courriel du 2e parent invalide." };
  }

  const texte = texteDecharge({
    pn: `${p.prenom} ${p.nom}`, nais: p.date_naissance, mail: p.courriel, tel: p.telephone, minor: mineur,
    p1: parent?.nom, m1: parent?.courriel, p2: parent?.nom2, m2: parent?.courriel2,
  });
  const h = await headers();
  const { data, error } = await createAdminClient().rpc("creer_inscription", {
    p: {
      pilote: p,
      test,
      parent,
      choix: choisies.map((c, i) => ({ categorie_id: c.categorie_id, numero: c.numero ? c.numero.toUpperCase() : null, ...vehicules[i] })),
      signature: {
        nom_tape: nomTape, cases: e.cases, dessin, version: VERSION_DECHARGE,
        texte_sha256: createHash("sha256").update(texte).digest("hex"),
        ip: (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || null,
        navigateur: txt(h.get("user-agent"), 300),
      },
    },
  });
  if (error) {
    const m = error.message;
    if (m.startsWith("NUMERO_PRIS")) {
      const [, cat, num] = m.split(":");
      return { ok: false, message: `Le #${num} vient d’être pris en ${cat}. Retourne à l’étape Numéros pour en choisir un autre.` };
    }
    if (m === "CATEGORIES_INCOMPATIBLES") return { ok: false, message: "Ces catégories ne peuvent pas être combinées." };
    if (m === "FERME") return { ok: false, message: "Les inscriptions sont fermées." };
    console.error("creer_inscription", error.code);
    return { ok: false, message: "L’inscription n’a pas pu être enregistrée. Réessaie dans un moment." };
  }
  const res = (data as { code: string; jeton: string | null }[])[0];
  const origine = `https://${h.get("host")}`;

  // Courriels (un échec n'annule pas l'inscription)
  const { data: lignes } = await createAdminClient()
    .from("inscription_categories")
    .select("numero, prix, marque, modele, cylindree, categories(nom)")
    .eq("inscription_id", (data as { inscription_id: string }[])[0].inscription_id)
    .returns<{ numero: string; prix: number; marque: string | null; modele: string | null; cylindree: string | null; categories: { nom: string } }[]>();
  const total = (lignes ?? []).reduce((s, l) => s + Number(l.prix), 0);
  const liste = (lignes ?? []).map((l) => `<li>${echapper(l.categories.nom)} : <b>#${echapper(l.numero)}</b>${l.marque ? ` (${echapper([l.marque, l.modele, l.cylindree && /^\d+$/.test(l.cylindree) ? `${l.cylindree} cc` : l.cylindree].filter(Boolean).join(" "))})` : ""}</li>`).join("");
  const lienConf = `${origine}/inscription/confirmation/${res.code}`;
  const qr = (await QRCode.toBuffer(`https://mountain-cross.ca/q/${res.code}`, { width: 300, margin: 1 })).toString("base64");
  await envoyerCourriel(
    p.courriel,
    `${test ? "[TEST] " : ""}Ton inscription au ${edition.numero}e Mountain Cross`,
    gabarit(`Merci ${echapper(p.prenom)}!`, `<p>Ton inscription est reçue :</p><ul>${liste}</ul>
<p>Montant à payer sur place, en argent comptant : <b>${total} $</b>.</p>
${mineur ? `<p><b>Important :</b> ${echapper(parent!.nom)} doit signer l’autorisation parentale à partir du lien envoyé par courriel. Ton inscription reste en attente d’ici là.</p>` : ""}
<p>Samedi 13 mars 2027, ${echapper(edition.lieu)}. Présente-toi entre 6 h 30 et 9 h pour confirmer ta présence et payer. Pit meeting obligatoire. Numéro bien visible d’environ 6 po, de couleur contrastante.</p>
<p style="text-align:center;margin:20px 0 4px"><img src="cid:qr-inscription" width="200" height="200" alt="Code QR ${res.code}" style="display:inline-block"></p>
<p style="text-align:center;margin:0;font-family:monospace;font-size:16px"><b>${res.code}</b></p>
<p style="text-align:center;font-size:13px;color:#4f5d72">Présente ce code QR à l’accueil des pilotes.</p>
${bouton(lienConf, "Voir mon inscription en ligne")}
<p>Relis le <a href="${origine}/guide">guide du participant</a> avant la course.</p>`),
    [{ filename: `qr-${res.code}.png`, content: qr, content_id: "qr-inscription" }],
  );
  if (mineur && res.jeton) await envoyerDemandeParent(origine, res.jeton, p.prenom, `${p.prenom} ${p.nom}`, parent!, test);
  return { ok: true, code: res.code };
}

async function envoyerDemandeParent(origine: string, jeton: string, prenom: string, pilote: string, parent: Parent, test: boolean) {
  const html = gabarit("Autorisation parentale requise", `<p>Bonjour,</p>
<p><b>${echapper(pilote)}</b> s’est inscrit(e) au Mountain Cross de Vallée-Jonction. Comme ${echapper(prenom)} sera mineur(e) le jour de la course, un parent ou tuteur doit lire la décharge de responsabilité et la signer.</p>
${bouton(`${origine}/autorisation/${jeton}`, "Lire et signer l’autorisation")}
<p>Sans cette signature, l’inscription ne pourra pas être confirmée le matin de la course.</p>`);
  const sujet = `${test ? "[TEST] " : ""}Autorisation parentale : ${pilote} · Mountain Cross`;
  await envoyerCourriel(parent.courriel, sujet, html);
  if (parent.courriel2) await envoyerCourriel(parent.courriel2, sujet, html);
}
