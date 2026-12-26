// scripts/f7-rest.mjs · correr: node --env-file=.env scripts/f7-rest.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
const U = process.env.VITE_SUPABASE_URL, K = process.env.VITE_SUPABASE_ANON_KEY;
const SLUG = process.env.F7_SLUG_A ?? process.env.F7_SLUG ?? 'smoke-test';
if (!U || !K) { console.error('Faltan VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY'); process.exit(2); }
const H = { apikey: K, Authorization: `Bearer ${K}`, 'Content-Type': 'application/json' };
const req = async (p, m = 'GET', body) => { const r = await fetch(`${U}/rest/v1/${p}`, { method: m, headers: H, body: body ? JSON.stringify(body) : undefined }); const t = await r.text(); let b; try { b = JSON.parse(t); } catch { b = t; } return { s: r.status, b, t: t.slice(0, 300) }; };
const rpc = (fn, a) => req(`rpc/${fn}`, 'POST', a);
const R = []; const t = async (id, desc, fn) => { try { const [ok, d = ''] = await fn(); R.push({ id, desc, ok, d }); } catch (e) { R.push({ id, desc, ok: false, d: String(e).slice(0, 160) }); } };
const vacio = r => r.s === 200 && Array.isArray(r.b) && r.b.length === 0;

await t('R-01', 'anon no lee orders',       async () => { const r = await req('orders?select=id&limit=5');       return [vacio(r), `s=${r.s} filas=${r.b?.length}`]; });
await t('R-02', 'anon no lee order_items',  async () => { const r = await req('order_items?select=id&limit=5');  return [vacio(r), `s=${r.s}`]; });
await t('R-03', 'anon no lee memberships',  async () => { const r = await req('memberships?select=user_id&limit=5'); return [vacio(r), `s=${r.s}`]; });
await t('R-04', 'anon no lee profiles',     async () => { const r = await req('profiles?select=id&limit=5');     return [vacio(r), `s=${r.s}`]; });
await t('R-05', 'anon no inserta orders',   async () => { const r = await req('orders', 'POST', { business_id: '00000000-0000-0000-0000-000000000000' }); return [r.s >= 400, `s=${r.s}`]; });
await t('R-06', 'anon no actualiza products', async () => { const r = await req('products?is_active=eq.true', 'PATCH', { price_usd: 0.01 }); return [r.s >= 400 || vacio(r), `s=${r.s}`]; });
await t('R-07', 'negocio inactivo invisible', async () => { const r = await req('businesses?is_active=eq.false&select=id'); return [vacio(r), `s=${r.s}`]; });
await t('R-08', 'create_order rechaza payload vacío', async () => { const r = await rpc('create_order', { p_slug: SLUG, p_payload: {} }); return [r.s >= 400, r.t]; });
await t('R-09', 'get_order_status no filtra datos', async () => { const r = await rpc('get_order_status', { p_code: 'NOPE-000000', p_phone_last4: '0000' }); return [r.s >= 400 || r.t.trim() === '' || r.t.trim() === 'null', `s=${r.s}`]; });

mkdirSync('docs/reportes', { recursive: true });
writeFileSync('docs/reportes/f7-rest.json', JSON.stringify({ commit: 'fe87269', fecha: new Date().toISOString(), resultados: R }, null, 2));
R.forEach(r => console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.id} ${r.desc} ${r.d}`));
console.log(`REST: ${R.filter(r => r.ok).length}/${R.length}`);
console.log('PROBE →', JSON.stringify(await rpc('create_order', { p_slug: SLUG, p_payload: { items: [] } })));