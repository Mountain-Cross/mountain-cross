"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function supprimerTests(): Promise<{ ok: boolean; message: string }> {
  const supabase = await createClient();
  const { error, count } = await supabase.from("inscriptions").delete({ count: "exact" }).eq("test", true);
  if (error) return { ok: false, message: "Suppression refusée (accès administrateur requis)." };
  revalidatePath("/admin/inscriptions");
  return { ok: true, message: `${count ?? 0} inscription(s) de test supprimée(s)` };
}
