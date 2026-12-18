import "server-only";

const EXPEDITEUR = "Mountain Cross <inscriptions@mountain-cross.ca>";

export const echapper = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function gabarit(titre: string, corps: string) {
  return `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#0a1220">
<div style="background:#060a13;color:#fff;padding:16px 20px;border-radius:8px 8px 0 0;font-weight:bold">Mountain Cross Vallée-Jonction</div>
<div style="border:1px solid #d6dfeb;border-top:0;padding:20px;border-radius:0 0 8px 8px">
<h2 style="margin-top:0">${titre}</h2>${corps}
<p style="font-size:12px;color:#4f5d72;margin-top:24px">Mountain-Cross Vallée-Jonction · <a href="https://mountain-cross.ca/confidentialite">Confidentialité</a></p>
</div></div>`;
}

export const bouton = (href: string, texte: string) =>
  `<p style="text-align:center;margin:24px 0"><a href="${href}" style="background:#1e8bff;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:bold">${texte}</a></p>`;

// Envoie un courriel par Resend. Ne lance jamais d'erreur : un échec d'envoi ne doit pas bloquer l'inscription.
export type PieceJointe = { filename: string; content: string; content_id?: string };

export async function envoyerCourriel(a: string, sujet: string, html: string, pieces?: PieceJointe[]): Promise<boolean> {
  const cle = process.env.RESEND_API_KEY;
  if (!cle) {
    console.warn("RESEND_API_KEY absente : courriel non envoyé");
    return false;
  }
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${cle}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: EXPEDITEUR, to: [a], subject: sujet, html, ...(pieces ? { attachments: pieces } : {}) }),
    });
    if (!r.ok) console.error("Envoi Resend refusé", r.status);
    return r.ok;
  } catch {
    console.error("Envoi Resend impossible");
    return false;
  }
}
