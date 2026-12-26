import { useEffect, useState } from 'react'

export function Qr({ texto, alt }: { texto: string; alt: string }) {
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    let vivo = true
    import('qrcode')
      .then((QR) => QR.toDataURL(texto, { width: 220, margin: 1 }))
      .then((url) => {
        if (vivo) setSrc(url)
      })
      .catch(() => {
        if (vivo) setSrc(null)
      })
    return () => {
      vivo = false
    }
  }, [texto])

  // El QR es un extra visual: si el navegador no puede generarlo, el link de seguimiento sigue disponible.
  if (!src) return null
  return <img src={src} alt={alt} width={220} height={220} className="mt-2 rounded border border-slate-200" />
}
