import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { ExerciseCard } from '../components/ExerciseCard'
import { RestBar } from '../components/RestBar'
import { db } from '../db/db'
import { discardSession, finishSession } from '../db/sessions'
import type { PlannedExercise, SessionLog, SetLog } from '../domain/types'
import type { AppData } from '../hooks/useAppData'
import { useRestTimer } from '../hooks/useRestTimer'
import { useWakeLock } from '../hooks/useWakeLock'
import { unlockAudio } from '../lib/sound'

interface Props {
  data: AppData
  session: SessionLog & { id: number }
  onFinished: (sessionId: number) => void
}

function useMinutesSince(iso: string | undefined): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 15_000)
    return () => window.clearInterval(id)
  }, [])
  return iso ? Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000)) : 0
}

export function SessionView({ data, session, onFinished }: Props) {
  const sets = useLiveQuery(() => db.sets.where('sessionId').equals(session.id).toArray(), [session.id]) ?? []
  const rest = useRestTimer()
  const minutes = useMinutesSince(session.startedAt)
  /** undefined = automático (el primer ejercicio sin terminar). */
  const [openSlot, setOpenSlot] = useState<number | null | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  useWakeLock(true)

  const plan = session.plan ?? []
  const skipped = new Set(session.skipped ?? [])
  const template = data.program.sessions.find((s) => s.id === session.templateId)
  const block = data.program.blocks.find((b) => b.id === session.blockId)
  const setsFor = (p: PlannedExercise): SetLog[] => sets.filter((s) => s.slotIndex === p.slotIndex)
  const isComplete = (p: PlannedExercise) => p.sets.every((_, i) => setsFor(p).some((s) => s.setIndex === i))
  const autoSlot = plan.find((p) => !skipped.has(p.slotIndex) && !isComplete(p))?.slotIndex ?? null
  const expandedSlot = openSlot === undefined ? autoSlot : openSlot

  const pending = plan.filter((p) => !skipped.has(p.slotIndex)).reduce((acc, p) => acc + p.sets.filter((_, i) => !setsFor(p).some((s) => s.setIndex === i)).length, 0)
  const totalSets = plan.filter((p) => !skipped.has(p.slotIndex)).reduce((acc, p) => acc + p.sets.length, 0)

  const onSetLogged = (p: PlannedExercise, setIndex: number) => {
    unlockAudio()
    const doneBefore = setsFor(p).filter((s) => s.setIndex !== setIndex).length
    const exerciseDone = doneBefore + 1 >= p.sets.length
    if (exerciseDone) setOpenSlot(undefined) // pasa solo al siguiente ejercicio
    const lastOfSession = exerciseDone && plan.filter((x) => x.slotIndex !== p.slotIndex && !skipped.has(x.slotIndex) && !isComplete(x)).length === 0
    if (p.restSec > 0 && !lastOfSession) {
      const name = data.exercises.get(p.exerciseId)?.name ?? ''
      rest.start(p.restSec, exerciseDone ? 'siguiente ejercicio' : name)
    }
  }

  const finish = async () => {
    if (busy) return
    if (sets.length === 0) {
      if (window.confirm('No has apuntado ninguna serie. ¿Descartar esta sesión?')) {
        setBusy(true)
        rest.stop()
        await discardSession(db, session.id)
      }
      return
    }
    const msg = pending > 0 ? `Te quedan ${pending} series sin apuntar. ¿Terminar la sesión igualmente?` : '¿Terminar la sesión?'
    if (!window.confirm(msg)) return
    setBusy(true)
    rest.stop()
    await finishSession(db, session.id, data.settings.effortScale)
    onFinished(session.id)
  }

  const discard = async () => {
    if (!window.confirm('¿Descartar la sesión? Se borrarán las series apuntadas hoy y no se puede deshacer.')) return
    setBusy(true)
    rest.stop()
    await discardSession(db, session.id)
  }

  return (
    <div className="session-screen">
      <header className="session-head">
        <div>
          <p className="eyebrow">
            En curso · {minutes} min{block ? ` · ${block.name}` : ''}
          </p>
          <h1>{template?.name ?? 'Sesión'}</h1>
          <p className="sub">
            {totalSets - pending} de {totalSets} series
          </p>
        </div>
        <button type="button" className="finish-btn" onClick={finish} disabled={busy}>
          Terminar
        </button>
      </header>

      <ol className="ex-list">
        {plan.map((p) => {
          const exercise = data.exercises.get(p.exerciseId)
          if (!exercise) return null
          return (
            <ExerciseCard
              key={p.slotIndex}
              sessionId={session.id}
              planned={p}
              exercise={exercise}
              state={data.states.get(p.exerciseId)}
              exercises={data.exercises}
              sets={setsFor(p)}
              skipped={skipped.has(p.slotIndex)}
              expanded={expandedSlot === p.slotIndex}
              onToggle={() => setOpenSlot(expandedSlot === p.slotIndex ? null : p.slotIndex)}
              scale={data.settings.effortScale}
              onSetLogged={onSetLogged}
            />
          )
        })}
      </ol>

      {pending === 0 && sets.length > 0 && (
        <button type="button" className="cta" onClick={finish} disabled={busy}>
          ¡Todo hecho! Terminar sesión
        </button>
      )}

      <button type="button" className="link-btn danger discard" onClick={discard} disabled={busy}>
        Descartar sesión
      </button>

      <RestBar rest={rest} />
    </div>
  )
}
