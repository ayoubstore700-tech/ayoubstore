// معاينة المنتج لفيسبوك وغيره: /p/رقم
const SB = 'https://nfgnwdposvdqberqbsmb.supabase.co';
const KEY = 'sb_publishable_U0x6fZozKXySqMqewWJ0YQ_6lihhfQ2';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

export default async (request) => {
  const url = new URL(request.url);
  const id = url.pathname.match(/^\/p\/(\d{1,12})\/?$/)?.[1];
  const go = id ? '/#/p/' + id : '/';
  let p;
  try {
    const r = await fetch(`${SB}/rest/v1/products?id=eq.${id}&hidden=is.false&select=name,price,description,thumb,images`,
      { headers: { apikey: KEY } });
    if (r.ok) p = (await r.json())[0];
  } catch {}
  if (!id || !p) return Response.redirect(url.origin + go, 302);
  const title = `${p.name} - ${Number(p.price).toLocaleString('en-US')} د.ج`;
  const desc = (p.description || 'AYOUB STORE - الدفع عند الاستلام').slice(0, 200);
  const image = p.images?.[0] || p.thumb || url.origin + '/logo.png';
  const meta = (k, v) => `<meta property="${k}" content="${esc(v)}">`;
  return new Response(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<title>${esc(title)}</title>
${meta('og:type', 'website')}${meta('og:site_name', 'AYOUB STORE')}${meta('og:title', title)}
${meta('og:description', desc)}${meta('og:image', image)}${meta('og:url', url.origin + '/p/' + id)}
<meta name="twitter:card" content="summary_large_image">
<script>location.replace('${go}')</script></head>
<body><a href="${go}">${esc(title)}</a></body></html>`,
    { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } });
};

export const config = { path: '/p/*' };
