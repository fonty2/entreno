import { SlotRow } from '../components/SlotRow'
import { blockForWeek, currentWeek, describeScheme } from '../domain/program'
import type { AppData } from '../hooks/useAppData'

export function ProgramView({ data }: { data: AppData }) {
  const { program, settings } = data
  const week = currentWeek(program, settings.startDate)
  const current = blockForWeek(program, week)

  return (
    <section>
      <header className="page-head">
        <p className="eyebrow">
          Semana {week} de {program.totalWeeks}
        </p>
        <h1>Programa</h1>
      </header>

      <h2>Bloques</h2>
      <ol className="blocks">
        {program.blocks.map((b) => {
          const isCurrent = b.id === current.id
          return (
            <li key={b.id} className={`block ${isCurrent ? 'current' : ''} ${b.deload ? 'deload' : ''}`}>
              <span className="block-weeks">{b.weeks[0] === b.weeks[1] ? `S${b.weeks[0]}` : `S${b.weeks[0]}–${b.weeks[1]}`}</span>
              <span className="block-main">
                <span className="block-name">{b.name}</span>
                <span className="block-scheme">{describeScheme(b.mainScheme, settings.effortScale)}</span>
                {isCurrent && <span className="block-text">{b.description}</span>}
              </span>
            </li>
          )
        })}
      </ol>

      <h2>Sesiones</h2>
      {program.sessions.map((s) => (
        <details key={s.id} className="session-card">
          <summary>
            <span>{s.name}</span>
            <span className="sub">{s.focus}</span>
          </summary>
          <ol className="slots compact">
            {s.slots.map((slot, i) => (
              <SlotRow key={`${slot.exerciseId}-${i}`} slot={slot} block={current} data={data} showWeight={false} />
            ))}
          </ol>
        </details>
      ))}
    </section>
  )
}
