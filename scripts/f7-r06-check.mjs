// scripts/f7-r06-check.mjs · node --env-file=.env scripts/f7-r06-check.mjs
const U = process.env.VITE_SUPABASE_URL, K = process.env.VITE_SUPABASE_ANON_KEY;
const H = { apikey: K, Authorization: `Bearer ${K}`, 'Content-Type': 'application/json' };
const p = (await fetch(`${U}/rest/v1/products?is_active=eq.true&select=id,price_usd&limit=1`, { headers: H }).then(r => r.json()))[0];
if (!p) { console.error('sin productos visibles'); process.exit(2); }
const r = await fetch(`${U}/rest/v1/products?id=eq.${p.id}`, { method: 'PATCH', headers: { ...H, Prefer: 'return=representation' }, body: JSON.stringify({ price_usd: p.price_usd }) });
const t = await r.text(); let rows; try { rows = JSON.parse(t); } catch { rows = t; }
const wrote = Array.isArray(rows) && rows.length > 0;
console.log('status', r.status, '· filas afectadas', Array.isArray(rows) ? rows.length : rows);
console.log(wrote ? '🔴 VULNERABLE: anon actualizó una fila' : '🟢 SEGURO: 0 filas, RLS bloquea (el 204 era artefacto del test)');