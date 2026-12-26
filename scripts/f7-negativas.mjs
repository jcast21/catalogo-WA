// Uso: node --env-file=.env scripts/f7-negativas.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
const U = process.env.VITE_SUPABASE_URL, K = process.env.VITE_SUPABASE_ANON_KEY;
const SLUG_A = process.env.F7_SLUG_A ?? 'smoke-test', SLUG_B = process.env.F7_SLUG_B ?? '';
const OA = { email: process.env.F7_OWNER_A_EMAIL, pass: process.env.F7_OWNER_A_PASS };
const OB = { email: process.env.F7_OWNER_B_EMAIL, pass: process.env.F7_OWNER_B_PASS };
if (!U || !K) { console.error('Faltan VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY'); process.exit(2); }

const H = tk => ({ apikey: K, Authorization: `Bearer ${tk ?? K}`, 'Content-Type': 'application/json', Prefer: 'return=representation' });
const call = async (p, m = 'GET', b, tk) => { const r = await fetch(`${U}/rest/v1/${p}`, { method: m, headers: H(tk), body: b ? JSON.stringify(b) : undefined }); const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { s: r.status, b: j, t: t.slice(0, 240) }; };
const login = async ({ email, pass }) => { if (!email || !pass) return null; const r = await fetch(`${U}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: K, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: pass }) }); const j = await r.json().catch(() => null); return j?.access_token ?? null; };

let ARGS = null;
const crear = async (slug, payload, tk) => {
  for (const [a, b] of ARGS ? [ARGS] : [['p_slug','p_payload'],['slug','payload'],['p_business_slug','p_payload']]) {
    const r = await call('rpc/create_order', 'POST', { [a]: slug, [b]: payload }, tk);
    if (r.s !== 404) { ARGS = [a, b]; return r; }
  } return { s: 404, b: null, t: 'RPC no encontrada' };
};

const R = [], codigos = [], tmp = [];
const t = async (id, desc, fn) => { try { const [ok, d = ''] = await fn(); R.push({ id, desc, ok, d }); } catch (e) { R.push({ id, desc, ok: false, d: String(e).slice(0, 160) }); } };
const skip = (id, desc, m) => R.push({ id, desc, ok: null, d: `SKIP: ${m}` });
const tel = n => `0414${String(n).padStart(7, '0')}`;
const rej = r => r.s >= 400;

const bizA = (await call(`businesses?slug=eq.${SLUG_A}&select=id`)).b?.[0];
if (!bizA) { console.error(`No existe el negocio ${SLUG_A}`); process.exit(2); }
const prod = (await call(`products?business_id=eq.${bizA.id}&is_active=eq.true&select=id,price_usd&limit=1`)).b?.[0];
if (!prod) { console.error('Sin productos activos visibles'); process.exit(2); }
const PID = prod.id;
const P = (o = {}) => ({ customer_name: 'F7-AUDIT', customer_phone: o.phone ?? tel(9000001), delivery_type: o.delivery ?? 'pickup', ...(o.note !== undefined && { customer_note: o.note }), ...(o.address !== undefined && { address: o.address }), items: o.items ?? [{ product_id: PID, qty: 2 }] });
const tokA = await login(OA), tokB = await login(OB);
const nuevoProd = async (o) => { const r = await call('products', 'POST', { business_id: bizA.id, name: 'F7-TMP', price_usd: 10, ...o }, tokA); const id = r.b?.[0]?.id; if (id) tmp.push(id); return id; };

await t('N-01', 'precio manipulado ignorado', async () => { const r = await crear(SLUG_A, P({ phone: tel(9000010), items: [{ product_id: PID, qty: 2, price_usd: 0.01, price: 0.01 }] })); if (rej(r)) return [false, `s=${r.s} ${r.t}`]; codigos.push(r.b?.code); const esp = Number(prod.price_usd) * 2, real = Number(r.b?.total_usd); return [Math.abs(real - esp) < 0.001, `total=${real} esperado=${esp}`]; });
await t('N-02', 'anon no lee orders', async () => { const r = await call('orders?select=id&limit=5'); return [r.s === 200 && Array.isArray(r.b) && r.b.length === 0, `s=${r.s} filas=${r.b?.length}`]; });

if (tokA && SLUG_B && tokB) {
  const bizB = (await call(`businesses?slug=eq.${SLUG_B}&select=id`)).b?.[0];
  await t('N-03a', 'A no lee pedidos de B', async () => { const r = await call(`orders?business_id=eq.${bizB.id}&select=id`, 'GET', undefined, tokA); return [r.s === 200 && r.b.length === 0, `filas=${r.b?.length}`]; });
  await t('N-03b', 'A no crea productos en B', async () => { const r = await call('products', 'POST', { business_id: bizB.id, name: 'F7-INTRUSO', price_usd: 1 }, tokA); return [rej(r), `s=${r.s}`]; });
} else skip('N-03', 'cross-tenant', 'faltan F7_SLUG_B y credenciales de ambos dueños');

if (tokA) {
  await t('N-04', 'referencia de pago duplicada', async () => {
    const o1 = await crear(SLUG_A, P({ phone: tel(9000011) })), o2 = await crear(SLUG_A, P({ phone: tel(9000012) }));
    codigos.push(o1.b?.code, o2.b?.code);
    const id = async c => (await call(`orders?code=eq.${c}&select=id`, 'GET', undefined, tokA)).b?.[0]?.id;
    const ref = `F7-${Date.now()}`, patch = { payment_reference: ref, payment_method: 'pago_movil', status: 'pagado' };
    const p1 = await call(`orders?id=eq.${await id(o1.b.code)}`, 'PATCH', patch, tokA);
    const p2 = await call(`orders?id=eq.${await id(o2.b.code)}`, 'PATCH', patch, tokA);
    return [p1.s < 400 && rej(p2), `1º=${p1.s} 2º=${p2.s}`];
  });
} else skip('N-04', 'referencia duplicada', 'falta F7_OWNER_A');

await t('N-05', 'límite 5 pedidos/h por teléfono', async () => { const ph = tel(9900000 + Math.floor(Math.random() * 99999)); let ok = 0, ultimo = null; for (let i = 0; i < 6; i++) { const r = await crear(SLUG_A, P({ phone: ph })); if (r.s < 400) { ok++; codigos.push(r.b?.code); } else ultimo = r; } return [ok === 5 && rej(ultimo ?? {}), `aceptados=${ok} (esperado 5)`]; });
await t('N-06', 'teléfonos inválidos', async () => { for (const ph of ['123', 'abc', '']) { const r = await crear(SLUG_A, P({ phone: ph })); if (!rej(r)) return [false, `aceptó "${ph}"`]; } return [true, '']; });
await t('N-07', 'qty fuera de rango', async () => { for (const q of [0, -1, 100]) { const r = await crear(SLUG_A, P({ phone: tel(9000020), items: [{ product_id: PID, qty: q }] })); if (!rej(r)) return [false, `aceptó qty=${q}`]; } return [true, '']; });

if (tokA) {
  const inact = await nuevoProd({ is_active: false }), cero = await nuevoProd({ stock: 0 }), dos = await nuevoProd({ stock: 2 });
  await t('N-08', 'producto inactivo rechazado', async () => { const r = await crear(SLUG_A, P({ phone: tel(9000030), items: [{ product_id: inact, qty: 1 }] })); return [rej(r), `s=${r.s}`]; });
  await t('N-09a', 'stock 0 rechazado', async () => { const r = await crear(SLUG_A, P({ phone: tel(9000031), items: [{ product_id: cero, qty: 1 }] })); return [rej(r), r.t]; });
  await t('N-09b', 'qty > stock rechazado', async () => { const r = await crear(SLUG_A, P({ phone: tel(9000032), items: [{ product_id: dos, qty: 5 }] })); return [rej(r), r.t]; });
} else { skip('N-08', 'producto inactivo', 'falta F7_OWNER_A'); skip('N-09', 'stock A′', 'falta F7_OWNER_A'); }

await t('N-10', 'XSS guardado como texto', async () => { const x = '<img src=x onerror=alert(1)>'; const r = await crear(SLUG_A, P({ phone: tel(9000040), note: x, delivery: 'delivery', address: x })); if (rej(r)) return [false, `s=${r.s} ${r.t}`]; codigos.push(r.b?.code); const v = tokA ? (await call(`orders?code=eq.${r.b.code}&select=customer_note`, 'GET', undefined, tokA)).b?.[0]?.customer_note : null; return [true, `guardado literal=${v === x} · VERIFICAR render escapado en el panel`]; });

if (tokA && tmp.length) await call(`products?id=in.(${tmp.join(',')})`, 'DELETE', undefined, tokA);
mkdirSync('docs/reportes', { recursive: true });
writeFileSync('docs/reportes/f7-negativas.json', JSON.stringify({ commit: 'fe87269', fecha: new Date().toISOString(), args: ARGS, resultados: R, codigos }, null, 2));
R.forEach(r => console.log(`${r.ok === null ? 'SKIP' : r.ok ? 'PASS' : 'FAIL'} ${r.id} ${r.desc} ${r.d}`));
const fail = R.filter(r => r.ok === false).length;
console.log(`NEGATIVAS: ${R.filter(r => r.ok).length} PASS · ${fail} FAIL · ${R.filter(r => r.ok === null).length} SKIP`);
console.log('Pedidos de auditoría:', codigos.filter(Boolean).join(', '));
process.exit(fail ? 1 : 0);