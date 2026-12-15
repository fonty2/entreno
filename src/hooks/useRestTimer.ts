import { useCallback, useEffect, useRef, useState } from 'react'
import { beep } from '../lib/sound'

/**
 * Temporizador de descanso basado en la hora real: guarda el momento en que
 * termina, así no se desajusta si bloqueas el móvil o cambias de app, y
 * sobrevive a recargar la app.
 */
interface StoredTimer {
  endAt: number
  totalSec: number
  label: string
}

const KEY = 'entreno.rest'

function load(): StoredTimer | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as StoredTimer) : null
  } catch {
    return null
  }
}

function store(t: StoredTimer | null) {
  if (t) localStorage.setItem(KEY, JSON.stringify(t))
  else localStorage.removeItem(KEY)
}

export interface RestTimer {
  /** null = no hay descanso activo. */
  timer: StoredTimer | null
  remainingSec: number
  finished: boolean
  start: (seconds: number, label: string) => void
  add: (seconds: number) => void
  stop: () => void
}

export function useRestTimer(): RestTimer {
  const [timer, setTimer] = useState<StoredTimer | null>(load)
  const [now, setNow] = useState(() => Date.now())
  const alerted = useRef<number | null>(null)

  useEffect(() => {
    if (!timer) return
    const id = window.setInterval(() => setNow(Date.now()), 250)
    const onVisible = () => setNow(Date.now())
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [timer])

  const remainingSec = timer ? Math.max(0, Math.ceil((timer.endAt - now) / 1000)) : 0
  const finished = !!timer && remainingSec === 0

  // Pita una sola vez al terminar (si la app está a la vista).
  useEffect(() => {
    if (finished && timer && alerted.current !== timer.endAt) {
      alerted.current = timer.endAt
      // Si hace más de 1 minuto que terminó (p. ej. volviste a la app tarde), no pita.
      if (Date.now() - timer.endAt < 60_000) beep()
    }
  }, [finished, timer])

  // Se cierra solo un rato después de terminar.
  useEffect(() => {
    if (!finished || !timer) return
    const id = window.setTimeout(() => {
      store(null)
      setTimer(null)
    }, 15_000)
    return () => window.clearTimeout(id)
  }, [finished, timer])

  const start = useCallback((seconds: number, label: string) => {
    if (seconds <= 0) return
    const t = { endAt: Date.now() + seconds * 1000, totalSec: seconds, label }
    store(t)
    setNow(Date.now())
    setTimer(t)
  }, [])

  const add = useCallback((seconds: number) => {
    setTimer((prev) => {
      if (!prev) return prev
      const base = Math.max(prev.endAt, Date.now())
      const t = { ...prev, endAt: base + seconds * 1000, totalSec: prev.totalSec + seconds }
      store(t)
      return t
    })
    setNow(Date.now())
  }, [])

  const stop = useCallback(() => {
    store(null)
    setTimer(null)
  }, [])

  return { timer, remainingSec, finished, start, add, stop }
}

export function formatClock(totalSec: number): string {
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${m}:${String(s).padStart(2, '0')}`
}
