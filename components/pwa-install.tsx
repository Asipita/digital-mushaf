import { useEffect, useState } from 'react'

type InstallPrompt = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export function PwaInstall() {
  const [installed, setInstalled] = useState(false)
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null)
  const [installing, setInstalling] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)')
    const update = () => setInstalled(standalone.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true)
    const available = (event: Event) => {
      event.preventDefault()
      setPrompt(event as InstallPrompt)
      setFailed(false)
    }
    const complete = () => { setInstalled(true); setPrompt(null) }
    update()
    standalone.addEventListener('change', update)
    window.addEventListener('beforeinstallprompt', available)
    window.addEventListener('appinstalled', complete)
    return () => {
      standalone.removeEventListener('change', update)
      window.removeEventListener('beforeinstallprompt', available)
      window.removeEventListener('appinstalled', complete)
    }
  }, [])

  const install = async () => {
    if (!prompt || installing) return
    setInstalling(true)
    setFailed(false)
    try {
      await prompt.prompt()
      await prompt.userChoice
    } catch { setFailed(true) }
    finally { setPrompt(null); setInstalling(false) }
  }

  if (installed) return null

  return <section aria-label="Install app">
    <h3>Install on your device</h3>
    {prompt && <button type="button" onClick={() => void install()} disabled={installing}>{installing ? 'Opening install…' : 'Install app'}</button>}
    {failed && <p role="status">The install prompt could not open. You can use your browser menu instead.</p>}
    {!prompt && <p>Use your browser’s Install app or Add to Home Screen action. On iPhone or iPad, open Share, then Add to Home Screen.</p>}
    <p>Reading requires an internet connection. Offline reading is not available yet.</p>
  </section>
}
