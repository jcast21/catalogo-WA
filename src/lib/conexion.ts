import { useEffect, useState } from 'react'

export function useOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))
  useEffect(() => {
    const activar = () => setOnline(true)
    const desactivar = () => setOnline(false)
    window.addEventListener('online', activar)
    window.addEventListener('offline', desactivar)
    return () => {
      window.removeEventListener('online', activar)
      window.removeEventListener('offline', desactivar)
    }
  }, [])
  return online
}
