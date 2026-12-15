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
        <p className="eyebrow">{program.totalWeeks} semanas</p>
        <h1>{program.name}</h1>
      </header>

      <h2>Bloques</h2>
      <ol className="blocks">
        {program.blocks.map((b) => (
          <li key={b.id} className={`block ${b.id === current.id ? 'current' : ''} ${b.deload ? 'deload' : ''}`}>
            <div className="block-weeks">{b.weeks[0] === b.weeks[1] ? `S${b.weeks[0]}` : `S${b.weeks[0]}–${b.weeks[1]}`}</div>
            <div>
              <div className="block-name">
                {b.name}
                {b.id === current.id && <span className="tag main">Ahora</span>}
              </div>
              <div className="block-scheme">{describeScheme(b.mainScheme, settings.effortScale)}</div>
              <div className="block-text">{b.description}</div>
            </div>
          </li>
        ))}
      </ol>

      <h2>Sesiones</h2>
      <p className="sub">Rotación: {program.rotation.map((id) => program.sessions.find((s) => s.id === id)?.name).join(' → ')}</p>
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
