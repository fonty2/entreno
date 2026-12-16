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

/** Una línea por ejercicio: nombre y esquema a la izquierda, peso de hoy a la derecha. */
export function SlotRow({ slot, block, data, showWeight = true, planned }: Props) {
  const exercise = data.exercises.get(slot.exerciseId)
  if (!exercise) return null
  const scheme = resolveScheme(slot, block)
  const state = data.states.get(exercise.id)
  const isCircuit = scheme.mode === 'circuito'
  const usesWeight = showWeight && !isCircuit
  const plannedKg = planned ? (planned.sets[0]?.weightKg ?? null) : undefined

  return (
    <li className={`slot role-${exercise.role}`}>
      <div className="slot-main">
        <div className="slot-text">
          <span className="slot-name">{isCircuit ? 'Circuito funcional' : exercise.name}</span>
          <span className="slot-scheme">{describeScheme(scheme, data.settings.effortScale)}</span>
        </div>
        {usesWeight && <WeightBadge exercise={exercise} state={state} kg={plannedKg} />}
      </div>

      {isCircuit && <p className="slot-detail">{scheme.exerciseIds.map((id) => data.exercises.get(id)?.name ?? id).join(' · ')}</p>}
      {usesWeight && planned?.adjustNote && <p className="adjust-note">{planned.adjustNote}</p>}
    </li>
  )
}
