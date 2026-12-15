import { useState } from 'react'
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
      if (s.meters) parts.push(`${formatNumber(s.meters / 1000)} km`)
      if (s.calories) parts.push(`${s.calories} kcal`)
      return parts.join(' · ')
    }
    case 'rondas':
      return s.rounds != null ? `${formatNumber(s.rounds)} rondas` : 'Hecho'
  }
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
    km: s.meters != null ? s.meters / 1000 : undefined,
    calories: s.calories,
  }
}

export function ExerciseCard({ sessionId, planned, exercise, state, exercises, sets, skipped, expanded, onToggle, scale, onSetLogged }: Props) {
  const [editing, setEditing] = useState<number | null>(null)
  const unit: Unit = state?.displayUnit ?? exercise.defaultUnit
  const total = planned.sets.length
  const doneCount = planned.sets.filter((_, i) => sets.some((s) => s.setIndex === i)).length
  const complete = doneCount >= total
  const firstPending = planned.sets.findIndex((_, i) => !sets.some((s) => s.setIndex === i))
  const isCircuit = !!planned.circuit
  const showUnit = planned.input === 'peso_reps' || (planned.input === 'distancia' && exercise.loadType === 'externo')
  const circuitIds = planned.circuit ?? []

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

  const setUnit = (u: Unit) => {
    if (u !== unit) void db.exerciseStates.update(exercise.id, { displayUnit: u })
  }

  return (
    <li className={`ex-card role-${exercise.role} ${complete ? 'complete' : ''} ${skipped ? 'skipped' : ''} ${expanded ? 'open' : ''}`}>
      <button type="button" className="ex-head" onClick={onToggle} aria-expanded={expanded}>
        <span className="ex-title">
          <span className="ex-name">{isCircuit ? 'Circuito funcional' : exercise.name}</span>
          <span className="ex-scheme">{planned.schemeText}</span>
        </span>
        <span className="ex-progress">{skipped ? 'Saltado' : complete ? '✓' : `${doneCount}/${total}`}</span>
      </button>

      {expanded && (
        <div className="ex-body">
          {(planned.note || exercise.needsSafety || exercise.useStraps || exercise.elbowSensitive || exercise.notes) && (
            <div className="tags">
              {exercise.needsSafety && <span className="tag">Con seguridad</span>}
              {exercise.useStraps && <span className="tag">Correas</span>}
              {exercise.elbowSensitive && <span className="tag elbow">Ojo codo</span>}
              {planned.note && <span className="note">{planned.note}</span>}
              {exercise.notes && <span className="note">{exercise.notes}</span>}
            </div>
          )}
          {isCircuit && (
            <ul className="circuit">
              {circuitIds.map((id) => (
                <li key={id}>{exercises.get(id)?.name ?? id}</li>
              ))}
            </ul>
          )}
          {planned.adjustNote && <p className="adjust-note">{planned.adjustNote}</p>}
          {state?.loadNote && showUnit && <p className="load-note">{state.loadNote}</p>}

          {showUnit && (
            <div className="row-between unit-line">
              <span className="muted">Unidad de esta máquina</span>
              <div className="unit-toggle" role="group" aria-label="Unidad de peso">
                {(['kg', 'lb'] as const).map((u) => (
                  <button key={u} type="button" className={u === unit ? 'active' : ''} aria-pressed={u === unit} onClick={() => setUnit(u)}>
                    {u}
                  </button>
                ))}
              </div>
            </div>
          )}

          {skipped ? (
            <button type="button" className="secondary" onClick={() => setSkipped(db, sessionId, planned.slotIndex, false)}>
              Deshacer: no saltar
            </button>
          ) : (
            <ol className="set-list">
              {planned.sets.map((p, i) => {
                const logged = sets.find((s) => s.setIndex === i)
                const label = p.tag === 'top' ? 'Top' : p.tag === 'backoff' ? 'B-O' : String(i + 1)
                if (logged && editing === i) {
                  return (
                    <li key={i} className="set-item editing">
                      <SetHeader label={label} text={`Corrigiendo serie ${i + 1}`} />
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
                if (i === firstPending && editing === null) {
                  const target = p.target ? effortLevel(scale, p.target) : undefined
                  return (
                    <li key={i} className="set-item current">
                      <SetHeader
                        label={label}
                        text={`Serie ${i + 1} de ${total}${p.tag === 'top' ? ' · serie top' : p.tag === 'backoff' ? ' · back-off' : ''}`}
                        target={target}
                        detail={plannedText(p, planned, exercise, unit)}
                      />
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
              <button type="button" className="link-btn" onClick={() => addPlannedSet(db, sessionId, planned.slotIndex)}>
                + Serie
              </button>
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

function SetHeader({ label, text, target, detail }: { label: string; text: string; target?: EffortLevel; detail?: string }) {
  return (
    <div className="set-header">
      <span className="set-num">{label}</span>
      <span>
        <strong>{text}</strong>
        {(detail || target) && (
          <span className="set-target">
            {detail && <>Objetivo: {detail}</>}
            {target && (
              <>
                {' · '}
                <span style={{ color: target.color }}>● {target.name}</span>
              </>
            )}
          </span>
        )}
      </span>
    </div>
  )
}

