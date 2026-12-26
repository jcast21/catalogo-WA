// Lógica pura de sync-rates, agnóstica de plataforma (Request/Response/fetch estándar).
// Se prueba en Node/vitest sin Deno; index.ts solo inyecta las dependencias reales.

export interface FilaTasa {
  source: 'oficial' | 'paralelo'
  value: number
  source_updated_at: string
}

export interface ResultadoParseo {
  filas: FilaTasa[]
  errores: string[]
}

const FUENTES_VALIDAS = ['oficial', 'paralelo'] as const

// Valida la respuesta de GET https://ve.dolarapi.com/v1/dolares
// (array de { fuente, promedio, fechaActualizacion }). Solo oficial y paralelo.
export function parsearDolarapi(json: unknown): ResultadoParseo {
  const errores: string[] = []
  const filas: FilaTasa[] = []
  if (!Array.isArray(json)) {
    return { filas, errores: ['la respuesta de DolarAPI no es un arreglo'] }
  }
  for (const entrada of json) {
    if (typeof entrada !== 'object' || entrada === null) {
      errores.push('entrada inválida en la respuesta')
      continue
    }
    const fuente = (entrada as Record<string, unknown>).fuente
    const promedio = (entrada as Record<string, unknown>).promedio
    const fecha = (entrada as Record<string, unknown>).fechaActualizacion
    if (typeof fuente !== 'string' || !FUENTES_VALIDAS.includes(fuente as (typeof FUENTES_VALIDAS)[number])) {
      continue // fuentes no soportadas (p. ej. bitcoin) se ignoran sin error
    }
    const valor = Number(promedio)
    if (!Number.isFinite(valor) || valor <= 0) {
      errores.push(`promedio inválido para ${fuente}`)
      continue
    }
    if (typeof fecha !== 'string' || Number.isNaN(Date.parse(fecha))) {
      errores.push(`fechaActualizacion inválida para ${fuente}`)
      continue
    }
    filas.push({ source: fuente as FilaTasa['source'], value: valor, source_updated_at: fecha })
  }
  return { filas, errores }
}

export interface DependenciasSync {
  cronSecret: string | undefined
  fetchDolarapi: () => Promise<unknown>
  insertar: (filas: FilaTasa[]) => Promise<{ guardadas: number; error?: string }>
}

// Handler del endpoint: valida el secreto propio (NO usa service key para autenticar),
// obtiene las tasas y las guarda. Responde { ok, guardadas, errores }.
export async function manejarSync(req: Request, deps: DependenciasSync): Promise<Response> {
  if (req.method !== 'POST') {
    return Response.json({ ok: false, guardadas: 0, errores: ['método no permitido'] }, { status: 405 })
  }
  const secreto = req.headers.get('x-cron-secret')
  if (!deps.cronSecret || secreto !== deps.cronSecret) {
    return Response.json({ ok: false, guardadas: 0, errores: ['no autorizado'] }, { status: 401 })
  }

  let json: unknown
  try {
    json = await deps.fetchDolarapi()
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'error desconocido'
    return Response.json({ ok: false, guardadas: 0, errores: [`fetch DolarAPI: ${msg}`] }, { status: 502 })
  }

  const { filas, errores } = parsearDolarapi(json)
  if (filas.length === 0) {
    return Response.json({ ok: false, guardadas: 0, errores: errores.length ? errores : ['sin tasas válidas'] }, { status: 502 })
  }

  const { guardadas, error } = await deps.insertar(filas)
  if (error) errores.push(`insert: ${error}`)
  const ok = guardadas > 0 && errores.length === 0
  return Response.json({ ok, guardadas, errores }, { status: ok ? 200 : 207 })
}
