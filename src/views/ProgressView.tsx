import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { effortLevel } from '../domain/effort'
import { estimate1RM } from '../domain/e1rm'
import { displayWeight, formatNumber } from '../domain/units'
import type { AppData } from '../hooks/useAppData'

export function ProgressView({ data }: { data: AppData }) {
  const benchmarks = useLiveQuery(() => db.benchmarks.toArray(), [])
  const lastWeight = useLiveQuery(() => db.bodyWeights.orderBy('date').last(), [])
  const { profile, effortScale } = data.settings

  const old = benchmarks?.filter((b) => b.source === 'hoja') ?? []
  const goals = new Map((benchmarks ?? []).filter((b) => b.source === 'objetivo').map((b) => [b.exerciseId, b]))

  const current = lastWeight?.kg ?? profile.weightKg
  const lost = profile.weightKg - current
  const toGo = current - profile.targetWeightKg

  return (
    <section>
      <header className="page-head">
        <p className="eyebrow">Progreso</p>
        <h1>Tus marcas a superar</h1>
        <p className="sub">Gráficas e histórico completo llegan en el paso 4.</p>
      </header>

      <div className="stat-card">
        <div>
          <div className="stat-label">Peso corporal</div>
          <div className="stat-value">
            {formatNumber(current)} <small>kg</small>
          </div>
        </div>
        <div className="stat-side">
          <div>Objetivo {formatNumber(profile.targetWeightKg)} kg</div>
          <div className="muted">{lost > 0 ? `−${formatNumber(lost)} kg · ` : ''}faltan {formatNumber(Math.max(toGo, 0))} kg</div>
        </div>
      </div>

      <h2>Antiguas marcas (de tu hoja)</h2>
      <ul className="marks">
        {old.map((b) => {
          const ex = data.exercises.get(b.exerciseId)
          const unit = data.states.get(b.exerciseId)?.displayUnit ?? 'kg'
          const step = ex?.step ?? { kg: 0.5, lb: 1 }
          const rir = b.level ? effortLevel(effortScale, b.level).rir : 0
          const e1rm = estimate1RM(b.weightKg, b.reps, rir)
          const goal = goals.get(b.exerciseId)
          return (
            <li key={b.id} className="mark">
              <div className="mark-head">
                <span>{ex?.name ?? b.exerciseId}</span>
                {b.level && <span className="level-dot" style={{ background: effortLevel(effortScale, b.level).color }} title={effortLevel(effortScale, b.level).name} />}
              </div>
              <div className="mark-body">
                <span>
                  {formatNumber(displayWeight(b.weightKg, unit, step))} {unit} × {b.reps}
                  {ex?.perHand && ' por mano'}
                </span>
                {['principal', 'secundario'].includes(ex?.role ?? '') && (
                  <span className="muted">1RM est. ≈ {formatNumber(displayWeight(e1rm, unit, step))} {unit}</span>
                )}
              </div>
              {goal && (
                <div className="mark-goal">
                  Objetivo: {formatNumber(displayWeight(goal.weightKg, unit, step))} {unit}
                  {goal.reps > 1 ? ` × ${goal.reps}` : ' (1RM)'}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
