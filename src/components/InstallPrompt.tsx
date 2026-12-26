import { useEffect, useState } from 'react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export function InstallPrompt() {
  const [evento, setEvento] = useState<BeforeInstallPromptEvent | null>(null)

  useEffect(() => {
    const alPrompt = (e: Event) => {
      e.preventDefault()
      setEvento(e as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', alPrompt)
    return () => window.removeEventListener('beforeinstallprompt', alPrompt)
  }, [])

  if (!evento) return null
  const instalar = async () => {
    await evento.prompt()
    setEvento(null)
  }
  return (
    <button
      type="button"
      onClick={instalar}
      className="fixed bottom-4 right-4 rounded bg-marca px-4 py-2 text-sm font-medium text-white shadow-lg"
    >
      Instalar app
    </button>
  )
}
