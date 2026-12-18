// Última modificació: 2026-12-17 10:51 CET
// Worker principal de laperallimonera.cat (Cloudflare Workers + Static
// Assets, en substitució de Netlify). Serveix els fitxers estàtics
// generats per `astro build` (carpeta dist/, via el binding ASSETS) i
// intercepta el POST del formulari de contacte (abans gestionat per
// Netlify Forms) per enviar l'email amb Resend.
//
// Requereix el secret RESEND_API_KEY configurat al Worker (Settings >
// Variables and Secrets, tipus "Secret").

// Bústia on arriben els missatges del formulari.
const DEST_EMAIL = "hola@laperallimonera.cat";

// Remitent amb el que s'envia l'email via Resend. Requereix tenir el
// domini laperallimonera.cat verificat a Resend (DKIM/SPF); mentre no
// ho estigui, Resend rebutjarà l'enviament amb aquest remitent.
const FROM_EMAIL = "Web laperallimonera.cat <formulari@laperallimonera.cat>";

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));
}

async function handleContactForm(request, env) {
  let formData;
  try {
    formData = await request.formData();
  } catch (err) {
    return new Response("Petició no vàlida.", { status: 400 });
  }

  // Honeypot (abans "data-netlify-honeypot"). Si ve emplenat és un bot:
  // responem 200 igualment perquè no sàpiga que ha fallat, però no
  // enviem res.
  const honeypot = (formData.get("bot-field") || "").toString().trim();
  if (honeypot) {
    return new Response(null, { status: 200 });
  }

  const nom = (formData.get("nom") || "").toString().trim();
  const empresa = (formData.get("empresa") || "").toString().trim();
  const email = (formData.get("email") || "").toString().trim();
  const telefon = (formData.get("telefon") || "").toString().trim();
  const missatge = (formData.get("missatge") || "").toString().trim();
  const accepta = formData.get("accepta");

  if (!nom || !empresa || !email || !missatge || !accepta) {
    return new Response("Falten camps obligatoris.", { status: 400 });
  }

  const resendResponse = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: FROM_EMAIL,
      to: DEST_EMAIL,
      reply_to: email,
      subject: `Nou missatge de contacte: ${nom} (${empresa})`,
      html: `
        <p><strong>Nom:</strong> ${escapeHtml(nom)}</p>
        <p><strong>Empresa/Botiga:</strong> ${escapeHtml(empresa)}</p>
        <p><strong>Email:</strong> ${escapeHtml(email)}</p>
        <p><strong>Telèfon:</strong> ${escapeHtml(telefon || "-")}</p>
        <p><strong>Missatge:</strong></p>
        <p>${escapeHtml(missatge).replace(/\n/g, "<br>")}</p>
      `,
    }),
  });

  if (!resendResponse.ok) {
    const errText = await resendResponse.text();
    console.error("Error enviant amb Resend:", resendResponse.status, errText);
    return new Response("Error enviant l'email.", { status: 502 });
  }

  return new Response(null, { status: 200 });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // El formulari de index.astro envia un POST a "/" (action="/"),
    // tal com estava configurat per a Netlify Forms. L'interceptem
    // aquí sense haver de tocar l'HTML ni el JS del formulari.
    if (request.method === "POST" && url.pathname === "/") {
      const contentType = request.headers.get("content-type") || "";
      if (
        contentType.includes("application/x-www-form-urlencoded") ||
        contentType.includes("multipart/form-data")
      ) {
        return handleContactForm(request, env);
      }
    }

    return env.ASSETS.fetch(request);
  },
};
