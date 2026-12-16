"use client";

import { useActionState } from "react";
import type { Resultat } from "../actions";
import { changerRole, inviterMembre, retirerMembre } from "./actions";

const champ = "rounded-md border border-line bg-bg px-2 py-1 text-sm";
const OPTIONS = [
  ["benevole", "Bénévole"],
  ["officiel", "Officiel"],
  ["admin", "Administrateur"],
] as const;

function Etat({ r, pending }: { r: Resultat; pending: boolean }) {
  if (pending) return <span className="text-xs text-mute">…</span>;
  if (!r) return null;
  return <span className={`text-xs ${r.ok ? "text-green-600" : "text-red-600"}`}>{r.message}</span>;
}

export function FormInvitation() {
  const [r, action, pending] = useActionState(inviterMembre, null);
  return (
    <form action={action} className="flex flex-wrap items-end gap-2 rounded-xl border border-line bg-card p-4 text-sm">
      <label className="flex flex-1 flex-col gap-1">Courriel
        <input name="courriel" type="email" required className={`${champ} min-w-56`} />
      </label>
      <label className="flex flex-col gap-1">Nom (facultatif)
        <input name="nom" className={champ} />
      </label>
      <label className="flex flex-col gap-1">Rôle
        <select name="role" className={champ} defaultValue="benevole">
          {OPTIONS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
      </label>
      <button disabled={pending} className="rounded-md bg-blue px-3 py-1.5 font-semibold text-white disabled:opacity-60">
        Inviter
      </button>
      <Etat r={r} pending={pending} />
    </form>
  );
}

export function LigneMembre({ m, moi }: { m: { user_id: string; courriel: string; nom: string | null; role: string }; moi: boolean }) {
  const [r1, actRole, p1] = useActionState(changerRole, null);
  const [r2, actRetrait, p2] = useActionState(retirerMembre, null);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-card p-3 text-sm">
      <div>
        <p className="font-medium">{m.nom || m.courriel}{moi && " (toi)"}</p>
        {m.nom && <p className="text-xs text-mute">{m.courriel}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <form action={actRole} className="flex items-center gap-2">
          <input type="hidden" name="user_id" value={m.user_id} />
          <select name="role" defaultValue={m.role} className={champ} disabled={moi}>
            {OPTIONS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
          {!moi && <button disabled={p1} className="rounded-md border border-line px-2 py-1">Changer</button>}
        </form>
        {!moi && (
          <form
            action={actRetrait}
            onSubmit={(e) => {
              if (!window.confirm(`Retirer l’accès de ${m.courriel}?`)) e.preventDefault();
            }}
          >
            <input type="hidden" name="user_id" value={m.user_id} />
            <button disabled={p2} className="rounded-md border border-red-500/40 px-2 py-1 text-red-600">Retirer</button>
          </form>
        )}
        <Etat r={r1 ?? r2} pending={p1 || p2} />
      </div>
    </div>
  );
}
