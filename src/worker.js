// Última modificació: 2026-12-17 10:10 CET
// Worker principal de laperallimonera.cat (Cloudflare Workers + Static
// Assets, en substitució de Netlify). De moment només serveix els
// fitxers estàtics generats per `astro build` (carpeta dist/, via
// l'ASSETS binding configurat a wrangler.jsonc).
//
// Pas 3 (pendent): abans del fallback a ASSETS, afegir aquí la ruta
// POST /api/contact que rebrà el formulari de contacte i enviarà
// l'email via Resend (substitueix Netlify Forms).
export default {
  async fetch(request, env, ctx) {
    // TODO (pas 3): if (request.method === "POST" && new URL(request.url).pathname === "/api/contact") { ... }
    return env.ASSETS.fetch(request);
  },
};
