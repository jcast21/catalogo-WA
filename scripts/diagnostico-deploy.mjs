// Diagnóstico del deploy (temporal): trae el HTML crudo y verifica estado/content-type
// de cada asset referenciado. Detecta el fallback SPA sirviendo JS como text/html.
const base = process.argv[2] ?? 'https://catalogo-wa.jimmycastillo21.workers.dev'

const r = await fetch(base + '/')
const html = await r.text()
console.log(`=== HTML crudo (${html.length} bytes, HTTP ${r.status}) ===`)
console.log(html)

const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
  .map((m) => m[1])
  .filter((u) => u.startsWith('/'))
console.log('=== Assets referenciados ===')
let mainJs = null
for (const u of refs) {
  const a = await fetch(base + u)
  console.log(a.status, a.headers.get('content-type'), u)
  if (u.endsWith('.js') && u.includes('index-')) mainJs = u
}

if (mainJs) {
  const js = await (await fetch(base + mainJs)).text()
  console.log(`=== Análisis del bundle index (${js.length} bytes) ===`)
  console.log('contiene host supabase real:', js.includes('hjgnixthbmrbesluejbp.supabase.co'))
  // Los chunks lazy (supabase, api) se referencian dentro del index.
  const chunks = [...new Set([...js.matchAll(/([A-Za-z0-9_-]+-[A-Za-z0-9_-]{8}\.js)/g)].map((m) => m[1]))]
  const supa = chunks.find((c) => c.startsWith('supabase-'))
  console.log('chunk supabase referenciado:', supa ?? '(no encontrado)')
  if (supa) {
    const s = await (await fetch(base + '/assets/' + supa)).text()
    console.log(`=== chunk supabase (${s.length} bytes) ===`)
    console.log('contiene host supabase real:', s.includes('hjgnixthbmrbesluejbp.supabase.co'))
    const m = s.match(/https:\/\/[a-z0-9]+\.supabase\.co/)
    console.log('URL supabase detectada:', m ? m[0] : '(NINGUNA → env no horneada en el deploy)')
    console.log('contiene "Falta configurar":', s.includes('Falta configurar'))
  }
}
