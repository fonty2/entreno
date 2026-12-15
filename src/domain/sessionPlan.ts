// Convierte una plantilla de sesión + bloque + estado de los ejercicios en la lista
// concreta de series que se precargan en la pantalla de "Sesión en curso".
// Es lógica pura (sin base de datos) para poder probarla.

import { estimate1RM } from './e1rm'
import { effortLevel } from './effort'
import { describeScheme, resolveScheme } from './program'
import type {
  Block,
  EffortLevel,
  Exercise,
  ExerciseState,
  PlannedExercise,
  PlannedSet,
  SessionSlot,
  SessionTemplate,
  SetInput,
  SetLog,
  SetScheme,
} from './types'
import { roundToStep } from './units'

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

function plannedSets(scheme: SetScheme, weight: number | null | undefined, step: number): PlannedSet[] {
  const repeat = (n: number, set: PlannedSet) => Array.from({ length: n }, () => ({ ...set }))
  switch (scheme.mode) {
    case 'fijo':
      return repeat(scheme.sets, { reps: scheme.reps, target: scheme.target, weightKg: weight })
    case 'top_backoff': {
      const backoff = weight == null ? null : roundToStep(weight * (1 - scheme.backoffPct / 100), step)
      return [
        { tag: 'top', reps: scheme.topReps, target: scheme.target, weightKg: weight },
        ...repeat(scheme.backoffSets, { tag: 'backoff', reps: scheme.backoffReps, target: scheme.target, weightKg: backoff }),
      ]
    }
    case 'doble_progresion':
      return repeat(scheme.sets, { reps: scheme.repMin, repRange: [scheme.repMin, scheme.repMax], target: scheme.target, weightKg: weight })
    case 'max_reps':
      return repeat(scheme.sets, {
        maxReps: true,
        reps: scheme.repMin,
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
): PlannedExercise {
  const scheme = resolveScheme(slot, block)
  const input = inputFor(exercise, scheme)
  let weight = baseWeight(exercise, state)
  const isMain = slot.scheme.mode === 'segun_bloque'
  if (isMain && block.deload && weight != null && exercise.loadType === 'externo') {
    weight = roundToStep(weight * DELOAD_FACTOR, exercise.step.kg)
  }
  return {
    slotIndex,
    exerciseId: exercise.id,
    input,
    schemeText: describeScheme(scheme, scale),
    restSec: slot.restSec ?? defaultRest(input),
    note: slot.note,
    circuit: scheme.mode === 'circuito' ? scheme.exerciseIds : undefined,
    sets: plannedSets(scheme, weight, exercise.step.kg),
  }
}

/** Plan completo de una sesión. Ignora huecos cuyo ejercicio no exista en el catálogo. */
export function buildSessionPlan(
  template: SessionTemplate,
  block: Block,
  exercises: Map<string, Exercise>,
  states: Map<string, ExerciseState>,
  scale: EffortLevel[],
): PlannedExercise[] {
  const plan: PlannedExercise[] = []
  template.slots.forEach((slot, i) => {
    const exercise = exercises.get(slot.exerciseId)
    if (exercise) plan.push(planSlot(slot, i, block, exercise, states.get(exercise.id), scale))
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
