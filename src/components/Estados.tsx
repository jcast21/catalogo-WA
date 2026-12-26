export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return (
    <p role="status" className="p-6 text-slate-600">
      {texto}
    </p>
  )
}

export function AvisoError({ mensaje }: { mensaje: string }) {
  return (
    <div role="alert" className="m-6 rounded border border-red-300 bg-red-50 p-4 text-red-900">
      {mensaje}
    </div>
  )
}
