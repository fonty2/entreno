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
  const decisions = new Map((session.progression ?? []).map((d) => [d.slotIndex, d]))

  const unitFor = (exerciseId: string) => {
    const ex = data.exercises.get(exerciseId)
    return data.states.get(exerciseId)?.displayUnit ?? ex?.defaultUnit ?? unit
  }

  const bestSetText = (sets: SetLog[], exerciseId: string): string | null => {
    const ex = data.exercises.get(exerciseId)
    if (!ex) return null
    const u = unitFor(exerciseId)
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

  /** "→ 65 kg" o "→ 12 reps": lo que toca la próxima vez. */
  const nextText = (d: ProgressionDecision): string => {
    const ex = data.exercises.get(d.exerciseId)
    if (!ex) return ''
    const u = unitFor(d.exerciseId)
    const parts: string[] = []
    if (d.toKg != null) parts.push(`${d.assisted ? 'asist. ' : ''}${formatNumber(displayWeight(d.toKg, u, ex.step))} ${u}`)
    if (d.nextReps != null) parts.push(`${d.nextReps} reps`)
    return parts.join(' · ')
  }

  return (
    <section className="summary">
      <header className="page-head">
        <p className="eyebrow">Sesión completada</p>
        <h1>{template?.name ?? 'Sesión'}</h1>
        <p className="sub">
          {summary.durationMin} min · {summary.setsDone} series
        </p>
      </header>

      {records.length > 0 && (
        <ul className="summary-list records">
          {records.map((r) => (
            <li key={r.slotIndex}>
              <div className="row-between">
                <strong>🏆 {data.exercises.get(r.exerciseId)?.name}</strong>
                <span className="num">
                  {formatNumber(Math.round(kgTo(r.bestE1rmKg, unit)))} {unit}
                </span>
              </div>
              <span className="sub">
                Récord de 1RM estimado (antes {formatNumber(Math.round(kgTo(r.previousBestKg, unit)))})
              </span>
            </li>
          ))}
        </ul>
      )}

      <h2>Hoy y la próxima vez</h2>
      <ul className="summary-list">
        {summary.exercises.map((e) => {
          const ex = data.exercises.get(e.exerciseId)
          const levels = e.sets.filter((s) => s.level).map((s) => effortLevel(data.settings.effortScale, s.level!))
          const d = decisions.get(e.slotIndex)
          const nt = d ? nextText(d) : ''
          return (
            <li key={e.slotIndex}>
              <div className="row-between">
                <strong className="clip">{ex?.name}</strong>
                <span className="dots" aria-label={levels.map((l) => l.name).join(', ')}>
                  {levels.map((l, i) => (
                    <span key={i} className="level-dot" style={{ background: l.color }} />
                  ))}
                </span>
              </div>
              <div className="row-between">
                <span className="sub">{bestSetText(e.sets, e.exerciseId)}</span>
                {d && (
                  <span className="decision">
                    {nt && <span>{nt}</span>}
                    <TrendBadge action={d.action} assisted={d.assisted} />
                  </span>
                )}
              </div>
              {d && d.action !== 'sube' && <span className="reason">{d.reason}</span>}
            </li>
          )
        })}
      </ul>

      <p className="sub next-note">
        Próxima sesión: <strong>{next.name}</strong>
      </p>

      <div className="summary-actions">
        <button type="button" className="cta" onClick={onClose}>
          Hecho
        </button>
        <ExportBackupButton className="link-btn" label="Guardar copia de seguridad" />
      </div>
    </section>
  )
}
