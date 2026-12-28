// Creates a Stripe Checkout page for the pieces on the mannequin.
// Prices live in Stripe, found by lookup key, so the browser never decides what anything costs.
const KEY = Deno.env.get('STRIPE_SECRET_KEY')!;
const SITE = Deno.env.get('SITE_URL')!; // e.g. https://example.com/akrayi/
const IDS = new Set(['gown', 'coat', 'slip', 'corset', 'skirt', 'cape', 'blouse', 'trousers']);
const SIZES = new Set(['XS', 'S', 'M', 'L', 'XL', 'XXL']);
const cors = { 'Access-Control-Allow-Origin': new URL(SITE).origin, 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const stripe = async (path: string, init: RequestInit = {}) => {
  const r = await fetch('https://api.stripe.com/v1/' + path, { ...init, headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/x-www-form-urlencoded' } });
  const j = await r.json(); if (!r.ok) throw new Error(j.error?.message ?? 'Stripe error'); return j;
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply({ error: 'POST only' }, 405);
  try {
    const { items } = await req.json();
    if (!Array.isArray(items) || !items.length || items.length > 20 || items.some((i) => !IDS.has(i?.id) || !SIZES.has(i?.size))) return reply({ error: 'Unknown item' }, 400);
    const ids = [...new Set(items.map((i) => i.id))];
    const found = await stripe('prices?active=true&limit=100&' + ids.map((id) => `lookup_keys[]=${id}`).join('&'));
    const price = new Map<string, string>(found.data.map((p: { lookup_key: string; id: string }) => [p.lookup_key, p.id]));
    if (ids.some((id) => !price.has(id))) return reply({ error: 'A price is missing in Stripe' }, 500);
    const f = new URLSearchParams({ mode: 'payment', success_url: `${SITE}?paid={CHECKOUT_SESSION_ID}#niche`, cancel_url: `${SITE}#niche`, 'metadata[pieces]': items.map((i) => `${i.id}:${i.size}`).join(', ') });
    ids.forEach((id, n) => { f.set(`line_items[${n}][price]`, price.get(id)!); f.set(`line_items[${n}][quantity]`, String(items.filter((i) => i.id === id).length)); });
    const session = await stripe('checkout/sessions', { method: 'POST', body: f });
    return reply({ url: session.url });
  } catch (e) { console.error(e); return reply({ error: 'Checkout is not available right now' }, 500); }
});
