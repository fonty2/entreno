import { useEffect, useRef, useState } from 'react'
import { db } from '../db/db'
import { addPlannedSet, deleteSet, removePlannedSet, saveSet, setSkipped } from '../db/sessions'
import { effortLevel } from '../domain/effort'
import type { EffortLevel, Exercise, ExerciseState, PlannedExercise, PlannedSet, SetLog, Unit } from '../domain/types'
import { displayWeight, formatNumber } from '../domain/units'
import { SetEditor, type SetPrefill, type SetValues } from './SetEditor'

interface Props {
  sessionId: number
  planned: PlannedExercise
  exercise: Exercise
  state: ExerciseState | undefined
  exercises: Map<string, Exercise>
  sets: SetLog[]
  skipped: boolean
  expanded: boolean
  onToggle: () => void
  scale: EffortLevel[]
  /** Se llama al apuntar una serie NUEVA (no al corregir). */
  onSetLogged: (planned: PlannedExercise, setIndex: number) => void
}

function weightText(kg: number | null | undefined, exercise: Exercise, unit: Unit): string {
  if (kg == null) return '¿? ' + unit
  return `${formatNumber(displayWeight(kg, unit, exercise.step))} ${unit}`
}

/** Texto de una serie planificada (pendiente). */
function plannedText(p: PlannedSet, planned: PlannedExercise, exercise: Exercise, unit: Unit): string {
  switch (planned.input) {
    case 'peso_reps': {
      const w = exercise.loadType === 'asistido' ? `asist. ${weightText(p.weightKg, exercise, unit)}` : weightText(p.weightKg, exercise, unit)
      const reps = p.maxReps ? (p.repRange ? `máx (${p.repRange[0]}–${p.repRange[1]})` : 'máx') : p.repRange ? `${p.repRange[0]}–${p.repRange[1]}` : `${p.reps}`
      return `${w} × ${reps}`
    }
    case 'reps':
      return p.maxReps ? (p.repRange ? `máx (${p.repRange[0]}–${p.repRange[1]}) reps` : 'máx reps') : `${p.reps} reps`
    case 'tiempo':
      return `${p.seconds} s`
    case 'distancia':
      return `${p.meters} m${p.weightKg != null ? ` · ${weightText(p.weightKg, exercise, unit)}` : ''}`
    case 'cardio':
      return `${p.minutes} min`
    case 'rondas':
      return p.rounds != null ? `${p.rounds} rondas` : `${p.minutes} min`
  }
}

/** Texto de una serie ya apuntada. */
function loggedText(s: SetLog, planned: PlannedExercise, exercise: Exercise, unit: Unit): string {
  switch (planned.input) {
    case 'peso_reps':
      return exercise.loadType === 'asistido'
        ? `asist. ${weightText(s.assistanceKg ?? 0, exercise, unit)} × ${s.reps}`
        : `${weightText(s.weightKg, exercise, unit)} × ${s.reps}`
    case 'reps':
      return `${s.reps} reps`
    case 'tiempo':
      return `${s.seconds} s`
    case 'distancia':
      return `${formatNumber(s.meters ?? 0)} m${s.weightKg != null ? ` · ${weightText(s.weightKg, exercise, unit)}` : ''}`
    case 'cardio': {
      const parts = [`${formatNumber(Math.round(((s.seconds ?? 0) / 60) * 10) / 10)} min`]
      return parts.join(' · ')
    }
    case 'rondas':
      return s.rounds != null ? `${formatNumber(s.rounds)} rondas` : 'Hecho'
  }
}

/** "3 min", "1:30 min"… */
function restText(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return s === 0 ? `${m} min` : m === 0 ? `${s} s` : `${m}:${String(s).padStart(2, '0')} min`
}

/** Valores a precargar: si la serie anterior era igual en el plan, se copia lo que hiciste en ella. */
function prefillFor(planned: PlannedExercise, i: number, sets: SetLog[], exercise: Exercise): SetPrefill {
  const p = planned.sets[i]
  const prevPlanned = planned.sets[i - 1]
  const prev = sets.find((s) => s.setIndex === i - 1)
  const sameWeight = prev && prevPlanned && prevPlanned.weightKg === p.weightKg
  const sameReps = prev && prevPlanned && prevPlanned.reps === p.reps
  const prevWeight = exercise.loadType === 'asistido' ? prev?.assistanceKg : prev?.weightKg
  return {
    weightKg: sameWeight && prevWeight != null ? prevWeight : p.weightKg,
    reps: sameReps && prev?.reps != null ? prev.reps : p.reps,
    seconds: p.seconds,
    meters: p.meters,
    minutes: p.minutes,
    rounds: p.rounds,
  }
}

function prefillFromLog(s: SetLog, exercise: Exercise): SetPrefill {
  return {
    weightKg: exercise.loadType === 'asistido' ? s.assistanceKg : s.weightKg,
    reps: s.reps,
    seconds: s.seconds,
    meters: s.meters,
    minutes: s.seconds != null ? Math.round((s.seconds / 60) * 10) / 10 : undefined,
    rounds: s.rounds,
  }
}

export function ExerciseCard({ sessionId, planned, exercise, state, exercises, sets, skipped, expanded, onToggle, scale, onSetLogged }: Props) {
  const [editing, setEditing] = useState<number | null>(null)
  const cardRef = useRef<HTMLLIElement>(null)
  const unit: Unit = state?.displayUnit ?? exercise.defaultUnit
  const total = planned.sets.length
  const doneCount = planned.sets.filter((_, i) => sets.some((s) => s.setIndex === i)).length
  const complete = doneCount >= total
  const firstPending = planned.sets.findIndex((_, i) => !sets.some((s) => s.setIndex === i))
  const isCircuit = !!planned.circuit
  const showUnit = planned.input === 'peso_reps' || (planned.input === 'distancia' && exercise.loadType === 'externo')
  const circuitIds = planned.circuit ?? []
  // Calentamiento y cardio: no se apunta nada, solo "Hecho" (el tiempo da igual).
  const quick = planned.input === 'cardio'
  const markDone = (i: number) => void save(i, { seconds: Math.round((planned.sets[i].minutes ?? 0) * 60) })
  const notes = [
    exercise.elbowSensitive && 'Ojo codo',
    exercise.needsSafety && 'Con seguridad',
    exercise.useStraps && 'Correas',
    planned.note,
    exercise.notes,
    showUnit && state?.loadNote,
  ].filter((x): x is string => !!x)

  // Que la serie que toca quede siempre a la vista (sin quedar tapada por la barra de descanso).
  useEffect(() => {
    if (!expanded) return
    const t = window.setTimeout(() => cardRef.current?.querySelector('.set-item.current')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 80)
    return () => window.clearTimeout(t)
  }, [expanded, doneCount])

  const save = async (i: number, values: SetValues, existing?: SetLog) => {
    await saveSet(db, {
      ...(existing ?? {}),
      ...values,
      id: existing?.id,
      sessionId,
      exerciseId: exercise.id,
      slotIndex: planned.slotIndex,
      setIndex: i,
      kind: 'efectiva',
    })
    setEditing(null)
    if (!existing) onSetLogged(planned, i)
  }

  return (
    <li ref={cardRef} className={`ex-card role-${exercise.role} ${complete ? 'complete' : ''} ${skipped ? 'skipped' : ''} ${expanded ? 'open' : ''}`}>
      <button type="button" className="ex-head" onClick={onToggle} aria-expanded={expanded}>
        <span className="ex-title">
          <span className="ex-name">{isCircuit ? 'Circuito funcional' : exercise.name}</span>
          <span className="ex-scheme">
            {planned.schemeText}
            {planned.restSec > 0 && ` · descanso ${restText(planned.restSec)}`}
          </span>
        </span>
        <span className="ex-progress">{skipped ? 'Saltado' : complete ? '✓' : `${doneCount}/${total}`}</span>
      </button>

      {expanded && (
        <div className="ex-body">
          {isCircuit && <p className="slot-detail">{circuitIds.map((id) => exercises.get(id)?.name ?? id).join(' · ')}</p>}
          {notes.length > 0 && <p className="ex-notes">{notes.join(' · ')}</p>}
          {planned.adjustNote && <p className="adjust-note">{planned.adjustNote}</p>}

          {skipped ? (
            <button type="button" className="secondary" onClick={() => setSkipped(db, sessionId, planned.slotIndex, false)}>
              Deshacer: no saltar
            </button>
          ) : (
            <ol className="set-list">
              {planned.sets.map((p, i) => {
                const logged = sets.find((s) => s.setIndex === i)
                const label = p.tag === 'top' ? 'Top' : p.tag === 'backoff' ? 'B-O' : String(i + 1)
                if (logged && editing === i && quick) {
                  return (
                    <li key={i} className="set-item editing">
                      <div className="editor-actions">
                        <button type="button" className="link-btn" onClick={() => setEditing(null)}>
                          Cancelar
                        </button>
                        <button
                          type="button"
                          className="link-btn danger"
                          onClick={() => {
                            if (logged.id != null) void deleteSet(db, logged.id)
                            setEditing(null)
                          }}
                        >
                          Desmarcar
                        </button>
                      </div>
                    </li>
                  )
                }
                if (logged && editing === i) {
                  return (
                    <li key={i} className="set-item editing">
                      <SetHeader label={label} text="Corrigiendo" />
                      <SetEditor
                        key={`edit-${i}-${unit}`}
                        exercise={exercise}
                        input={planned.input}
                        planned={p}
                        prefill={prefillFromLog(logged, exercise)}
                        unit={unit}
                        scale={scale}
                        currentLevel={logged.level}
                        onSave={(v) => void save(i, v, logged)}
                        onCancel={() => setEditing(null)}
                        onDelete={() => {
                          if (logged.id != null) void deleteSet(db, logged.id)
                          setEditing(null)
                        }}
                      />
                    </li>
                  )
                }
                if (logged) {
                  const lvl = logged.level ? effortLevel(scale, logged.level) : undefined
                  return (
                    <li key={i} className="set-item done">
                      <button type="button" className="set-row" onClick={() => setEditing(i)} aria-label={`Corregir serie ${i + 1}`}>
                        <span className="set-num">{label}</span>
                        <span className="set-text">{loggedText(logged, planned, exercise, unit)}</span>
                        {lvl && (
                          <span className="set-level" style={{ color: lvl.color }}>
                            ● {lvl.name}
                          </span>
                        )}
                      </button>
                    </li>
                  )
                }
                if (i === firstPending && editing === null && quick) {
                  return (
                    <li key={i} className="set-item current">
                      <button type="button" className="cta done-btn" onClick={() => markDone(i)}>
                        Hecho
                      </button>
                    </li>
                  )
                }
                if (i === firstPending && editing === null) {
                  const target = p.target ? effortLevel(scale, p.target) : undefined
                  return (
                    <li key={i} className="set-item current">
                      <SetHeader label={label} target={target} text={plannedText(p, planned, exercise, unit)} />
                      <SetEditor
                        key={`new-${i}-${unit}-${doneCount}`}
                        exercise={exercise}
                        input={planned.input}
                        planned={p}
                        prefill={prefillFor(planned, i, sets, exercise)}
                        unit={unit}
                        scale={scale}
                        onSave={(v) => void save(i, v)}
                      />
                    </li>
                  )
                }
                return (
                  <li key={i} className="set-item pending">
                    <div className="set-row">
                      <span className="set-num">{label}</span>
                      <span className="set-text muted">{plannedText(p, planned, exercise, unit)}</span>
                    </div>
                  </li>
                )
              })}
            </ol>
          )}

          {!skipped && (
            <div className="ex-actions">
              {!quick && (
                <button type="button" className="link-btn" onClick={() => addPlannedSet(db, sessionId, planned.slotIndex)}>
                  + Serie
                </button>
              )}
              {total > 1 && firstPending !== -1 && (
                <button type="button" className="link-btn" onClick={() => removePlannedSet(db, sessionId, planned.slotIndex)}>
                  − Serie
                </button>
              )}
              {!complete && (
                <button type="button" className="link-btn" onClick={() => setSkipped(db, sessionId, planned.slotIndex, true)}>
                  Saltar ejercicio
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </li>
  )
}

/** Cabecera de la serie que toca: número + objetivo (peso × reps y color). */
function SetHeader({ label, text, target }: { label: string; text: string; target?: EffortLevel }) {
  return (
    <div className="set-header">
      <span className="set-num">{label}</span>
      <span className="set-text">{text}</span>
      {target && (
        <span className="set-level" style={{ color: target.color }}>
          ● {target.name}
        </span>
      )}
    </div>
  )
}

