import { db } from '../db/db'
import type { Exercise, ExerciseState, Unit } from '../domain/types'
import { displayWeight, formatNumber } from '../domain/units'

interface Props {
  exercise: Exercise
  state: ExerciseState | undefined
}

/** Peso sugerido + botón kg | lb (la elección se recuerda por ejercicio). */
export function WeightBadge({ exercise, state }: Props) {
  if (exercise.loadType === 'cardio') return null
  if (exercise.loadType === 'corporal') return <span className="weight muted">Peso corporal</span>

  const unit: Unit = state?.displayUnit ?? exercise.defaultUnit
  const assisted = exercise.loadType === 'asistido'
  const kg = assisted ? state?.nextAssistanceKg : state?.nextWeightKg

  const setUnit = (u: Unit) => {
    if (u !== unit) void db.exerciseStates.update(exercise.id, { displayUnit: u })
  }

  return (
    <div className="weight-row">
      <span className="weight">
        {assisted && <small>Asistencia </small>}
        {kg == null ? (
          <span className="calibrar">Calibrar</span>
        ) : (
          <>
            <strong>{formatNumber(displayWeight(kg, unit, exercise.step))}</strong> {unit}
            {exercise.perHand && <small> por mano</small>}
          </>
        )}
      </span>
      <div className="unit-toggle" role="group" aria-label="Unidad de peso">
        {(['kg', 'lb'] as const).map((u) => (
          <button key={u} type="button" className={u === unit ? 'active' : ''} aria-pressed={u === unit} onClick={() => setUnit(u)}>
            {u}
          </button>
        ))}
      </div>
    </div>
  )
}
