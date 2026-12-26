const dinero = new Intl.NumberFormat('es-VE', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
})

const tasa = new Intl.NumberFormat('es-VE', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 4
})

const fecha = new Intl.DateTimeFormat('es-VE', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'America/Caracas'
})

export function usd(n: number): string {
  return `$${dinero.format(n)}`
}

export function bs(n: number): string {
  return `Bs ${dinero.format(n)}`
}

export function tasaBs(n: number): string {
  return tasa.format(n)
}

export function fechaHora(iso: string): string {
  return fecha.format(new Date(iso))
}
