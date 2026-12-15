import { useState, type CSSProperties } from 'react'
import type { EffortLevel, EffortLevelId, Exercise, PlannedSet, SetInput, SetLog, Unit } from '../domain/types'
import { displayWeight, toKg } from '../domain/units'
import { numToField, parseNum } from '../lib/numbers'
import { Stepper } from './Stepper'

/** Valores que se precargan en el editor (en kg; la conversión a la unidad se hace aquí). */
export interface SetPrefill {
  weightKg?: number | null
  reps?: number
  seconds?: number
  meters?: number
  minutes?: number
  rounds?: number
  km?: number
  calories?: number
}

export type SetValues = Pick<SetLog, 'weightKg' | 'assistanceKg' | 'reps' | 'seconds' | 'meters' | 'calories' | 'rounds' | 'level'>

interface Props {
  exercise: Exercise
  input: SetInput
  planned: PlannedSet
  prefill: SetPrefill
  unit: Unit
  scale: EffortLevel[]
  /** Color ya elegido (al corregir una serie apuntada). */
  currentLevel?: EffortLevelId
  onSave: (values: SetValues) => void
  onDelete?: () => void
  onCancel?: () => void
}

/** Editor de una serie: valores precargados + 5 botones de color. Tocar un color = serie hecha. */
export function SetEditor({ exercise, input, planned, prefill, unit, scale, currentLevel, onSave, onDelete, onCancel }: Props) {
  const assisted = exercise.loadType === 'asistido'
  const weightField = (kg: number | null | undefined) => (kg == null ? '' : numToField(displayWeight(kg, unit, exercise.step)))

  const [weight, setWeight] = useState(() => weightField(prefill.weightKg))
  const [reps, setReps] = useState(() => numToField(prefill.reps))
  const [seconds, setSeconds] = useState(() => numToField(prefill.seconds))
  const [meters, setMeters] = useState(() => numToField(prefill.meters))
  const [minutes, setMinutes] = useState(() => numToField(prefill.minutes))
  const [km, setKm] = useState(() => numToField(prefill.km))
  const [calories, setCalories] = useState(() => numToField(prefill.calories))
  const [rounds, setRounds] = useState(() => numToField(prefill.rounds))
  const [tried, setTried] = useState(false)

  const usesWeight = input === 'peso_reps' || (input === 'distancia' && exercise.loadType === 'externo')
  const weightRequired = input === 'peso_reps' && exercise.loadType === 'externo'
  const w = parseNum(weight)
  const r = parseNum(reps)

  const problems = {
    weight: weightRequired && (w == null || w <= 0),
    reps: (input === 'peso_reps' || input === 'reps') && (r == null || r <= 0),
    seconds: input === 'tiempo' && !(parseNum(seconds)! > 0),
    meters: input === 'distancia' && !(parseNum(meters)! > 0),
    minutes: input === 'cardio' && !(parseNum(minutes)! > 0),
    rounds: input === 'rondas' && planned.rounds != null && !(parseNum(rounds)! >= 0),
  }
  const invalid = Object.values(problems).some(Boolean)

  const save = (level: EffortLevelId) => {
    setTried(true)
    if (invalid) return
    const values: SetValues = { level }
    if (usesWeight && w != null) {
      const kg = Math.round(toKg(w, unit) * 1000) / 1000
      if (assisted) values.assistanceKg = kg
      else values.weightKg = kg
    }
    if (input === 'peso_reps' || input === 'reps') values.reps = Math.round(r!)
    if (input === 'tiempo') values.seconds = Math.round(parseNum(seconds)!)
    if (input === 'distancia') values.meters = parseNum(meters)!
    if (input === 'cardio') {
      values.seconds = Math.round(parseNum(minutes)! * 60)
      const d = parseNum(km)
      if (d != null && d > 0) values.meters = Math.round(d * 1000)
      const c = parseNum(calories)
      if (c != null && c > 0) values.calories = Math.round(c)
    }
    if (input === 'rondas') {
      const n = parseNum(rounds)
      if (n != null) values.rounds = n
      const m = parseNum(minutes)
      if (m != null && m > 0) values.seconds = Math.round(m * 60)
    }
    onSave(values)
  }

  const show = (key: keyof typeof problems) => tried && problems[key]
  const repsLabel = planned.maxReps ? 'Reps (máx.)' : 'Reps'

  return (
    <div className="set-editor">
      <div className="set-fields">
        {usesWeight && (
          <Stepper
            label={assisted ? 'Asistencia' : exercise.perHand ? 'Peso (por mano)' : 'Peso'}
            value={weight}
            onChange={setWeight}
            step={exercise.step[unit]}
            suffix={unit}
            placeholder={planned.weightKg == null && !assisted ? '¿?' : '0'}
            decimal
            invalid={show('weight')}
          />
        )}
        {(input === 'peso_reps' || input === 'reps') && <Stepper label={repsLabel} value={reps} onChange={setReps} step={1} min={0} invalid={show('reps')} />}
        {input === 'tiempo' && <Stepper label="Tiempo" value={seconds} onChange={setSeconds} step={5} suffix="s" invalid={show('seconds')} />}
        {input === 'distancia' && <Stepper label="Distancia" value={meters} onChange={setMeters} step={5} suffix="m" invalid={show('meters')} />}
        {input === 'cardio' && (
          <>
            <Stepper label="Minutos" value={minutes} onChange={setMinutes} step={1} suffix="min" decimal invalid={show('minutes')} />
            <Stepper label="Distancia (opcional)" value={km} onChange={setKm} step={0.1} suffix="km" decimal />
            <Stepper label="Calorías (opcional)" value={calories} onChange={setCalories} step={10} suffix="kcal" />
          </>
        )}
        {input === 'rondas' && (
          <>
            <Stepper label="Rondas" value={rounds} onChange={setRounds} step={1} invalid={show('rounds')} />
            {planned.minutes != null && <Stepper label="Minutos" value={minutes} onChange={setMinutes} step={1} suffix="min" decimal />}
          </>
        )}
      </div>

      {weightRequired && planned.weightKg == null && <p className="hint">Primera vez: elige un peso con el que hagas las reps en el color objetivo.</p>}
      {tried && invalid && <p className="hint error">Completa los campos marcados.</p>}

      <p className="color-prompt">{input === 'peso_reps' || input === 'reps' ? '¿Cómo ha ido? Toca el color para apuntarla' : '¿Qué tal? Toca el color para apuntarlo'}</p>
      <div className="color-buttons">
        {scale.map((l) => (
          <button
            key={l.level}
            type="button"
            className={`color-btn ${currentLevel === l.level ? 'chosen' : ''} ${planned.target === l.level ? 'target' : ''}`}
            style={{ '--c': l.color } as CSSProperties}
            onClick={() => save(l.level)}
            title={l.description}
          >
            <span className="color-swatch" />
            {l.name}
          </button>
        ))}
      </div>

      {(onDelete || onCancel) && (
        <div className="editor-actions">
          {onCancel && (
            <button type="button" className="link-btn" onClick={onCancel}>
              Cancelar
            </button>
          )}
          {onDelete && (
            <button type="button" className="link-btn danger" onClick={onDelete}>
              Borrar serie
            </button>
          )}
        </div>
      )}
    </div>
  )
}
