// Cloudflare Pages: /a/<id> dă previzualizarea unui anunț pentru Facebook, WhatsApp etc., apoi duce omul la anunț.
// /a/<id>/foto trimite fotografia ca imagine. Folosește doar date deja publice.
const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function onRequestGet({ request, params, env }) {
  const { origin } = new URL(request.url),
    [id, part, ...rest] = params.path || [];
  if (!ID.test(id) || rest.length || (part && part !== "foto")) return Response.redirect(origin + "/", 302);
  const target = `/#anunt-${id}`;
  const rpc = async (name) => {
    const cfg = JSON.parse(env.REGASIT_CONFIG);
    const r = await fetch(`${cfg.url}/rest/v1/rpc/${name}`, {
      method: "POST",
      headers: { apikey: cfg.key, "Content-Type": "application/json" },
      body: JSON.stringify({ ad_id: id }),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) throw new Error(`${name} ${r.status}`);
    return r.json();
  };
  try {
    if (part) {
      const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/s.exec((await rpc("get_photo")) || "");
      if (!m) return new Response("Fără fotografie", { status: 404 });
      return new Response(Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0)), {
        headers: { "Content-Type": m[1], "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff" },
      });
    }
    const a = await rpc("share_ad");
    if (!a) return Response.redirect(origin + target, 302);
    const state = a.closed ? "Recuperat" : a.t === "l" ? "Pierdut" : "Găsit",
      title = `${state}: ${a.title}${a.ini ? ", " + a.ini : ""}`,
      place = a.via ? `${a.city} → ${a.city2}` : a.city,
      text = [`${place}, ${a.date.split("-").reverse().join(".")}`, a.desc].filter(Boolean).join(". ").slice(0, 250),
      image = a.hasPhoto ? `${origin}/a/${id}/foto` : `${origin}/icon-512.png`;
    return new Response(
      `<!doctype html><html lang="ro"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · regasit.ro</title><meta name="robots" content="noindex"><meta name="description" content="${esc(text)}"><meta property="og:type" content="website"><meta property="og:site_name" content="regasit.ro"><meta property="og:locale" content="ro_RO"><meta property="og:url" content="${origin}/a/${id}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(text)}"><meta property="og:image" content="${image}"><meta name="twitter:card" content="${a.hasPhoto ? "summary_large_image" : "summary"}"><script>location.replace(${JSON.stringify(target)})</script></head><body><p><a href="${target}">${esc(title)}</a></p></body></html>`,
      { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300" } },
    );
  } catch (e) {
    console.error(e.message);
    // Fără previzualizare, dar linkul trebuie să ducă în continuare la anunț.
    return part ? new Response("Eroare", { status: 502 }) : Response.redirect(origin + target, 302);
  }
}
