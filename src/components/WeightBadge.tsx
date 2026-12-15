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

/** Peso sugerido + botón kg | lb (la elección se recuerda por ejercicio). */
export function WeightBadge({ exercise, state, kg: plannedKg }: Props) {
  if (exercise.loadType === 'cardio') return null
  if (exercise.loadType === 'corporal') return <span className="weight muted">Peso corporal</span>

  const unit: Unit = state?.displayUnit ?? exercise.defaultUnit
  const assisted = exercise.loadType === 'asistido'
  const kg = plannedKg !== undefined ? plannedKg : assisted ? state?.nextAssistanceKg : state?.nextWeightKg
  const decision = state?.lastDecision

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
        {decision && kg != null && <TrendBadge action={decision.action} assisted={assisted} title={decision.reason} />}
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
