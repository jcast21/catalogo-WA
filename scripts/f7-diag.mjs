// node --env-file=.env scripts/f7-diag.mjs
const U = process.env.VITE_SUPABASE_URL, K = process.env.VITE_SUPABASE_ANON_KEY;
const T = process.env.F7_TOKEN_A, SA = process.env.F7_SLUG_A, SB = process.env.F7_SLUG_B;
const H = tk => ({ apikey: K, Authorization: `Bearer ${tk ?? K}`, 'Content-Type': 'application/json', Prefer: 'return=representation' });
const call = async (p, m = 'GET', b, tk) => { const r = await fetch(`${U}/rest/v1/${p}`, { method: m, headers: H(tk), body: b ? JSON.stringify(b) : undefined }); const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { s: r.status, b: j, t: t.slice(0, 200) }; };
const rpc = (fn, a, tk) => call(`rpc/${fn}`, 'POST', a, tk);
console.log('SLUGS', SA, SB, '· token', T ? 'presente' : 'AUSENTE');
const A = (await call(`businesses?slug=eq.${SA}&select=id,name`)).b?.[0];
const B = (await call(`businesses?slug=eq.${SB}&select=id,name`)).b?.[0];
console.log('A =', A, '\nB =', B);
console.log('MEMBRESÍAS del token:', JSON.stringify((await call('memberships?select=business_id,role', 'GET', undefined, T)).b));
const ord = await call(`orders?business_id=eq.${A.id}&select=id&limit=3`, 'GET', undefined, T);
console.log('¿este token ve pedidos de A?', ord.s, Array.isArray(ord.b) ? ord.b.length : ord.t);
const mk = async o => { const r = await call('products', 'POST', { business_id: A.id, name: 'F7-DIAG', price_usd: 10, ...o }, T); console.log('crear', JSON.stringify(o), '→', r.s, r.t); return r.b?.[0]?.id; };
const cero = await mk({ stock: 0 }), dos = await mk({ stock: 2 }), inact = await mk({ is_active: false });
const P = pid => ({ customer_name: 'F7-DIAG', customer_phone: '04149876543', delivery_type: 'pickup', items: [{ product_id: pid, qty: 5 }] });
for (const [lbl, pid] of [['stock 0', cero], ['stock 2 / qty 5', dos], ['inactivo', inact]])
  console.log(lbl, '→', (await rpc('create_order', { p_slug: SA, p_payload: P(pid) })).t);
const x = '<img src=x onerror=alert(1)>';
const base = (await call(`products?business_id=eq.${A.id}&is_active=eq.true&select=id&limit=1`)).b?.[0]?.id;
const cr = await rpc('create_order', { p_slug: SA, p_payload: { customer_name: 'F7-DIAG', customer_phone: '04149876544', delivery_type: 'delivery', address: x, customer_note: x, items: [{ product_id: base, qty: 1 }] } });
console.log('XSS creado:', cr.s, cr.b?.code);
if (cr.b?.code) console.log('GUARDADO:', JSON.stringify((await call(`orders?code=eq.${cr.b.code}&select=customer_note,address`, 'GET', undefined, T)).b));
const ids = [cero, dos, inact].filter(Boolean);
if (ids.length) await call(`products?id=in.(${ids.join(',')})`, 'DELETE', undefined, T);