"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Resultat } from "../actions";

const ROLES = ["admin", "officiel", "benevole"];

async function exigerAdmin() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const { data: estAdmin } = await supabase.rpc("est_admin");
  if (!auth.user || estAdmin !== true) throw new Error("Accès refusé");
  return { supabase, moi: auth.user.id };
}

export async function inviterMembre(_prev: Resultat, form: FormData): Promise<Resultat> {
  try {
    await exigerAdmin();
  } catch {
    return { ok: false, message: "Accès administrateur requis." };
  }
  const courriel = String(form.get("courriel") ?? "").trim().toLowerCase();
  const role = String(form.get("role"));
  const nom = String(form.get("nom") ?? "").trim() || null;
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(courriel)) return { ok: false, message: "Courriel invalide." };
  if (!ROLES.includes(role)) return { ok: false, message: "Rôle invalide." };

  const admin = createAdminClient();
  const origine = `https://${(await headers()).get("host")}`;
  let userId: string | undefined;
  const { data: invite, error } = await admin.auth.admin.inviteUserByEmail(courriel, {
    redirectTo: `${origine}/auth/confirm`,
  });
  if (invite?.user) {
    userId = invite.user.id;
  } else {
    // Compte déjà existant : on lui donne simplement le rôle.
    const { data: liste } = await admin.auth.admin.listUsers({ perPage: 1000 });
    userId = liste?.users.find((u) => u.email?.toLowerCase() === courriel)?.id;
    if (!userId) return { ok: false, message: `Invitation impossible : ${error?.message ?? "erreur inconnue"}` };
  }
  const { error: e2 } = await admin.from("membres").upsert({ user_id: userId, role, nom });
  if (e2) return { ok: false, message: "Le rôle n’a pas pu être enregistré." };
  revalidatePath("/admin/membres");
  return { ok: true, message: invite?.user ? `Invitation envoyée à ${courriel}` : `${courriel} a maintenant ce rôle` };
}

export async function changerRole(_prev: Resultat, form: FormData): Promise<Resultat> {
  let ctx;
  try {
    ctx = await exigerAdmin();
  } catch {
    return { ok: false, message: "Accès administrateur requis." };
  }
  const userId = String(form.get("user_id"));
  const role = String(form.get("role"));
  if (!ROLES.includes(role)) return { ok: false, message: "Rôle invalide." };
  if (userId === ctx.moi && role !== "admin") {
    return { ok: false, message: "Tu ne peux pas retirer ton propre rôle d’administrateur." };
  }
  const { error } = await ctx.supabase.from("membres").update({ role }).eq("user_id", userId);
  if (error) return { ok: false, message: "Modification refusée." };
  revalidatePath("/admin/membres");
  return { ok: true, message: "Rôle modifié" };
}

export async function retirerMembre(_prev: Resultat, form: FormData): Promise<Resultat> {
  let ctx;
  try {
    ctx = await exigerAdmin();
  } catch {
    return { ok: false, message: "Accès administrateur requis." };
  }
  const userId = String(form.get("user_id"));
  if (userId === ctx.moi) return { ok: false, message: "Tu ne peux pas retirer ton propre accès." };
  // Supprime le compte : la personne ne peut plus se connecter (le rôle part avec).
  const { error } = await createAdminClient().auth.admin.deleteUser(userId);
  if (error) return { ok: false, message: "Retrait impossible." };
  revalidatePath("/admin/membres");
  return { ok: true, message: "Accès retiré" };
}
