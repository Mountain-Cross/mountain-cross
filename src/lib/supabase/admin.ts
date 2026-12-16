import "server-only";
import { createClient } from "@supabase/supabase-js";

// Client avec la clé secrète : contourne la sécurité RLS. Serveur seulement,
// et toujours après avoir vérifié que l'appelant est administrateur.
export function createAdminClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function courrielsParId() {
  const { data } = await createAdminClient().auth.admin.listUsers({ perPage: 1000 });
  return new Map((data?.users ?? []).map((u) => [u.id, u.email ?? ""]));
}
