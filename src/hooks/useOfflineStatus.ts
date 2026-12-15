import { useEffect, useState } from 'react'

/**
 * Indica si la app ya se puede abrir sin conexión.
 *
 * En iPhone la app del icono de inicio tiene su propio almacenamiento (aparte
 * de Safari): solo queda lista para usarse sin conexión después de abrirla
 * desde el icono con internet y dejar que el service worker guarde los archivos.
 */
export type OfflineStatus = 'preparando' | 'listo' | 'no_disponible'

async function isOfflineReady(): Promise<boolean> {
  if (!navigator.serviceWorker?.controller) return false
  const keys = await caches.keys()
  const precache = keys.find((k) => k.startsWith('workbox-precache'))
  if (!precache) return false
  const requests = await (await caches.open(precache)).keys()
  return requests.some((r) => new URL(r.url).pathname.endsWith('/index.html'))
}

export function useOfflineStatus(): OfflineStatus {
  // En `npm run dev` no hay service worker: no tiene sentido avisar.
  const supported = !import.meta.env.DEV && 'serviceWorker' in navigator && 'caches' in window && window.isSecureContext
  const [status, setStatus] = useState<OfflineStatus>(supported ? 'preparando' : 'no_disponible')

  useEffect(() => {
    if (!supported) return
    let stopped = false
    let timer: number | undefined

    const check = async () => {
      if (stopped) return
      const ready = await isOfflineReady().catch(() => false)
      if (stopped) return
      setStatus(ready ? 'listo' : 'preparando')
      if (!ready) timer = window.setTimeout(check, 1500)
    }

    navigator.serviceWorker.addEventListener('controllerchange', check)
    void check()
    return () => {
      stopped = true
      window.clearTimeout(timer)
      navigator.serviceWorker.removeEventListener('controllerchange', check)
    }
  }, [supported])

  return status
}

export const OFFLINE_LABEL: Record<OfflineStatus, string> = {
  preparando: 'Preparando… deja la app abierta con internet unos segundos',
  listo: 'Lista: funciona sin conexión',
  no_disponible: 'No disponible en este navegador',
}
