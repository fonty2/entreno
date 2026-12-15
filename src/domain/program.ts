import { effortLevel } from './effort'
import type { Block, EffortLevel, ProgramTemplate, SessionSlot, SessionTemplate, SetScheme } from './types'

const DAY_MS = 24 * 60 * 60 * 1000

/** Semana del programa (1…totalWeeks). Sin fecha de inicio, semana 1. */
export function currentWeek(program: ProgramTemplate, startDate: string | undefined, today = new Date()): number {
  if (!startDate) return 1
  const start = new Date(startDate + 'T00:00:00')
  const days = Math.floor((today.getTime() - start.getTime()) / DAY_MS)
  const week = Math.floor(Math.max(days, 0) / 7) + 1
  return Math.min(week, program.totalWeeks)
}

export function blockForWeek(program: ProgramTemplate, week: number): Block {
  return program.blocks.find((b) => week >= b.weeks[0] && week <= b.weeks[1]) ?? program.blocks[program.blocks.length - 1]
}

/** Siguiente sesión de la rotación. */
export function nextSession(program: ProgramTemplate, rotationIndex: number): SessionTemplate {
  const id = program.rotation[((rotationIndex % program.rotation.length) + program.rotation.length) % program.rotation.length]
  const session = program.sessions.find((s) => s.id === id)
  if (!session) throw new Error(`Sesión ${id} no encontrada en el programa`)
  return session
}

/** Esquema real de un hueco: los principales toman el del bloque actual. */
export function resolveScheme(slot: SessionSlot, block: Block): SetScheme {
  if (slot.scheme.mode !== 'segun_bloque') return slot.scheme
  return block.mainOverrides?.[slot.exerciseId] ?? block.mainScheme
}

/** Texto corto del esquema, p. ej. "3×8 · Controlado". */
export function describeScheme(scheme: SetScheme, scale: EffortLevel[]): string {
  const lvl = (t: 1 | 2 | 3 | 4 | 5) => effortLevel(scale, t).name
  switch (scheme.mode) {
    case 'segun_bloque':
      return 'Según el bloque'
    case 'fijo':
      return `${scheme.sets}×${scheme.reps} · ${lvl(scheme.target)}`
    case 'top_backoff':
      return `1×${scheme.topReps} (top) + ${scheme.backoffSets}×${scheme.backoffReps} al −${scheme.backoffPct} % · ${lvl(scheme.target)}`
    case 'doble_progresion':
      return `${scheme.sets}×${scheme.repMin}–${scheme.repMax} · ${lvl(scheme.target)}`
    case 'max_reps':
      return scheme.repMin && scheme.repMax ? `${scheme.sets}×máx (${scheme.repMin}–${scheme.repMax})` : `${scheme.sets}×máx`
    case 'tiempo':
      return `${scheme.sets}×${scheme.seconds} s`
    case 'distancia':
      return `${scheme.sets}×${scheme.meters} m`
    case 'intervalos':
      return `${scheme.rounds}×(${scheme.workSec}" fuerte / ${scheme.restSec}" suave)${scheme.extraMin ? ` + ${scheme.extraMin}' suaves` : ''}`
    case 'continuo':
      return `${scheme.minutes}' ${scheme.zone === 'z2' ? 'zona 2' : 'ritmo sostenido'}`
    case 'circuito':
      return `${scheme.format} ${scheme.minutes}'`
    case 'test':
      return scheme.description
  }
}

/** ¿El esquema lleva peso que sugerir? */
export function schemeUsesWeight(scheme: SetScheme): boolean {
  return ['fijo', 'top_backoff', 'doble_progresion', 'test', 'distancia', 'max_reps'].includes(scheme.mode)
}
