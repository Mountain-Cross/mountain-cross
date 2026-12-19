"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { GUIDE } from "@/lib/guide";
import ZoneSignature from "@/components/signature";
import { Case, Champ, champ, Message, Plaque } from "@/components/ui";
import { CASES_DECHARGE, texteDecharge } from "@/lib/decharge";
import { PAYS, PROVINCES_CA } from "@/lib/pays";
import { cleNumero, DISCIPLINES, incompatibles, NUMERO_OK } from "@/lib/regles";
import { numerosPris, soumettreInscription, type Parent, type Pilote, type Vehicule } from "./actions";

type Cat = { id: string; nom: string; discipline: string; niveau: string | null; groupe_course: string | null; prix: number };
type Props = { categories: Cat[]; compatibles: [string, string][]; dateCourse: string; apercu: boolean };

const ETAPES = ["Pilote", "Catégories", "Véhicules et numéros", "Décharge", "Parent", "Résumé"];
const age = (n: string, j: string) => {
  const [a, m, d] = n.split("-").map(Number);
  const [A, M, D] = j.split("-").map(Number);
  return A - a - (M < m || (M === m && D < d) ? 1 : 0);
};
const premierLibre = (pris: Set<string>) => {
  for (let n = 0; n < 1000; n++) if (!pris.has(String(n))) return String(n);
  return null;
};

export default function Formulaire({ categories, compatibles, dateCourse, apercu }: Props) {
  const router = useRouter();
  const [etape, setEtape] = useState(0);
  const [p, setP] = useState<Pilote>({ prenom: "", nom: "", date_naissance: "", adresse: "", code_postal: "", pays: "CA", ville: "", province: "QC", telephone: "", courriel: "", urgence_nom: "", urgence_tel: "", club: "", commanditaire: "" });
  const [choix, setChoix] = useState<string[]>([]);
  const [numeros, setNumeros] = useState<Record<string, string | null>>({}); // null = automatique
  const [vehicules, setVehicules] = useState<Record<string, Vehicule>>({});
  const [pris, setPris] = useState<Record<string, Set<string>>>({});
  const [essai, setEssai] = useState<Record<string, string>>({});
  const [plage, setPlage] = useState<Record<string, number>>({});
  const [cases, setCases] = useState<Record<string, boolean>>({});
  const [nomTape, setNomTape] = useState("");
  const [dessin, setDessin] = useState<string | null>(null);
  const [parent, setParent] = useState<Parent>({ nom: "", telephone: "", courriel: "", nom2: "", courriel2: "" });
  const [guide, setGuide] = useState(false);
  const [piege, setPiege] = useState("");
  const [erreur, setErreur] = useState("");
  const [envoi, demarrer] = useTransition();
  const [guideOuvert, setGuideOuvert] = useState(false);

  // Brouillon conservé dans l'onglet (sessionStorage) : rien n'est perdu si la page est quittée ou rechargée.
  const charge = useRef(false);
  useEffect(() => {
    try {
      const b = JSON.parse(sessionStorage.getItem("mc-inscription") ?? "null");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (b) { setEtape(b.etape); setP(b.p); setChoix(b.choix); setNumeros(b.numeros); setVehicules(b.vehicules ?? {}); setCases(b.cases); setNomTape(b.nomTape); setParent(b.parent); setGuide(b.guide); }
    } catch {}
    charge.current = true;
  }, []);
  useEffect(() => {
    if (!charge.current) return;
    sessionStorage.setItem("mc-inscription", JSON.stringify({ etape, p, choix, numeros, vehicules, cases, nomTape, parent, guide }));
  }, [etape, p, choix, numeros, vehicules, cases, nomTape, parent, guide]);

  const a = p.date_naissance ? age(p.date_naissance, dateCourse) : null;
  const mineur = a !== null && a < 18;
  const choisies = choix.map((id) => categories.find((c) => c.id === id)!);
  const total = choisies.reduce((s, c) => s + Number(c.prix), 0);
  const cle = (c: Cat) => c.groupe_course ?? c.id;

  const decharge = useMemo(
    () => texteDecharge({ pn: `${p.prenom} ${p.nom}`.trim(), nais: p.date_naissance, mail: p.courriel, tel: p.telephone, minor: mineur, p1: parent.nom, m1: parent.courriel, p2: parent.nom2, m2: parent.courriel2 }),
    [p, mineur, parent],
  );

  const vehiculeOk = (v?: Vehicule) => !!v && !!v.marque.trim() && !!v.modele.trim() && !!v.cylindree.trim();
  const setVeh = (id: string, k: keyof Vehicule, val: string) =>
    setVehicules((x) => ({ ...x, [id]: { ...(x[id] ?? { marque: "", modele: "", cylindree: "" }), [k]: val } }));
  const texteVeh = (v?: Vehicule) => (v ? [v.marque, v.modele, v.cylindree].map((t) => t.trim()).filter(Boolean).join(" ") : "");

  const etapeOk = [
    ["prenom", "nom", "date_naissance", "adresse", "ville", "province", "code_postal", "pays", "telephone", "courriel", "urgence_nom", "urgence_tel"].every((k) => p[k as keyof Pilote].trim()) && /\S+@\S+\.\S+/.test(p.courriel) && a !== null && a >= 3 && a < 100,
    choix.length > 0,
    choix.every((id) => id in numeros && vehiculeOk(vehicules[id])),
    CASES_DECHARGE.every(([k]) => cases[k]) && nomTape.trim().length >= 3,
    !mineur || (parent.nom.trim() && parent.telephone.trim() && /\S+@\S+\.\S+/.test(parent.courriel)),
    guide,
  ][etape];

  async function chargerPris() {
    const res = await Promise.all(choisies.map(async (c) => [c.id, new Set(await numerosPris(c.id))] as const));
    setPris(Object.fromEntries(res));
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (etape >= 2 && choix.some((id) => !pris[id])) chargerPris();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etape]);

  function suivant() {
    setErreur("");
    let n = etape + 1;
    if (n === 4 && !mineur) n = 5;
    setEtape(n);
    window.scrollTo({ top: 0 });
  }
  function precedent() {
    setErreur("");
    let n = etape - 1;
    if (n === 4 && !mineur) n = 3;
    setEtape(n);
  }

  function basculer(c: Cat) {
    setChoix((l) => (l.includes(c.id) ? l.filter((x) => x !== c.id) : [...l, c.id]));
  }

  function verifier(c: Cat) {
    const v = (essai[c.id] ?? "").trim().toUpperCase();
    if (!NUMERO_OK.test(v)) return setErreur("Format refusé : 1 à 4 caractères, chiffres et lettres seulement.");
    const autre = choisies.find((x) => x.id !== c.id && cle(x) === cle(c) && numeros[x.id] && cleNumero(numeros[x.id]!) === cleNumero(v));
    if (pris[c.id]?.has(cleNumero(v)) || autre)
      return setErreur(`Le #${v} n’est pas disponible en ${c.nom} (déjà pris, ou un numéro identique sans les zéros du début l’est, ex. 4 = 04 = 004).`);
    setErreur("");
    setNumeros((n) => ({ ...n, [c.id]: v }));
  }

  function choisirGrille(c: Cat, n: string, el: HTMLElement) {
    setErreur("");
    // Referme le tableau pour que le numéro choisi et la confirmation soient bien visibles.
    const d = el.closest("details");
    if (d) { d.open = false; d.parentElement?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
    setNumeros((x) => ({ ...x, [c.id]: n }));
    setEssai((x) => ({ ...x, [c.id]: n }));
  }

  function envoyer() {
    setErreur("");
    demarrer(async () => {
      const r = await soumettreInscription({
        pilote: p, choix: choix.map((id) => ({ categorie_id: id, numero: numeros[id] ?? null, vehicule: vehicules[id] ?? { marque: "", modele: "", cylindree: "" } })),
        cases, nom_tape: nomTape, dessin, parent: mineur ? parent : null, guide_lu: guide, piege,
      });
      if (r.ok) { sessionStorage.removeItem("mc-inscription"); router.push(`/inscription/confirmation/${r.code}`); }
      else setErreur(r.message);
    });
  }

  const set = (k: keyof Pilote) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setP({ ...p, [k]: e.target.value });
  const setPar = (k: keyof Parent) => (e: React.ChangeEvent<HTMLInputElement>) => setParent({ ...parent, [k]: e.target.value });

  return (
    <div className="flex flex-col gap-4">
      {apercu && (
        <Message type="alerte">
          <b>Aperçu administrateur.</b> Les inscriptions sont fermées au public. Ce que tu envoies ici est marqué « test » et les courriels portent la mention [TEST].
        </Message>
      )}
      <ol className="flex flex-wrap gap-1 text-xs">
        {ETAPES.map((t, i) => (
          <li key={t} className={`rounded-full px-3 py-1 ${i === etape ? "bg-blue text-white" : i < etape ? "bg-blue/15" : "bg-line/40 text-mute"} ${i === 4 && !mineur ? "line-through opacity-50" : ""}`}>
            {i + 1}. {t}
          </li>
        ))}
      </ol>

      <div className="rounded-xl border border-line bg-card p-4 sm:p-5">
        {etape === 0 && (
          <div className="flex flex-col gap-4">
            <h2 className="text-lg font-semibold">Informations du pilote</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Champ label="Prénom" value={p.prenom} onChange={set("prenom")} autoComplete="given-name" />
              <Champ label="Nom" value={p.nom} onChange={set("nom")} autoComplete="family-name" />
              <Champ label="Date de naissance" type="date" value={p.date_naissance} onChange={set("date_naissance")} />
              <div className="sm:col-span-2">
                <Champ label="Adresse" value={p.adresse} onChange={set("adresse")} autoComplete="street-address" />
              </div>
              <Champ label="Ville" value={p.ville} onChange={set("ville")} autoComplete="address-level2" />
              <label className="flex min-w-0 flex-col gap-1 text-sm font-medium">Pays
                <select className={champ} value={p.pays} autoComplete="country"
                  onChange={(e) => setP({ ...p, pays: e.target.value, province: e.target.value === "CA" ? "QC" : "" })}>
                  {PAYS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
                </select>
              </label>
              {p.pays === "CA" ? (
                <label className="flex min-w-0 flex-col gap-1 text-sm font-medium">Province ou territoire
                  <select className={champ} value={p.province} onChange={set("province")} autoComplete="address-level1">
                    {PROVINCES_CA.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
                  </select>
                </label>
              ) : (
                <Champ label="Province, État ou région" value={p.province} onChange={set("province")} autoComplete="address-level1" />
              )}
              <Champ label="Code postal" value={p.code_postal} onChange={set("code_postal")} autoComplete="postal-code" />
              <Champ label="Téléphone" type="tel" value={p.telephone} onChange={set("telephone")} autoComplete="tel" />
              <Champ label="Courriel" type="email" value={p.courriel} onChange={set("courriel")} autoComplete="email" />
              <Champ label="Contact d’urgence (nom)" value={p.urgence_nom} onChange={set("urgence_nom")} />
              <Champ label="Téléphone d’urgence" type="tel" value={p.urgence_tel} onChange={set("urgence_tel")} />
              <Champ label="Club" facultatif value={p.club} onChange={set("club")} />
              <Champ label="Commanditaire" facultatif value={p.commanditaire} onChange={set("commanditaire")} />
              <input type="text" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" value={piege} onChange={(e) => setPiege(e.target.value)} />
            </div>
            {a !== null && (a < 3 || a >= 100) && (
              <Message type="erreur">Vérifie la date de naissance : le pilote doit avoir entre 3 et 99 ans le jour de la course.</Message>
            )}
            {a !== null && a >= 3 && a < 100 && (
              <Message type={mineur ? "alerte" : "info"}>
                {mineur
                  ? `Pilote mineur (${a} ans le jour de la course) : un parent ou tuteur devra aussi signer la décharge.`
                  : `Pilote majeur (${a} ans le jour de la course).`}
              </Message>
            )}
          </div>
        )}

        {etape === 1 && (
          <div className="flex flex-col gap-4">
            <h2 className="text-lg font-semibold">Choisis tes catégories</h2>
            <p className="text-sm text-mute">Plusieurs disciplines possibles, un seul niveau par discipline (sauf exceptions prévues au guide).</p>
            {Object.keys(DISCIPLINES).map((d) => {
              const liste = categories.filter((c) => c.discipline === d);
              if (!liste.length) return null;
              return (
                <div key={d}>
                  <h3 className="mb-2 font-semibold">{DISCIPLINES[d]}</h3>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {liste.map((c) => {
                      const on = choix.includes(c.id);
                      const conflit = choisies.map((s) => [s, incompatibles(s, c, compatibles)] as const).find(([, r]) => r);
                      return (
                        <button
                          type="button" key={c.id} disabled={!!conflit && !on} onClick={() => basculer(c)}
                          className={`rounded-lg border p-3 text-left text-sm ${on ? "border-blue bg-blue/10" : "border-line"} disabled:cursor-not-allowed disabled:opacity-50`}
                        >
                          <span className="font-medium">{on ? "✓ " : ""}{c.nom}</span>
                          <span className="block text-xs text-mute">{c.niveau ? `Niveau ${c.niveau}` : "Ouverte à tous les niveaux"} · {Number(c.prix)}&nbsp;$</span>
                          {conflit && !on && <span className="block text-xs text-red-600">Incompatible avec {conflit[0].nom} ({conflit[1]})</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            <Message type="info">Total des frais : <b>{total}&nbsp;$</b>, payable sur place en argent comptant.</Message>
          </div>
        )}

        {etape === 2 && (
          <div className="flex flex-col gap-4">
            <h2 className="text-lg font-semibold">Véhicules et numéros</h2>
            <p className="text-sm text-mute">Pour chaque catégorie, indique le véhicule utilisé et choisis ton numéro.</p>
            {choisies.map((c) => {
              const ps = pris[c.id];
              const libre = ps ? premierLibre(ps) : null;
              const cur = numeros[c.id];
              const pg = plage[c.id] ?? 0;
              return (
                <div key={c.id} className="rounded-lg border border-line p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-medium">{c.nom}</h3>
                    {c.id in numeros ? (cur ? <Plaque n={cur} /> : <span className="flex items-center gap-2 text-xs text-blue">{libre ? <Plaque n={libre} /> : null} automatique</span>) : <span className="text-xs text-amber-600">Aucun numéro choisi</span>}
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-3">
                    <Champ label="Marque" value={vehicules[c.id]?.marque ?? ""} onChange={(e) => setVeh(c.id, "marque", e.target.value)} placeholder="ex. Yamaha" />
                    <Champ label="Modèle" value={vehicules[c.id]?.modele ?? ""} onChange={(e) => setVeh(c.id, "modele", e.target.value)} placeholder="ex. YZ450F" />
                    <Champ label="Cylindrée (cc)" value={vehicules[c.id]?.cylindree ?? ""} onChange={(e) => setVeh(c.id, "cylindree", e.target.value)} placeholder="ex. 450" inputMode="numeric" />
                  </div>
                  {!vehiculeOk(vehicules[c.id]) && choisies.some((x) => x.id !== c.id && vehiculeOk(vehicules[x.id])) && (
                    <div className="mt-2 flex flex-wrap gap-2 text-xs">
                      {choisies.filter((x) => x.id !== c.id && vehiculeOk(vehicules[x.id])).map((x) => (
                        <button type="button" key={x.id} onClick={() => setVehicules((v) => ({ ...v, [c.id]: { ...v[x.id] } }))} className="rounded border border-line px-2 py-1">
                          Même véhicule qu’en {x.nom} ({texteVeh(vehicules[x.id])})
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="mt-3 flex flex-wrap items-end gap-2">
                    <button type="button" onClick={() => setNumeros((n) => ({ ...n, [c.id]: null }))} className={`rounded-lg px-3 py-2 text-sm font-semibold ${c.id in numeros && !cur ? "bg-blue text-white" : "border border-blue text-blue"}`}>
                      {c.id in numeros && !cur ? "✓ " : ""}
                      Attribuer automatiquement
                    </button>
                    <span className="text-sm text-mute">ou</span>
                    <label className="flex flex-col gap-1 text-sm">Numéro personnalisé (1 à 4 caractères)
                      <input maxLength={4} value={essai[c.id] ?? ""} onChange={(e) => setEssai({ ...essai, [c.id]: e.target.value.toUpperCase() })} className={`${champ} w-28 uppercase`} />
                    </label>
                    <button type="button" onClick={() => verifier(c)} className="rounded-lg border border-line px-3 py-2 text-sm">Vérifier et réserver</button>
                  </div>
                  <details className="mt-3 text-sm">
                    <summary className="cursor-pointer text-mute">Voir les numéros libres par plage <span className="text-xs">(touche un numéro pour le choisir)</span></summary>
                    <div className="my-2 flex flex-wrap gap-1">
                      {Array.from({ length: 10 }, (_, k) => (
                        <button type="button" key={k} onClick={() => setPlage({ ...plage, [c.id]: k })} className={`rounded px-2 py-1 text-xs ${pg === k ? "bg-blue text-white" : "border border-line"}`}>{k * 100}–{k * 100 + 99}</button>
                      ))}
                    </div>
                    <div className="grid grid-cols-10 gap-1">
                      {Array.from({ length: 100 }, (_, i) => String(pg * 100 + i)).map((n) => (
                        <button type="button" key={n} disabled={!ps || ps.has(n)} onClick={(e) => choisirGrille(c, n, e.currentTarget)}
                          className={`rounded py-1.5 text-xs ${cur === n ? "bg-blue font-bold text-white" : "border border-line"} disabled:border-transparent disabled:line-through disabled:opacity-25`}>{n}</button>
                      ))}
                    </div>
                  </details>
                  {c.id in numeros && (
                    <p className="mt-3 rounded-lg bg-blue/10 px-3 py-2 text-sm">
                      ✓ Numéro {cur ? <b>#{cur}</b> : <>automatique{libre ? <> (prévu : <b>#{libre}</b>)</> : null}</>} retenu pour {c.nom}.
                    </p>
                  )}
                </div>
              );
            })}
            <p className="text-xs text-mute">Numéros automatiques de 0 à 999 (le plus petit libre, attribué à l’envoi). Numéro personnalisé : lettres et chiffres, unique dans la course. Les zéros au début sont conservés à l’affichage, mais 0004, 004, 04 et 4 comptent comme le même numéro.</p>
          </div>
        )}

        {etape === 3 && (
          <div className="flex flex-col gap-4">
            <h2 className="text-lg font-semibold">Décharge de responsabilité</h2>
            <p className="text-sm text-mute">Texte intégral du formulaire de l’assureur, rempli avec tes informations (en bleu).</p>
            <div className="contenu max-h-96 overflow-auto rounded-lg border border-line bg-bg p-3 text-sm" dangerouslySetInnerHTML={{ __html: decharge }} />
            <div className="grid gap-2">
              {CASES_DECHARGE.map(([k, t]) => (
                <Case key={k} coche={!!cases[k]} onChange={(v) => setCases({ ...cases, [k]: v })}>{t}</Case>
              ))}
            </div>
            <Champ label="Nom du participant (tape ton nom complet)" value={nomTape} onChange={(e) => setNomTape(e.target.value)} />
            <div>
              <p className="mb-1 text-sm font-medium">Signature <em className="font-normal text-mute">(facultative, en plus du nom tapé)</em></p>
              <ZoneSignature onChange={setDessin} />
            </div>
            {mineur && <Message type="alerte">Participant mineur : un parent ou tuteur devra aussi signer (prochaine étape).</Message>}
            <p className="text-xs text-mute">Seront enregistrés : version du formulaire, nom tapé, cases cochées, date, heure, adresse IP et signature si tracée.</p>
          </div>
        )}

        {etape === 4 && (
          <div className="flex flex-col gap-4">
            <h2 className="text-lg font-semibold">Parent ou tuteur</h2>
            <Message type="alerte">{p.prenom} aura {a} ans le jour de la course. Le parent ou tuteur recevra un lien par courriel pour lire la décharge et la signer.</Message>
            <div className="grid gap-3 sm:grid-cols-2">
              <Champ label="Nom du parent ou tuteur" value={parent.nom} onChange={setPar("nom")} />
              <Champ label="Téléphone" type="tel" value={parent.telephone} onChange={setPar("telephone")} />
              <Champ label="Courriel" type="email" value={parent.courriel} onChange={setPar("courriel")} />
            </div>
            <h3 className="border-t border-line pt-4 font-semibold">2e parent ou tuteur <em className="font-normal text-mute">(facultatif)</em></h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <Champ label="Nom du 2e parent ou tuteur" value={parent.nom2} onChange={setPar("nom2")} />
              <Champ label="Courriel du 2e parent" type="email" value={parent.courriel2} onChange={setPar("courriel2")} />
            </div>
          </div>
        )}

        {etape === 5 && (
          <div className="flex flex-col gap-4">
            <h2 className="text-lg font-semibold">Résumé</h2>
            <table className="w-full text-sm">
              <tbody>
                {choisies.map((c) => (
                  <tr key={c.id} className="border-b border-line">
                    <td className="py-2 pr-2">{c.nom}{vehicules[c.id] && <span className="block text-xs text-mute">{texteVeh(vehicules[c.id])}{vehicules[c.id].cylindree.trim() && /^\d+$/.test(vehicules[c.id].cylindree.trim()) ? " cc" : ""}</span>}</td>
                    <td className="w-px whitespace-nowrap px-2 py-2 text-center">{numeros[c.id] ? <Plaque n={numeros[c.id]!} /> : pris[c.id] && premierLibre(pris[c.id]) ? <Plaque n={premierLibre(pris[c.id])!} /> : <span className="text-xs text-mute">…</span>}</td>
                    <td className="w-px whitespace-nowrap py-2 pl-2 text-right">{Number(c.prix)}&nbsp;$</td>
                  </tr>
                ))}
                <tr><td colSpan={2} className="py-2 pr-2 font-semibold">Total à payer sur place (comptant)</td><td className="whitespace-nowrap py-2 pl-2 text-right font-semibold">{total}&nbsp;$</td></tr>
              </tbody>
            </table>
            {mineur && <Message type="alerte">Une demande d’autorisation sera envoyée à {parent.nom}. Le jour de la course, le mineur doit être accompagné d’un adulte.</Message>}
            <Case coche={guide} onChange={setGuide}>
              J’ai lu le <button type="button" onClick={(e) => { e.preventDefault(); setGuideOuvert(true); }} className="text-blue underline">guide du participant</button> et je m’engage à le respecter, moi et mes accompagnateurs. Aucun remboursement après la pratique. Aucune substitution de pilote.
            </Case>
            <p className="text-xs text-mute">Tes renseignements sont traités selon notre <Link href="/confidentialite" target="_blank" className="underline">politique de confidentialité</Link>.</p>
          </div>
        )}
      </div>

      {erreur && <Message type="erreur">{erreur}</Message>}

      <div className="flex justify-between gap-2">
        {etape > 0 ? <button type="button" onClick={precedent} className="rounded-lg border border-line px-4 py-2">Retour</button> : <span />}
        {etape < 5 ? (
          <button type="button" onClick={suivant} disabled={!etapeOk} className="rounded-lg bg-blue px-5 py-2 font-semibold text-white disabled:opacity-50">Continuer</button>
        ) : (
          <button type="button" onClick={envoyer} disabled={!guide || envoi} className="rounded-lg bg-blue px-5 py-2 font-semibold text-white disabled:opacity-50">
            {envoi ? "Envoi…" : "Confirmer mon inscription"}
          </button>
        )}
      </div>
      {guideOuvert && (
        <div role="dialog" aria-modal="true" aria-label="Guide du participant" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3" onClick={() => setGuideOuvert(false)}>
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-xl bg-bg" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-line p-3">
              <h2 className="font-semibold">Guide du participant</h2>
              <button type="button" onClick={() => setGuideOuvert(false)} className="rounded-lg bg-blue px-3 py-1.5 text-sm font-semibold text-white">Fermer et revenir</button>
            </div>
            <div className="overflow-auto p-4">
              {GUIDE.map(([id, titre, html]) => (
                <section key={id} className="contenu mb-4 rounded-xl border border-line bg-card p-4">
                  <h3 className="mb-2 text-lg font-semibold">{titre}</h3>
                  <div dangerouslySetInnerHTML={{ __html: html }} />
                </section>
              ))}
            </div>
            <div className="border-t border-line p-3 text-right">
              <button type="button" onClick={() => { setGuide(true); setGuideOuvert(false); }} className="rounded-lg bg-blue px-4 py-2 text-sm font-semibold text-white">J’ai lu le guide</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
