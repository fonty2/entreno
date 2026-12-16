// Motor de progresión (paso 3 del planning, sección 4).
// Lógica pura, sin base de datos ni interfaz: decide qué peso (o asistencia, o reps)
// toca la próxima vez a partir de lo que apuntaste hoy. Todo con tests.
//
// Reglas:
// - Principales: reps completas y color igual o mejor que el objetivo → sube
//   (pierna +5 kg, torso +2,5 kg; en reentrada, si sale más fácil de lo previsto, el doble).
//   Un color peor → repite. Fallo, reps cortas o dos colores peor → baja 5 %.
//   Dos sesiones seguidas así → baja 10 %.
// - Accesorios (doble progresión): todas las series al máximo del rango sin pasar
//   de "En su punto" → sube un salto y vuelve al mínimo de reps. Si no, repite e intenta +1 rep.
// - Asistidos: igual, pero progresan QUITANDO asistencia.
// - Peso corporal: progresan por reps.
// - Descarga: el peso de referencia de los principales no cambia.
// - Primera vez (o calibrando) y muy fácil: se ajusta con el 1RM estimado para no ir de salto en salto.

import { MAX_REPS_PLUS_RIR, estimate1RM, weightFor1RM } from './e1rm'
import { effortLevel } from './effort'
import type {
  Block,
  EffortLevel,
  EffortLevelId,
  Exercise,
  ExerciseState,
  MovementPattern,
  PlannedExercise,
  PlannedSet,
  ProgressionAction,
  ProgressionDecision,
  SetLog,
  SetScheme,
  Unit,
} from './types'
import { displayWeight, formatNumber, kgTo, roundToStep, toKg } from './units'

/** Bajada tras un fallo y tras dos fallos seguidos. */
export const FAIL_FACTOR = 0.95
export const DOUBLE_FAIL_FACTOR = 0.9
/** Peso del test de la semana 18: 85 % del 1RM estimado, a tantas reps como puedas. */
export const TEST_PCT = 0.85
/** Peso de la última sesión en el 1RM de entrenamiento (el resto, el valor anterior). */
export const E1RM_WEIGHT_LAST = 0.6
/** En la primera vez, la subida por 1RM estimado no pasa de +25 % sobre lo que usaste. */
const FAST_TRACK_CAP = 1.25
/** Asistidos sin rango (dominadas 2×máx): reps en todas las series para quitar asistencia. */
const ASSISTED_MAX_REPS_GOAL = 8
const ASSISTED_MIN_REPS = 3
/** Color máximo permitido para subir en doble progresión ("sin pasar de En su punto"). */
const DOUBLE_PROGRESSION_MAX_LEVEL = 3

const LOWER_BODY: MovementPattern[] = ['sentadilla', 'bisagra']

const round3 = (x: number) => Math.round(x * 1000) / 1000
const round1 = (x: number) => Math.round(x * 10) / 10

// ── Pesos en la unidad de la máquina ───────────────────────────────────────

export function unitFor(exercise: Exercise, state: ExerciseState | undefined): Unit {
  return state?.displayUnit ?? exercise.defaultUnit
}

/** Sube (o baja, con `steps` negativo) saltos de la máquina, trabajando en la unidad en que la usas. */
export function shiftWeight(kg: number, steps: number, exercise: Exercise, unit: Unit): number {
  const s = exercise.step[unit]
  const v = Math.max(0, roundToStep(kgTo(kg, unit), s) + steps * s)
  return round3(toKg(v, unit))
}

/** Multiplica el peso (p. ej. ×0,95) y redondea al salto. Si el factor baja, baja al menos un salto. */
export function scaleWeight(kg: number, factor: number, exercise: Exercise, unit: Unit): number {
  const s = exercise.step[unit]
  const base = roundToStep(kgTo(kg, unit), s)
  let v = roundToStep(base * factor, s)
  if (factor < 1 && v >= base && base > 0) v = base - s
  return round3(toKg(Math.max(0, v), unit))
}

/** Redondea hacia abajo al salto de la máquina. */
export function floorWeight(kg: number, exercise: Exercise, unit: Unit): number {
  const s = exercise.step[unit]
  const v = Math.floor(kgTo(kg, unit) / s + 1e-6) * s
  return round3(toKg(Math.max(0, v), unit))
}

export function formatWeight(kg: number, exercise: Exercise, unit: Unit): string {
  return `${formatNumber(displayWeight(kg, unit, exercise.step))} ${unit}`
}

// ── Fechas ─────────────────────────────────────────────────────────────────

/** Día local AAAA-MM-DD. */
export function localDay(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function daysBetween(from: string, to: string): number {
  const a = new Date(from + 'T12:00:00').getTime()
  const b = new Date(to + 'T12:00:00').getTime()
  return Math.round((b - a) / (24 * 60 * 60 * 1000))
}

/** Más de 10 días sin hacer un ejercicio → −5 %; más de 3 semanas → −10 %. */
export function layoffAdjustment(lastDate: string | undefined, today: string): { factor: number; days: number } | undefined {
  if (!lastDate) return undefined
  const days = daysBetween(lastDate, today)
  if (days > 21) return { factor: 0.9, days }
  if (days > 10) return { factor: 0.95, days }
  return undefined
}

// ── Lectura del plan y de las series ───────────────────────────────────────

/** Modo del esquema (las sesiones guardadas antes del paso 3 no lo llevan: se deduce). */
export function planMode(planned: PlannedExercise): SetScheme['mode'] {
  if (planned.mode) return planned.mode
  const first: PlannedSet | undefined = planned.sets[0]
  if (!first) return 'fijo'
  if (planned.sets.some((s) => s.tag === 'top')) return 'top_backoff'
  if (first.maxReps && first.reps === 1 && !first.repRange && planned.sets.length === 1) return 'test'
  if (first.maxReps) return 'max_reps'
  if (first.repRange) return 'doble_progresion'
  if (first.meters != null) return 'distancia'
  if (first.seconds != null) return 'tiempo'
  if (first.minutes != null) return planned.input === 'rondas' ? 'circuito' : 'continuo'
  if (first.rounds != null) return 'intervalos'
  return 'fijo'
}

function plannedFor(planned: PlannedExercise, s: SetLog): PlannedSet {
  return planned.sets[s.setIndex] ?? planned.sets[planned.sets.length - 1] ?? {}
}

/** Peso de referencia: el que más se repite (empate → el más exigente). */
function referenceLoad(values: number[], harderIsLower: boolean): number | undefined {
  if (values.length === 0) return undefined
  const counts = new Map<number, number>()
  for (const v of values) counts.set(round3(v), (counts.get(round3(v)) ?? 0) + 1)
  let best: number | undefined
  let bestCount = 0
  for (const [v, c] of counts) {
    const harder = best === undefined || (harderIsLower ? v < best : v > best)
    if (c > bestCount || (c === bestCount && harder)) {
      best = v
      bestCount = c
    }
  }
  return best
}

const levelOf = (s: SetLog, fallback: number) => s.level ?? fallback
const worstLevel = (sets: SetLog[], fallback: number) => Math.max(...sets.map((s) => levelOf(s, fallback)))

function bestE1RM(sets: SetLog[], scale: EffortLevel[]): number {
  let best = 0
  for (const s of sets) {
    if (s.weightKg == null || s.reps == null || s.weightKg <= 0) continue
    const rir = s.level ? effortLevel(scale, s.level).rir : 0
    best = Math.max(best, estimate1RM(s.weightKg, s.reps, rir))
  }
  return best
}

// ── Motor ──────────────────────────────────────────────────────────────────

export interface ProgressionInput {
  exercise: Exercise
  planned: PlannedExercise
  /** Series efectivas apuntadas en ese hueco. */
  sets: SetLog[]
  state: ExerciseState
  /** Bloque de la sesión (descarga, reentrada, test…). */
  block?: Block
  scale: EffortLevel[]
  /** Día de la sesión (AAAA-MM-DD). */
  date: string
}

export interface ProgressionResult {
  /** undefined si no hay nada que decidir (cardio, tiempo, circuitos…). */
  decision?: ProgressionDecision
  /** Cambios a guardar en el estado del ejercicio. */
  patch: Partial<ExerciseState>
}

interface Outcome {
  action: ProgressionAction
  /** Peso/asistencia de referencia de hoy y el propuesto (kg). */
  fromKg?: number
  toKg?: number
  nextReps?: number
  failStreak?: number
  reason: string
}

interface Ctx extends ProgressionInput {
  sets: SetLog[]
  unit: Unit
  main: boolean
  levelName: (l: number) => string
  fmt: (kg: number) => string
}

export function progress(input: ProgressionInput): ProgressionResult {
  const { exercise, planned, state, block, scale, date } = input
  const sets = input.sets.filter((s) => s.kind === 'efectiva').sort((a, b) => a.setIndex - b.setIndex)
  const patch: Partial<ExerciseState> = { lastDate: date }
  if (sets.length === 0) return { patch }

  const mode = planMode(planned)
  const main = planned.main ?? exercise.role === 'principal'
  const unit = unitFor(exercise, state)
  const ctx: Ctx = {
    ...input,
    sets,
    unit,
    main,
    levelName: (l) => effortLevel(scale, Math.min(5, Math.max(1, Math.round(l))) as EffortLevelId).name,
    fmt: (kg) => formatWeight(kg, exercise, unit),
  }
  const deloadMain = main && !!block?.deload

  // 1RM de entrenamiento: media ponderada (más peso a la última sesión).
  if (exercise.loadType === 'externo' && !deloadMain) {
    const best = bestE1RM(sets, scale)
    if (best > 0) patch.e1rmKg = mode === 'test' || !state.e1rmKg ? round1(best) : round1(E1RM_WEIGHT_LAST * best + (1 - E1RM_WEIGHT_LAST) * state.e1rmKg)
  }

  let out: Outcome | undefined
  if (exercise.loadType === 'asistido') out = assisted(ctx, mode)
  else if (exercise.loadType === 'corporal') out = mode === 'max_reps' || mode === 'doble_progresion' ? repsOnly(ctx) : undefined
  else if (exercise.loadType === 'externo') {
    if (deloadMain) out = { action: 'mantiene', reason: 'Semana de descarga: el peso de referencia no cambia.' }
    else if (main && mode === 'test') {
      out = { action: 'mantiene', reason: patch.e1rmKg ? `Semana de test: tu 1RM estimado queda en ${ctx.fmt(patch.e1rmKg)}.` : 'Semana de test.' }
    } else if (exercise.role === 'prehab') out = prehab(ctx)
    else if (mode === 'doble_progresion') out = doubleProgression(ctx)
    else if (mode === 'fijo' || mode === 'top_backoff' || mode === 'distancia') out = targetRule(ctx, mode)
    else if (mode === 'max_reps') out = repsOnly(ctx)
  }
  if (!out) return { patch }
  out = capToMachine(ctx, out, mode)

  // Estado del ejercicio.
  if (out.toKg !== undefined) {
    if (exercise.loadType === 'asistido') patch.nextAssistanceKg = out.toKg
    else patch.nextWeightKg = out.toKg
  }
  if (out.failStreak !== undefined) patch.failStreak = out.failStreak
  if (out.nextReps !== undefined || mode === 'doble_progresion' || mode === 'max_reps') patch.nextReps = out.nextReps
  if (main && block && !block.deload && mode !== 'test') patch.weightBlockId = block.id
  patch.lastDecision = { action: out.action, date, reason: out.reason }

  return {
    patch,
    decision: {
      slotIndex: planned.slotIndex,
      exerciseId: exercise.id,
      action: out.action,
      assisted: exercise.loadType === 'asistido' || undefined,
      fromKg: out.fromKg,
      toKg: out.toKg,
      nextReps: out.nextReps,
      reason: out.reason,
    },
  }
}

/**
 * Tope de la máquina (p. ej. curl femoral sentado, 40 kg): nunca propone más.
 * Si ya estás en el tope y tocaba subir, se queda ahí y progresas con tempo o a una pierna.
 */
function capToMachine(ctx: Ctx, out: Outcome, mode: SetScheme['mode']): Outcome {
  const max = ctx.exercise.maxKg
  if (max == null || ctx.exercise.loadType !== 'externo' || out.toKg == null || out.toKg <= max + 0.01) return out
  const atMax = out.fromKg != null && out.fromKg >= max - 0.01
  if (!atMax) return { ...out, toKg: max, reason: `${out.reason} (Tope de la máquina: ${ctx.fmt(max)}.)` }
  const p0 = ctx.planned.sets[0]
  const topReps = mode === 'doble_progresion' ? (p0?.repRange?.[1] ?? p0?.reps) : undefined
  return {
    action: 'mantiene',
    fromKg: out.fromKg,
    toKg: max,
    nextReps: topReps,
    failStreak: 0,
    reason: `Estás en el tope de la máquina (${ctx.fmt(max)}): para seguir progresando, baja en 3 segundos o hazlo a una pierna.`,
  }
}

/** Principales y accesorios de esquema fijo: comparar el color con el objetivo. */
function targetRule(ctx: Ctx, mode: SetScheme['mode']): Outcome | undefined {
  const { exercise, planned, state, block, sets, unit, main } = ctx
  const target = planned.sets[0]?.target ?? 2

  const weighted = sets.filter((s) => s.weightKg != null)
  if (weighted.length === 0) return undefined

  // Series que cuentan para decidir.
  let evalSets: SetLog[]
  let plannedCount: number
  let backoffs: SetLog[] = []
  let ref: number
  const top = mode === 'top_backoff' ? weighted.find((s) => plannedFor(planned, s).tag === 'top') : undefined
  if (top) {
    ref = top.weightKg!
    evalSets = [top]
    plannedCount = 1
    backoffs = weighted.filter((s) => s !== top)
  } else {
    ref = referenceLoad(weighted.map((s) => s.weightKg!), false)!
    evalSets = weighted.filter((s) => s.weightKg! >= ref - 0.01)
    plannedCount = mode === 'top_backoff' ? 1 : planned.sets.length
  }

  const short = (s: SetLog) => {
    const p = plannedFor(planned, s)
    if (mode === 'distancia') return p.meters != null && s.meters != null && s.meters < p.meters
    return p.reps != null && (s.reps ?? 0) < p.reps
  }
  const worst = worstLevel(evalSets, target)
  const plannedBackoffs = planned.sets.filter((p) => p.tag === 'backoff').length
  const backoffFailed = backoffs.some((s) => short(s) || s.level === 5)
  const anyShort = evalSets.some(short)
  const failed = anyShort || worst >= 5 || worst - target >= 2 || backoffFailed
  const missingSets = evalSets.length < plannedCount || (top !== undefined && backoffs.length < plannedBackoffs)

  if (failed) {
    const streak = (state.failStreak ?? 0) + 1
    const why = anyShort || backoffFailed
      ? 'Alguna serie se quedó corta'
      : worst >= 5
        ? 'Llegaste al fallo'
        : `Más duro de lo previsto (${ctx.levelName(worst)} con objetivo ${ctx.levelName(target)})`
    if (streak >= 2) {
      return {
        action: 'baja',
        fromKg: ref,
        toKg: scaleWeight(ref, DOUBLE_FAIL_FACTOR, exercise, unit),
        failStreak: 0,
        reason: `${why}, por segunda vez seguida: baja un 10 %.${main ? ' Si vuelve a pasar, toca cambiar de esquema o probar una variante.' : ''}`,
      }
    }
    return { action: 'baja', fromKg: ref, toKg: scaleWeight(ref, FAIL_FACTOR, exercise, unit), failStreak: streak, reason: `${why}: baja un 5 %.` }
  }

  if (missingSets) return { action: 'repite', fromKg: ref, toKg: ref, reason: 'Te faltaron series: repite el peso.' }

  if (worst <= target) {
    const easier = worst < target
    let steps = main ? (LOWER_BODY.includes(exercise.pattern) ? 2 : 1) : 1
    const doubled = main && block?.id === 'reentrada' && easier
    if (doubled) steps *= 2
    let toKg = shiftWeight(ref, steps, exercise, unit)
    let reason = `Todas las series completas y en ${ctx.levelName(target)} o mejor: sube.${doubled ? ' Salió más fácil de lo previsto: subida doble.' : ''}`
    const fast = fastTrack(ctx, worst, target, evalSets[0], ref)
    if (fast !== undefined && fast > toKg) {
      toKg = fast
      reason = 'Primera vez y salió fácil: el peso se ajusta con tu 1RM estimado.'
    }
    return { action: 'sube', fromKg: ref, toKg, failStreak: 0, reason }
  }

  return {
    action: 'repite',
    fromKg: ref,
    toKg: ref,
    failStreak: 0,
    reason: `Completo, pero un color por encima del objetivo (${ctx.levelName(worst)} en vez de ${ctx.levelName(target)}): repite el peso.`,
  }
}

/**
 * La primera vez que haces un ejercicio en la app (o calibrando), si sale muy fácil
 * (dos colores mejor que el objetivo), calcula el peso con el 1RM estimado.
 */
function fastTrack(ctx: Ctx, worst: number, target: number, sample: SetLog | undefined, ref: number): number | undefined {
  const { planned, state, scale, exercise, unit, sets } = ctx
  const firstTime = planned.sets[0]?.weightKg == null || !state.lastDate
  if (!firstTime || worst > target - 2 || !sample) return undefined
  const reps = plannedFor(planned, sample).reps
  if (!reps || ref <= 0) return undefined
  const e1rm = bestE1RM(sets, scale)
  if (e1rm <= 0) return undefined
  const rir = effortLevel(scale, target as EffortLevelId).rir
  const w = weightFor1RM(e1rm, Math.min(reps, MAX_REPS_PLUS_RIR), rir)
  return floorWeight(Math.min(w, ref * FAST_TRACK_CAP), exercise, unit)
}

/** Doble progresión con peso externo. */
function doubleProgression(ctx: Ctx): Outcome | undefined {
  const { exercise, planned, state, sets, unit } = ctx
  const p0 = planned.sets[0]
  const [min, max] = p0?.repRange ?? [p0?.reps ?? 8, p0?.reps ?? 8]
  const target = p0?.target ?? 3

  const weighted = sets.filter((s) => s.weightKg != null)
  if (weighted.length === 0) return undefined
  const ref = referenceLoad(weighted.map((s) => s.weightKg!), false)!
  const evalSets = weighted.filter((s) => s.weightKg! >= ref - 0.01)
  const reps = evalSets.map((s) => s.reps ?? 0)
  const minReps = Math.min(...reps)
  const worst = worstLevel(evalSets, target)

  if (minReps < min || worst >= 5) {
    const streak = (state.failStreak ?? 0) + 1
    if (streak >= 2) {
      return { action: 'baja', fromKg: ref, toKg: scaleWeight(ref, DOUBLE_FAIL_FACTOR, exercise, unit), nextReps: min, failStreak: 0, reason: `Segunda vez seguida sin llegar a ${min} reps: baja un 10 %.` }
    }
    return { action: 'repite', fromKg: ref, toKg: ref, nextReps: min, failStreak: streak, reason: `No llegaste a ${min} reps en todas: repite el peso.` }
  }

  const complete = evalSets.length >= planned.sets.length
  if (complete && minReps >= max && worst <= DOUBLE_PROGRESSION_MAX_LEVEL) {
    const veryEasy = worst <= target - 2
    let toKg = shiftWeight(ref, veryEasy ? 2 : 1, exercise, unit)
    let reason = `Todas las series a ${max} reps sin pasar de ${ctx.levelName(DOUBLE_PROGRESSION_MAX_LEVEL)}: sube y vuelve a ${min} reps.`
    const firstTime = p0?.weightKg == null || !state.lastDate
    if (firstTime && veryEasy) {
      const e1rm = bestE1RM(evalSets, ctx.scale)
      const w = floorWeight(Math.min(weightFor1RM(e1rm, min, effortLevel(ctx.scale, target as EffortLevelId).rir), ref * FAST_TRACK_CAP), exercise, unit)
      if (w > toKg) {
        toKg = w
        reason = `Primera vez y salió fácil: el peso se ajusta con tu 1RM estimado. Vuelve a ${min} reps.`
      }
    }
    return { action: 'sube', fromKg: ref, toKg, nextReps: min, failStreak: 0, reason }
  }

  const nextReps = Math.min(max, Math.max(min, minReps + 1))
  return {
    action: 'repite',
    fromKg: ref,
    toKg: ref,
    nextReps,
    failStreak: 0,
    reason: complete ? `Repite el peso e intenta ${nextReps} reps por serie (hasta llegar a ${max}).` : 'Te faltaron series: repite el peso.',
  }
}

/** Asistidos: progresan quitando asistencia. */
function assisted(ctx: Ctx, mode: SetScheme['mode']): Outcome | undefined {
  const { exercise, planned, sets, unit } = ctx
  const p0 = planned.sets[0]
  const range = p0?.repRange
  const goal = range?.[1] ?? (mode === 'max_reps' ? ASSISTED_MAX_REPS_GOAL : (p0?.reps ?? ASSISTED_MAX_REPS_GOAL))
  const floor = range?.[0] ?? (mode === 'max_reps' ? ASSISTED_MIN_REPS : (p0?.reps ?? ASSISTED_MIN_REPS))
  const target = p0?.target ?? 3

  const loaded = sets.filter((s) => s.assistanceKg != null)
  if (loaded.length === 0) return undefined
  const ref = referenceLoad(loaded.map((s) => s.assistanceKg!), true)!
  const evalSets = loaded.filter((s) => s.assistanceKg! <= ref + 0.01)
  const minReps = Math.min(...evalSets.map((s) => s.reps ?? 0))
  const worst = worstLevel(evalSets, target)
  const complete = evalSets.length >= planned.sets.length

  if (minReps < floor || worst >= 5) {
    const more = shiftWeight(ref, 1, exercise, unit)
    return { action: 'baja', fromKg: ref, toKg: more, nextReps: range ? floor : undefined, failStreak: 0, reason: `Menos de ${floor} reps o al fallo: un poco más de asistencia.` }
  }

  if (complete && minReps >= goal && worst <= DOUBLE_PROGRESSION_MAX_LEVEL) {
    const toKg = shiftWeight(ref, -1, exercise, unit)
    const reason = toKg <= 0 ? `¡${goal} reps en todas! La próxima vez, sin asistencia.` : `${goal} reps en todas: quita asistencia${range ? ` y vuelve a ${floor} reps` : ''}.`
    return { action: 'sube', fromKg: ref, toKg, nextReps: range ? floor : undefined, failStreak: 0, reason }
  }

  const nextReps = Math.min(goal, minReps + 1)
  return {
    action: 'repite',
    fromKg: ref,
    toKg: ref,
    nextReps: range ? Math.max(floor, nextReps) : undefined,
    failStreak: 0,
    reason: complete ? `Misma asistencia; intenta ${nextReps} reps por serie (con ${goal} en todas se quita asistencia).` : 'Te faltaron series: repite la asistencia.',
  }
}

/** Peso corporal: progresa por reps. */
function repsOnly(ctx: Ctx): Outcome | undefined {
  const { planned, sets } = ctx
  const reps = sets.map((s) => s.reps ?? 0)
  if (reps.length === 0 || reps.every((r) => r === 0)) return undefined
  const range = planned.sets[0]?.repRange
  const minReps = Math.min(...reps)
  const complete = sets.length >= planned.sets.length
  if (range && complete && minReps >= range[1]) {
    return { action: 'sube', nextReps: range[1], reason: `${range[1]} reps en todas: prueba una variante más difícil o añade algo de peso.` }
  }
  const nextReps = range ? Math.min(range[1], Math.max(range[0], minReps + 1)) : minReps + 1
  return { action: 'repite', nextReps, reason: `Objetivo la próxima vez: ${nextReps} reps por serie.` }
}

/** Prehabilitación del codo: no se sube sola; solo baja si duele o cuesta demasiado. */
function prehab(ctx: Ctx): Outcome | undefined {
  const { sets, planned, exercise, unit } = ctx
  const weighted = sets.filter((s) => s.weightKg != null)
  if (weighted.length === 0) return undefined
  const ref = referenceLoad(weighted.map((s) => s.weightKg!), false)!
  const target = planned.sets[0]?.target ?? 1
  const worst = worstLevel(weighted, target)
  if (worst - target >= 2) {
    return { action: 'baja', fromKg: ref, toKg: shiftWeight(ref, -1, exercise, unit), reason: 'Prehabilitación: debe ser suave. Baja un poco.' }
  }
  return { action: 'mantiene', fromKg: ref, toKg: ref, reason: 'Prehabilitación: mantén el peso mientras no haya dolor.' }
}
