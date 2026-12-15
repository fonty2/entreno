// Pitidos con Web Audio. En iPhone el audio solo se puede activar tras un toque
// del usuario: por eso `unlockAudio()` se llama al apuntar cada serie.

let ctx: AudioContext | undefined

function getContext(): AudioContext | undefined {
  if (ctx) return ctx
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return undefined
  ctx = new AC()
  return ctx
}

/** Llamar dentro de un toque: deja el audio listo para sonar más tarde. */
export function unlockAudio(): void {
  const c = getContext()
  if (!c) return
  if (c.state === 'suspended') void c.resume()
  // Un sonido inaudible "despierta" el audio en iOS.
  const osc = c.createOscillator()
  const gain = c.createGain()
  gain.gain.value = 0.0001
  osc.connect(gain).connect(c.destination)
  osc.start()
  osc.stop(c.currentTime + 0.01)
}

/** Tres pitidos cortos (fin del descanso). */
export function beep(times = 3): void {
  const c = getContext()
  if (!c) return
  if (c.state === 'suspended') void c.resume()
  for (let i = 0; i < times; i++) {
    const t = c.currentTime + i * 0.28
    const osc = c.createOscillator()
    const gain = c.createGain()
    osc.type = 'sine'
    osc.frequency.value = i === times - 1 ? 1320 : 880
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.5, t + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2)
    osc.connect(gain).connect(c.destination)
    osc.start(t)
    osc.stop(t + 0.22)
  }
  // En Android vibra; en iPhone no está permitido (se ignora).
  navigator.vibrate?.([200, 100, 200])
}
