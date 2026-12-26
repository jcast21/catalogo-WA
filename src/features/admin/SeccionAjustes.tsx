import { useState, type FormEvent } from 'react'
import { Qr } from '../../components/Qr'
import { guardarAjustes } from './api'
import { ajustesSchema } from './schema'
import type { Negocio } from '../catalogo/api'

export function SeccionAjustes({ negocio, onGuardado }: { negocio: Negocio; onGuardado: (n: Negocio) => void }) {
  const [form, setForm] = useState({
    name: negocio.name,
    whatsapp_phone: negocio.whatsapp_phone,
    telegram_chat_id: negocio.telegram_chat_id ?? '',
    theme_color: negocio.theme_color ?? '#047857',
    rate_source: negocio.rate_source,
    rate_manual: negocio.rate_manual == null ? '' : String(negocio.rate_manual)
  })
  const [aviso, setAviso] = useState<string | null>(null)
  const [exito, setExito] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const linkCatalogo = `${window.location.origin}/b/${negocio.slug}`

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setAviso(null)
    setExito(false)
    const resultado = ajustesSchema.safeParse(form)
    if (!resultado.success) {
      setAviso(resultado.error.issues[0].message)
      return
    }
    const v = resultado.data
    setGuardando(true)
    try {
      const valores = {
        name: v.name,
        whatsapp_phone: v.whatsapp_phone,
        telegram_chat_id: v.telegram_chat_id || null,
        theme_color: v.theme_color || null,
        rate_source: v.rate_source,
        rate_manual: v.rate_source === 'manual' ? Number(v.rate_manual) : null
      }
      await guardarAjustes(negocio.id, valores)
      onGuardado({ ...negocio, ...valores })
      setExito(true)
    } catch (err) {
      setAviso(err instanceof Error ? err.message : 'Error inesperado al guardar')
    } finally {
      setGuardando(false)
    }
  }

  async function copiarLink() {
    try {
      await navigator.clipboard.writeText(linkCatalogo)
      setCopiado(true)
    } catch {
      setAviso('No se pudo copiar automáticamente; selecciona el link y cópialo manualmente')
    }
  }

  return (
    <section aria-label="Ajustes" className="mt-4">
      <form onSubmit={guardar} noValidate className="space-y-3 rounded border border-slate-200 p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="aj-nombre" className="block text-sm font-medium">Nombre del negocio *</label>
            <input id="aj-nombre" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5" />
          </div>
          <div>
            <label htmlFor="aj-whatsapp" className="block text-sm font-medium">WhatsApp (formato 58…) *</label>
            <input id="aj-whatsapp" inputMode="tel" value={form.whatsapp_phone} onChange={(e) => setForm({ ...form, whatsapp_phone: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5" />
          </div>
          <div>
            <label htmlFor="aj-telegram" className="block text-sm font-medium">Telegram chat_id (opcional)</label>
            <input id="aj-telegram" value={form.telegram_chat_id} onChange={(e) => setForm({ ...form, telegram_chat_id: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5" />
          </div>
          <div>
            <label htmlFor="aj-color" className="block text-sm font-medium">Color del tema</label>
            <input id="aj-color" type="color" value={form.theme_color} onChange={(e) => setForm({ ...form, theme_color: e.target.value })} className="mt-1 h-10 w-20 rounded border border-slate-300" />
          </div>
          <div>
            <label htmlFor="aj-fuente" className="block text-sm font-medium">Fuente de la tasa *</label>
            <select id="aj-fuente" value={form.rate_source} onChange={(e) => setForm({ ...form, rate_source: e.target.value as Negocio['rate_source'] })} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5">
              <option value="oficial">Oficial</option>
              <option value="paralelo">Paralelo</option>
              <option value="manual">Manual</option>
            </select>
          </div>
          {form.rate_source === 'manual' && (
            <div>
              <label htmlFor="aj-tasa-manual" className="block text-sm font-medium">Tasa manual (Bs por USD) *</label>
              <input id="aj-tasa-manual" type="number" step="0.0001" min="0.0001" value={form.rate_manual} onChange={(e) => setForm({ ...form, rate_manual: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5" />
            </div>
          )}
        </div>
        {aviso && (
          <p role="alert" className="rounded border border-red-300 bg-red-50 p-2 text-sm text-red-900">{aviso}</p>
        )}
        {exito && (
          <p role="status" className="rounded border border-emerald-300 bg-emerald-50 p-2 text-sm text-emerald-900">Ajustes guardados.</p>
        )}
        <button type="submit" disabled={guardando} className="rounded bg-marca px-4 py-2 text-sm font-medium text-white disabled:bg-slate-300">
          {guardando ? 'Guardando…' : 'Guardar ajustes'}
        </button>
      </form>
      <div className="mt-6 rounded border border-slate-200 p-4">
        <h3 className="font-semibold">Link del catálogo</h3>
        <a href={linkCatalogo} className="mt-1 block break-all text-sm underline">{linkCatalogo}</a>
        <button type="button" onClick={copiarLink} className="mt-2 rounded border border-slate-300 px-3 py-1.5 text-sm">
          {copiado ? 'Link copiado' : 'Copiar link'}
        </button>
        <Qr texto={linkCatalogo} alt={`QR del catálogo de ${negocio.name}`} />
      </div>
    </section>
  )
}
