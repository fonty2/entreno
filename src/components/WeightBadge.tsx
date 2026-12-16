import { db } from '../db/db'
import type { Exercise, ExerciseState, ProgressionAction, Unit } from '../domain/types'
import { displayWeight, formatNumber } from '../domain/units'

interface Props {
  exercise: Exercise
  state: ExerciseState | undefined
  /** Peso (o asistencia) planificado para hoy, en kg. Si no se pasa, el guardado en el estado. */
  kg?: number | null
}

const TREND: Record<ProgressionAction, { symbol: string; label: string }> = {
  sube: { symbol: '↑', label: 'Sube' },
  repite: { symbol: '=', label: 'Repite' },
  baja: { symbol: '↓', label: 'Baja' },
  mantiene: { symbol: '=', label: 'Se mantiene' },
}

/** Flecha con la última decisión del motor de progresión. */
export function TrendBadge({ action, assisted, title }: { action: ProgressionAction; assisted?: boolean; title?: string }) {
  const t = TREND[action]
  // En asistidos "sube" significa progresar (menos asistencia): se muestra la flecha del peso que mueves tú.
  const label = assisted && action === 'sube' ? 'Menos asistencia' : assisted && action === 'baja' ? 'Más asistencia' : t.label
  return (
    <span className={`trend trend-${action}`} title={title ?? label} aria-label={label}>
      {t.symbol}
    </span>
  )
}

/** Botón kg | lb de un ejercicio (la elección se recuerda por ejercicio). */
export function UnitToggle({ exerciseId, unit }: { exerciseId: string; unit: Unit }) {
  const setUnit = (u: Unit) => {
    if (u !== unit) void db.exerciseStates.update(exerciseId, { displayUnit: u })
  }
  return (
    <div className="unit-toggle" role="group" aria-label="Unidad de peso">
      {(['kg', 'lb'] as const).map((u) => (
        <button key={u} type="button" className={u === unit ? 'active' : ''} aria-pressed={u === unit} onClick={() => setUnit(u)}>
          {u}
        </button>
      ))}
    </div>
  )
}

/** Peso sugerido para hoy (con la flecha de la última decisión). */
export function WeightBadge({ exercise, state, kg: plannedKg }: Props) {
  if (exercise.loadType === 'cardio' || exercise.loadType === 'corporal') return null

  const unit: Unit = state?.displayUnit ?? exercise.defaultUnit
  const assisted = exercise.loadType === 'asistido'
  const kg = plannedKg !== undefined ? plannedKg : assisted ? state?.nextAssistanceKg : state?.nextWeightKg
  const decision = state?.lastDecision

  return (
    <span className="weight">
      {kg == null ? (
        <span className="calibrar">Calibrar</span>
      ) : (
        <>
          {assisted && <small>asist. </small>}
          <strong>{formatNumber(displayWeight(kg, unit, exercise.step))}</strong>
          <small>
            {' '}
            {unit}
            {exercise.perHand && '/mano'}
          </small>
        </>
      )}
      {decision && kg != null && <TrendBadge action={decision.action} assisted={assisted} title={decision.reason} />}
    </span>
  )
}
