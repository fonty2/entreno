import { useMemo, useState } from 'react'
import { SlotRow } from '../components/SlotRow'
import { db } from '../db/db'
import { startSession } from '../db/sessions'
import { blockForWeek, currentWeek, nextSession } from '../domain/program'
import { buildSessionPlan } from '../domain/sessionPlan'
import type { SessionTemplateId } from '../domain/types'
import type { AppData } from '../hooks/useAppData'
import { useOfflineStatus } from '../hooks/useOfflineStatus'

export function TodayView({ data }: { data: AppData }) {
  const { program, settings } = data
  const week = currentWeek(program, settings.startDate)
  const block = blockForWeek(program, week)
  const suggested = nextSession(program, settings.rotationIndex)
  const [picked, setPicked] = useState<SessionTemplateId | null>(null)
  const session = program.sessions.find((s) => s.id === (picked ?? suggested.id)) ?? suggested
  const offline = useOfflineStatus()
  const [starting, setStarting] = useState(false)

  // El plan de hoy (pesos ya ajustados por el motor, el bloque y los días sin entrenar).
  const plan = useMemo(
    () => buildSessionPlan(session, block, data.exercises, data.states, settings.effortScale),
    [session, block, data.exercises, data.states, settings.effortScale],
  )

  const start = async () => {
    if (starting) return
    setStarting(true)
    try {
      await startSession(db, { templateId: session.id, week, blockId: block.id, plan })
    } finally {
      setStarting(false)
    }
  }

  return (
    <section>
      <header className="page-head">
        <p className="eyebrow">
          Semana {week} de {program.totalWeeks} · {block.name}
          {block.deload && ' (descarga)'}
        </p>
        <h1>{session.name}</h1>
        <p className="sub">
          {session.focus} · {session.durationMin[0]}–{session.durationMin[1]} min
          {session.optional && ' · opcional si esta semana vas 4 días'}
        </p>
      </header>

      <div className="chips" role="tablist" aria-label="Elegir sesión">
        {program.rotation.map((id) => {
          const s = program.sessions.find((x) => x.id === id)!
          return (
            <button
              key={id}
              role="tab"
              aria-selected={session.id === id}
              className={`chip ${session.id === id ? 'active' : ''}`}
              onClick={() => setPicked(id === suggested.id ? null : id)}
            >
              {s.name}
              {id === suggested.id && <span className="dot" aria-label="toca hoy" />}
            </button>
          )
        })}
      </div>

      {offline === 'preparando' && (
        <p className="offline-banner" role="status">
          Preparando el modo sin conexión… deja la app abierta con internet unos segundos.
        </p>
      )}

      <p className="block-desc">{block.description}</p>

      <ol className="slots">
        {session.slots.map((slot, i) => (
          <SlotRow key={`${slot.exerciseId}-${i}`} slot={slot} block={block} data={data} planned={plan.find((p) => p.slotIndex === i)} />
        ))}
      </ol>

      <div className="sticky-cta">
        <button className="cta" onClick={start} disabled={starting}>
          Empezar {session.name}
        </button>
        <p className="cta-hint">Pesos y reps precargados según tus últimas sesiones: tú solo confirmas y eliges el color.</p>
      </div>
    </section>
  )
}
