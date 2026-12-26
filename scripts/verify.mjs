import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

const fase = process.argv[2] ?? 'F0';
const out = { fase, fecha: new Date().toISOString(), commit: '', pasos: [], js_gzip_kb: null, secretos: [], gate: 'rojo' };
try { out.commit = execSync('git rev-parse --short HEAD').toString().trim(); } catch {}
mkdirSync('docs/logs', { recursive: true });
mkdirSync('docs/reportes', { recursive: true });

for (const [nombre, cmd] of [['typecheck','npm run typecheck'],['lint','npm run lint'],['test','npm run test'],['rls','npm run test:rls'],['build','npm run build']]) {
  const t0 = Date.now();
  try { execSync(cmd, { stdio: 'pipe' }); out.pasos.push({ nombre, ok: true, ms: Date.now() - t0 }); }
  catch (e) {
    const log = (e.stdout?.toString() ?? '') + (e.stderr?.toString() ?? '');
    writeFileSync(`docs/logs/${fase}-${nombre}.log`, log);
    out.pasos.push({ nombre, ok: false, ms: Date.now() - t0, log: `docs/logs/${fase}-${nombre}.log`, cola: log.trim().split('\n').slice(-12) });
  }
}
try {
  const dir = 'dist/assets';
  out.js_gzip_kb = +(readdirSync(dir).filter(f => f.endsWith('.js'))
    .reduce((a, f) => a + gzipSync(readFileSync(join(dir, f))).length, 0) / 1024).toFixed(1);
} catch {}
try {
  const patrones = [/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/, /\b\d{8,10}:AA[0-9A-Za-z_-]{30,}\b/, /sk-[A-Za-z0-9]{20,}/];
  for (const f of execSync('git ls-files').toString().split('\n').filter(Boolean)) {
    if (/\.env\.example$|^docs\/logs\//.test(f)) continue;
    if (/(^|\/)\.env(\.|$)/.test(f)) { out.secretos.push({ archivo: f, motivo: '.env versionado' }); continue; }
    if (!/\.(ts|tsx|js|mjs|json|md|sql|toml|yml|yaml|html|css)$/.test(f)) continue;
    if (statSync(f).size > 512_000) continue;
    const txt = readFileSync(f, 'utf8');
    patrones.forEach((p, i) => { if (p.test(txt)) out.secretos.push({ archivo: f, motivo: `patrón ${i}` }); });
  }
} catch {}
const pasosOk = out.pasos.every(p => p.ok);
out.gate = (pasosOk && out.secretos.length === 0 && (out.js_gzip_kb === null || out.js_gzip_kb < 300)) ? 'verde' : 'rojo';
writeFileSync(`docs/reportes/verify-${fase}.json`, JSON.stringify(out, null, 2));
console.log(`FASE ${fase} · commit ${out.commit}`);
out.pasos.forEach(p => console.log(`${p.ok ? 'OK  ' : 'FAIL'} ${p.nombre} (${p.ms} ms)`));
console.log(`js gzip: ${out.js_gzip_kb} KB · secretos: ${out.secretos.length}`);
console.log(`GATE: ${out.gate.toUpperCase()}`);
process.exit(out.gate === 'verde' ? 0 : 1);