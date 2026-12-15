import { useLiveQuery } from 'dexie-react-hooks'
import { ExportBackupButton } from '../components/BackupSection'
import { db } from '../db/db'
import { summarizeSession } from '../db/sessions'
import { effortLevel } from '../domain/effort'
import { nextSession } from '../domain/program'
import type { SetLog } from '../domain/types'
import { displayWeight, formatNumber, kgTo } from '../domain/units'
import type { AppData } from '../hooks/useAppData'

interface Props {
  data: AppData
  sessionId: number
  onClose: () => void
}

export function SummaryView({ data, sessionId, onClose }: Props) {
  const summary = useLiveQuery(() => summarizeSession(db, sessionId, data.settings.effortScale), [sessionId])
  if (!summary) return <div className="loading">Preparando resumen…</div>

  const { session } = summary
  const template = data.program.sessions.find((s) => s.id === session.templateId)
  const unit = data.settings.defaultUnit
  const records = summary.exercises.filter((e) => e.isRecord)
  const next = nextSession(data.program, data.settings.rotationIndex)

  const bestSetText = (sets: SetLog[], exerciseId: string): string | null => {
    const ex = data.exercises.get(exerciseId)
    if (!ex) return null
    const st = data.states.get(exerciseId)
    const u = st?.displayUnit ?? ex.defaultUnit
    const weighted = sets.filter((s) => s.weightKg != null && s.reps != null)
    if (weighted.length > 0) {
      const best = weighted.reduce((a, b) => (b.weightKg! > a.weightKg! || (b.weightKg === a.weightKg && b.reps! > a.reps!) ? b : a))
      return `${formatNumber(displayWeight(best.weightKg!, u, ex.step))} ${u} × ${best.reps}`
    }
    const reps = sets.filter((s) => s.reps != null)
    if (reps.length > 0) return `${reps.map((s) => s.reps).join(' · ')} reps`
    const mins = sets.reduce((a, s) => a + (s.seconds ?? 0), 0)
    if (mins > 0 && ex.loadType === 'cardio') return `${formatNumber(Math.round(mins / 6) / 10)} min`
    return `${sets.length} ${sets.length === 1 ? 'serie' : 'series'}`
  }

  return (
    <section className="summary">
      <header className="page-head">
        <p className="eyebrow">Sesión completada</p>
        <h1>¡Buen trabajo! 💪</h1>
        <p className="sub">{template?.name}</p>
      </header>

      <div className="summary-stats">
        <div className="stat-card">
          <span className="stat-label">Duración</span>
          <span className="stat-value">{summary.durationMin} min</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Series</span>
          <span className="stat-value">{summary.setsDone}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Volumen</span>
          <span className="stat-value">
            {formatNumber(Math.round(kgTo(summary.volumeKg, unit)))} {unit}
          </span>
        </div>
      </div>

      {records.length > 0 && (
        <>
          <h2>🏆 Récords de hoy</h2>
          <ul className="records">
            {records.map((r) => (
              <li key={r.slotIndex}>
                <strong>{data.exercises.get(r.exerciseId)?.name}</strong>
                <span className="sub">
                  1RM estimado {formatNumber(Math.round(kgTo(r.bestE1rmKg, unit)))} {unit} (antes {formatNumber(Math.round(kgTo(r.previousBestKg, unit)))})
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2>Lo que has hecho</h2>
      <ul className="summary-list">
        {summary.exercises.map((e) => {
          const ex = data.exercises.get(e.exerciseId)
          const levels = e.sets.filter((s) => s.level).map((s) => effortLevel(data.settings.effortScale, s.level!))
          return (
            <li key={e.slotIndex}>
              <div className="row-between">
                <strong>{ex?.name}</strong>
                <span className="dots" aria-label={levels.map((l) => l.name).join(', ')}>
                  {levels.map((l, i) => (
                    <span key={i} className="level-dot" style={{ background: l.color }} />
                  ))}
                </span>
              </div>
              <span className="sub">
                {bestSetText(e.sets, e.exerciseId)}
                {e.pctOfOldMark != null && ex?.role === 'principal' && ` · ${e.pctOfOldMark} % de tu antigua marca`}
              </span>
            </li>
          )
        })}
      </ul>

      <p className="sub next-note">
        Próxima sesión: <strong>{next.name}</strong>. De momento se te propondrán los mismos pesos que has usado hoy; el ajuste automático (subir, repetir o bajar) llega con el motor de progresión.
      </p>

      <div className="summary-actions">
        <ExportBackupButton />
        <button type="button" className="cta" onClick={onClose}>
          Hecho
        </button>
      </div>
    </section>
  )
}
