import { describeScheme, resolveScheme } from '../domain/program'
import type { Block, PlannedExercise, SessionSlot } from '../domain/types'
import type { AppData } from '../hooks/useAppData'
import { WeightBadge } from './WeightBadge'

interface Props {
  slot: SessionSlot
  block: Block
  data: AppData
  showWeight?: boolean
  /** Plan de hoy para este hueco (peso ya ajustado por bloque, descarga o días sin hacerlo). */
  planned?: PlannedExercise
}

export function SlotRow({ slot, block, data, showWeight = true, planned }: Props) {
  const exercise = data.exercises.get(slot.exerciseId)
  if (!exercise) return null
  const scheme = resolveScheme(slot, block)
  const state = data.states.get(exercise.id)
  const isCircuit = scheme.mode === 'circuito'
  const usesWeight = showWeight && !isCircuit && exercise.loadType !== 'cardio'
  const plannedKg = planned ? (planned.sets[0]?.weightKg ?? null) : undefined

  return (
    <li className={`slot role-${exercise.role}`}>
      <div className="slot-head">
        <span className="slot-name">{isCircuit ? 'Circuito funcional' : exercise.name}</span>
        <span className="slot-scheme">{describeScheme(scheme, data.settings.effortScale)}</span>
      </div>

      {isCircuit && (
        <ul className="circuit">
          {scheme.exerciseIds.map((id) => (
            <li key={id}>{data.exercises.get(id)?.name ?? id}</li>
          ))}
        </ul>
      )}

      {(slot.note || exercise.needsSafety || exercise.useStraps || exercise.elbowSensitive) && (
        <div className="tags">
          {exercise.role === 'principal' && <span className="tag main">Principal</span>}
          {exercise.needsSafety && <span className="tag">Con seguridad</span>}
          {exercise.useStraps && <span className="tag">Correas</span>}
          {exercise.elbowSensitive && <span className="tag elbow">Ojo codo</span>}
          {slot.note && <span className="note">{slot.note}</span>}
        </div>
      )}

      {usesWeight && <WeightBadge exercise={exercise} state={state} kg={plannedKg} />}
      {usesWeight && planned?.adjustNote && <p className="adjust-note">{planned.adjustNote}</p>}
      {usesWeight && state?.loadNote && <p className="load-note">{state.loadNote}</p>}
    </li>
  )
}
