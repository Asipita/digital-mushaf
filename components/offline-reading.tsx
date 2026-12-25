import { useCallback, useEffect, useRef, useState } from 'react'

type OfflineStatus = {
  ready: boolean; phase: 'idle' | 'downloading' | 'paused' | 'ready' | 'error'
  downloaded: number; total: number; bytes: number; totalBytes: number
  updateAvailable: boolean; hasDownload: boolean; error: string
}
type Reply = { ok: boolean; status?: OfflineStatus; error?: string }
const megabytes = (bytes: number) => Math.ceil(bytes / 1048576)

export function OfflineReading() {
  const [status, setStatus] = useState<OfflineStatus | null>(null)
  const [error, setError] = useState('')
  const [unavailable, setUnavailable] = useState(false)
  const [updateReady, setUpdateReady] = useState(false)
  const [operation, setOperation] = useState('')
  const registration = useRef<ServiceWorkerRegistration | null>(null)

  const request = useCallback(async (type: string): Promise<Reply> => {
    const worker = navigator.serviceWorker.controller ?? registration.current?.active
    if (!worker) throw new Error('The app is preparing offline support. Reload and try again.')
    return new Promise((resolve, reject) => {
      const channel = new MessageChannel()
      const timer = setTimeout(() => { channel.port1.close(); reject(new Error('Offline support could not respond. Close other app windows, then reopen and try again.')) }, 20000)
      channel.port1.onmessage = (event: MessageEvent<Reply>) => {
        clearTimeout(timer); channel.port1.close()
        if (!event.data.ok) reject(new Error(event.data.error))
        else resolve(event.data)
      }
      worker.postMessage({ type }, [channel.port2])
    })
  }, [])

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !window.isSecureContext || !('serviceWorker' in navigator) || !('caches' in window)) { setUnavailable(true); return }
    let cancelled = false
    let detach = () => {}
    const refresh = async () => {
      try {
        let timer: ReturnType<typeof setTimeout> | undefined
        const active = await Promise.race([
          navigator.serviceWorker.ready,
          new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('Offline support is not ready. Reload and try again.')), 20000) }),
        ]).finally(() => clearTimeout(timer))
        if (cancelled) return
        const changed = registration.current !== active
        registration.current = active
        const check = () => { if (!cancelled) setUpdateReady(!!active.waiting) }
        check()
        const found = () => active.installing?.addEventListener('statechange', check)
        if (changed) { detach(); active.addEventListener('updatefound', found); detach = () => active.removeEventListener('updatefound', found) }
        if (!active.waiting) {
          const result = await request('MUSHAF_OFFLINE_STATUS')
          if (!cancelled && result.status) { setStatus(result.status); setError('') }
        }
      } catch (failure) { if (!cancelled) setError(failure instanceof Error ? failure.message : 'Offline storage is unavailable.') }
    }
    const message = (event: MessageEvent) => { if (event.data?.type === 'MUSHAF_OFFLINE_STATUS') { setStatus(event.data.status); setError('') } }
    navigator.serviceWorker.addEventListener('message', message)
    window.addEventListener('online', refresh)
    window.addEventListener('focus', refresh)
    void refresh()
    return () => { cancelled = true; detach(); navigator.serviceWorker.removeEventListener('message', message); window.removeEventListener('online', refresh); window.removeEventListener('focus', refresh) }
  }, [request])

  const act = async (action: 'START' | 'PAUSE' | 'REMOVE') => {
    setError(''); setOperation(action)
    try {
      if (action === 'START') {
        if (!status?.totalBytes) throw new Error('Connect to the internet to prepare the offline download.')
        const estimate = await navigator.storage?.estimate?.().catch(() => null)
        if (estimate?.quota && estimate.usage !== undefined && estimate.quota - estimate.usage < (status.totalBytes - status.bytes) * 1.1) throw new Error('Not enough storage. Free some space and try again.')
        await navigator.storage?.persist?.().catch(() => false)
        setStatus({ ...status, phase: 'downloading', error: '' })
      }
      const result = await request(`MUSHAF_OFFLINE_${action}`)
      if (result.status) setStatus(result.status)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Offline storage is unavailable.')
      if (action === 'START') setStatus((previous) => previous ? { ...previous, phase: 'error' } : previous)
    } finally { setOperation('') }
  }

  const update = () => {
    if (!registration.current?.waiting) return
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true })
    registration.current.waiting.postMessage({ type: 'MUSHAF_ACTIVATE_UPDATE' })
  }
  const downloading = status?.phase === 'downloading'
  return <section aria-label="Offline reading">
    <h3>Offline reading</h3>
    {unavailable ? <p>Offline downloads are available in the production app in a supported browser over HTTPS.</p>
      : updateReady ? <><p>An app update is ready. Update before downloading the mushaf.</p><button type="button" onClick={update}>Update app</button></>
      : <>
        {status?.ready && <p role="status">All 604 pages and their fonts are available offline.</p>}
        {!status?.ready && <p>Save all 604 pages and their fonts on this device{status?.totalBytes ? ` · about ${megabytes(status.totalBytes)} MB` : ''}.</p>}
        {downloading && <><label htmlFor="offline-progress">Downloading · {megabytes(status.bytes)} of {megabytes(status.totalBytes)} MB</label><progress id="offline-progress" max={status.totalBytes || 1} value={status.bytes} /><p>Keep this app open until the download finishes.</p></>}
        {(error || status?.error) && <p role="alert">{error || status?.error}</p>}
        <div>
          {downloading ? <button type="button" disabled={!!operation} onClick={() => void act('PAUSE')}>Pause download</button>
            : status && (!status.ready || status.updateAvailable) && <button type="button" disabled={!!operation} onClick={() => void act('START')}>{operation === 'START' ? 'Preparing download…' : status.updateAvailable ? 'Update offline download' : status.downloaded ? 'Resume download' : 'Download complete mushaf'}</button>}
          {status?.hasDownload && !downloading && <button type="button" disabled={!!operation} onClick={() => void act('REMOVE')}>Remove offline download</button>}
        </div>
        {!status && !error && <p role="status">Checking offline support…</p>}
        {status?.ready && <p>Stored on this device. Clearing browser data or low storage can remove the download.</p>}
      </>}
  </section>
}
