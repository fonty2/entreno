import { useLiveQuery } from 'dexie-react-hooks'
import { ExportBackupButton } from '../components/BackupSection'
import { TrendBadge } from '../components/WeightBadge'
import { db } from '../db/db'
import { summarizeSession } from '../db/sessions'
import { effortLevel } from '../domain/effort'
import { nextSession } from '../domain/program'
import type { ProgressionDecision, SetLog } from '../domain/types'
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

  const decisionText = (d: ProgressionDecision): string | null => {
    const ex = data.exercises.get(d.exerciseId)
    if (!ex) return null
    const u = data.states.get(d.exerciseId)?.displayUnit ?? ex.defaultUnit
    const w = (kg: number) => formatNumber(displayWeight(kg, u, ex.step))
    const parts: string[] = []
    if (d.fromKg != null && d.toKg != null) {
      const prefix = d.assisted ? 'asist. ' : ''
      const same = Math.abs(d.fromKg - d.toKg) < 0.01
      parts.push(same ? `${prefix}${w(d.toKg)} ${u}` : `${prefix}${w(d.fromKg)} → ${w(d.toKg)} ${u}`)
    }
    if (d.nextReps != null) parts.push(`${d.nextReps} reps`)
    return parts.join(' · ')
  }
  const decisions = session.progression ?? []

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

      {decisions.length > 0 && (
        <>
          <h2>La próxima vez</h2>
          <ul className="summary-list progress-list">
            {decisions.map((d) => {
              const text = decisionText(d)
              return (
                <li key={d.slotIndex}>
                  <div className="row-between">
                    <strong>{data.exercises.get(d.exerciseId)?.name}</strong>
                    <span className="decision">
                      {text}
                      <TrendBadge action={d.action} assisted={d.assisted} />
                    </span>
                  </div>
                  <span className="sub">{d.reason}</span>
                </li>
              )
            })}
          </ul>
        </>
      )}

      <p className="sub next-note">
        Próxima sesión: <strong>{next.name}</strong>.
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
