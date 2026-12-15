// Convierte una plantilla de sesión + bloque + estado de los ejercicios en la lista
// concreta de series que se precargan en la pantalla de "Sesión en curso".
// Es lógica pura (sin base de datos) para poder probarla.

import { estimate1RM, weightFor1RM } from './e1rm'
import { effortLevel } from './effort'
import { describeScheme, resolveScheme } from './program'
import { floorWeight, formatWeight, layoffAdjustment, localDay, scaleWeight, TEST_PCT, unitFor } from './progression'
import type {
  Block,
  EffortLevel,
  EffortLevelId,
  Exercise,
  ExerciseState,
  PlannedExercise,
  PlannedSet,
  SessionSlot,
  SessionTemplate,
  SetInput,
  SetLog,
  SetScheme,
  Unit,
} from './types'

/** En las semanas de descarga los principales bajan un 10 % de peso. */
export const DELOAD_FACTOR = 0.9

export function inputFor(exercise: Exercise, scheme: SetScheme): SetInput {
  switch (scheme.mode) {
    case 'continuo':
      return 'cardio'
    case 'intervalos':
    case 'circuito':
      return 'rondas'
    case 'tiempo':
      return 'tiempo'
    case 'distancia':
      return 'distancia'
  }
  if (exercise.loadType === 'cardio') return 'cardio'
  if (exercise.loadType === 'corporal') return 'reps'
  return 'peso_reps'
}

/** Peso de partida del ejercicio (o asistencia, si es asistido). null = calibrar. */
function baseWeight(exercise: Exercise, state: ExerciseState | undefined): number | null | undefined {
  if (exercise.loadType === 'corporal' || exercise.loadType === 'cardio') return undefined
  if (exercise.loadType === 'asistido') return state?.nextAssistanceKg ?? null
  return state?.nextWeightKg ?? null
}

function clampReps(reps: number | undefined, min: number, max: number): number {
  if (reps == null) return min
  return Math.min(max, Math.max(min, reps))
}

function plannedSets(scheme: SetScheme, weight: number | null | undefined, exercise: Exercise, unit: Unit, nextReps: number | undefined): PlannedSet[] {
  const repeat = (n: number, set: PlannedSet) => Array.from({ length: n }, () => ({ ...set }))
  switch (scheme.mode) {
    case 'fijo':
      return repeat(scheme.sets, { reps: scheme.reps, target: scheme.target, weightKg: weight })
    case 'top_backoff': {
      const backoff = weight == null ? null : scaleWeight(weight, 1 - scheme.backoffPct / 100, exercise, unit)
      return [
        { tag: 'top', reps: scheme.topReps, target: scheme.target, weightKg: weight },
        ...repeat(scheme.backoffSets, { tag: 'backoff', reps: scheme.backoffReps, target: scheme.target, weightKg: backoff }),
      ]
    }
    case 'doble_progresion':
      return repeat(scheme.sets, {
        reps: clampReps(nextReps, scheme.repMin, scheme.repMax),
        repRange: [scheme.repMin, scheme.repMax],
        target: scheme.target,
        weightKg: weight,
      })
    case 'max_reps':
      return repeat(scheme.sets, {
        maxReps: true,
        reps: nextReps ?? scheme.repMin,
        repRange: scheme.repMin && scheme.repMax ? [scheme.repMin, scheme.repMax] : undefined,
        weightKg: weight,
      })
    case 'tiempo':
      return repeat(scheme.sets, { seconds: scheme.seconds })
    case 'distancia':
      return repeat(scheme.sets, { meters: scheme.meters, weightKg: weight })
    case 'continuo':
      return [{ minutes: scheme.minutes }]
    case 'intervalos':
      return [{ rounds: scheme.rounds }]
    case 'circuito':
      return [{ minutes: scheme.minutes }]
    case 'test':
      return [{ maxReps: true, reps: 1, weightKg: weight }]
    case 'segun_bloque':
      return []
  }
}

/** Reps y color objetivo de la serie que manda en un esquema de principal. */
function mainTarget(scheme: SetScheme): { reps: number; target: EffortLevelId } | undefined {
  if (scheme.mode === 'fijo') return { reps: scheme.reps, target: scheme.target }
  if (scheme.mode === 'top_backoff') return { reps: scheme.topReps, target: scheme.target }
  return undefined
}

function defaultRest(input: SetInput): number {
  return input === 'cardio' || input === 'rondas' ? 0 : 90
}

export function planSlot(
  slot: SessionSlot,
  slotIndex: number,
  block: Block,
  exercise: Exercise,
  state: ExerciseState | undefined,
  scale: EffortLevel[],
  today: string = localDay(),
): PlannedExercise {
  const scheme = resolveScheme(slot, block)
  const input = inputFor(exercise, scheme)
  const unit = unitFor(exercise, state)
  const isMain = slot.scheme.mode === 'segun_bloque'
  const external = exercise.loadType === 'externo'
  const notes: string[] = []
  let weight = baseWeight(exercise, state)

  // Principales: al cambiar de bloque (o en el test) el peso sale del 1RM estimado.
  if (isMain && external && state?.e1rmKg) {
    const t = mainTarget(scheme)
    if (scheme.mode === 'test') {
      weight = floorWeight(state.e1rmKg * TEST_PCT, exercise, unit)
      notes.push(`85 % de tu 1RM estimado (${formatWeight(state.e1rmKg, exercise, unit)}): todas las reps que puedas con buena técnica.`)
    } else if (!block.deload && t && state.weightBlockId && state.weightBlockId !== block.id) {
      weight = floorWeight(weightFor1RM(state.e1rmKg, t.reps, effortLevel(scale, t.target).rir), exercise, unit)
      notes.push(`Bloque nuevo: peso calculado con tu 1RM estimado (${formatWeight(state.e1rmKg, exercise, unit)}).`)
    }
  }
  if (isMain && block.deload && weight != null && external) {
    weight = scaleWeight(weight, DELOAD_FACTOR, exercise, unit)
  }

  // Días sin hacer el ejercicio.
  const layoff = external && weight != null ? layoffAdjustment(state?.lastDate, today) : undefined
  if (layoff && weight != null) {
    weight = scaleWeight(weight, layoff.factor, exercise, unit)
    notes.push(`Llevas ${layoff.days} días sin hacerlo: −${Math.round((1 - layoff.factor) * 100)} %.`)
  }

  // Objetivo de reps (doble progresión y máximo de reps).
  let repTarget: number | undefined
  if ((scheme.mode === 'doble_progresion' || scheme.mode === 'max_reps') && state?.nextReps != null) {
    repTarget = scheme.mode === 'doble_progresion' ? clampReps(state.nextReps, scheme.repMin, scheme.repMax) : state.nextReps
    if (scheme.mode === 'max_reps' || repTarget > scheme.repMin) notes.push(`Objetivo: ${repTarget} reps por serie.`)
  }

  return {
    slotIndex,
    exerciseId: exercise.id,
    input,
    mode: scheme.mode,
    main: isMain || undefined,
    schemeText: describeScheme(scheme, scale),
    adjustNote: notes.length > 0 ? notes.join(' ') : undefined,
    restSec: slot.restSec ?? defaultRest(input),
    note: slot.note,
    circuit: scheme.mode === 'circuito' ? scheme.exerciseIds : undefined,
    sets: plannedSets(scheme, weight, exercise, unit, repTarget),
  }
}

/** Plan completo de una sesión. Ignora huecos cuyo ejercicio no exista en el catálogo. */
export function buildSessionPlan(
  template: SessionTemplate,
  block: Block,
  exercises: Map<string, Exercise>,
  states: Map<string, ExerciseState>,
  scale: EffortLevel[],
  today: string = localDay(),
): PlannedExercise[] {
  const plan: PlannedExercise[] = []
  template.slots.forEach((slot, i) => {
    const exercise = exercises.get(slot.exerciseId)
    if (exercise) plan.push(planSlot(slot, i, block, exercise, states.get(exercise.id), scale, today))
  })
  return plan
}

/** 1RM estimado de una serie registrada (0 si no aplica). */
export function setE1RM(set: SetLog, scale: EffortLevel[]): number {
  if (set.weightKg == null || set.reps == null || set.level == null) return 0
  return estimate1RM(set.weightKg, set.reps, effortLevel(scale, set.level).rir)
}

/** Volumen de una serie en kg (peso × reps; 0 si no hay peso). */
export function setVolumeKg(set: SetLog): number {
  return set.weightKg != null && set.reps != null ? set.weightKg * set.reps : 0
}
