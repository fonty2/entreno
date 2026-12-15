import { numToField, parseNum } from '../lib/numbers'

interface Props {
  label: string
  value: string
  onChange: (v: string) => void
  step: number
  min?: number
  suffix?: string
  placeholder?: string
  decimal?: boolean
  invalid?: boolean
}

/** Campo numérico con botones − / + grandes (para usar con una mano y guantes). */
export function Stepper({ label, value, onChange, step, min = 0, suffix, placeholder, decimal, invalid }: Props) {
  const bump = (dir: 1 | -1) => {
    const current = parseNum(value) ?? 0
    const next = Math.max(min, Math.round((current + dir * step) * 1000) / 1000)
    onChange(numToField(next))
  }
  return (
    <div className={`stepper ${invalid ? 'invalid' : ''}`}>
      <span className="stepper-label">{label}</span>
      <div className="stepper-row">
        <button type="button" className="stepper-btn" onClick={() => bump(-1)} aria-label={`Menos ${label.toLowerCase()}`}>
          −
        </button>
        <label className="stepper-field">
          <input
            type="text"
            inputMode={decimal ? 'decimal' : 'numeric'}
            value={value}
            placeholder={placeholder}
            onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ''))}
            onFocus={(e) => e.target.select()}
            aria-label={label}
          />
          {suffix && <span className="stepper-suffix">{suffix}</span>}
        </label>
        <button type="button" className="stepper-btn" onClick={() => bump(1)} aria-label={`Más ${label.toLowerCase()}`}>
          +
        </button>
      </div>
    </div>
  )
}
