// Diagnóstico de env (temporal): compara la anon key de .env contra el build local y el
// chunk supabase desplegado. No imprime la clave completa (solo longitud/presencia).
import { readFileSync, readdirSync } from 'node:fs'

const env = readFileSync('.env', 'utf8')
const get = (n) => (env.match(new RegExp(`^${n}=(.*)$`, 'm')) ?? [])[1]?.trim() ?? ''
const url = get('VITE_SUPABASE_URL')
const key = get('VITE_SUPABASE_ANON_KEY')
console.log('VITE_SUPABASE_URL:', url ? url : '(VACÍA)')
console.log('VITE_SUPABASE_ANON_KEY longitud:', key.length, '| prefijo:', key.slice(0, 6) || '(vacía)')

const localDir = 'dist/assets'
const localSupa = readdirSync(localDir).find((f) => f.startsWith('supabase-') && f.endsWith('.js'))
if (localSupa) {
  const js = readFileSync(`${localDir}/${localSupa}`, 'utf8')
  console.log(`BUILD LOCAL (${localSupa}): contiene URL=${js.includes(url)} contiene anon key=${key ? js.includes(key) : 'n/a'}`)
} else {
  console.log('BUILD LOCAL: no hay chunk supabase (falta npm run build)')
}

const base = 'https://catalogo-wa.jimmycastillo21.workers.dev'
const html = await (await fetch(base + '/')).text()
const indexRef = html.match(/\/assets\/(index-[A-Za-z0-9_-]+\.js)/)?.[1]
const indexJs = await (await fetch(`${base}/assets/${indexRef}`)).text()
const depSupa = [...new Set([...indexJs.matchAll(/(supabase-[A-Za-z0-9_-]{8}\.js)/g)].map((m) => m[1]))][0]
if (depSupa) {
  const js = await (await fetch(`${base}/assets/${depSupa}`)).text()
  console.log(`DEPLOY (${depSupa}): contiene URL=${js.includes(url)} contiene anon key=${key ? js.includes(key) : 'n/a'}`)
}
