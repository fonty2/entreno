// Operaciones de la sesión en curso: empezar, apuntar series, terminar y descartar.

import { estimate1RM } from '../domain/e1rm'
import { effortLevel } from '../domain/effort'
import { localDay, progress } from '../domain/progression'
import { setE1RM, setVolumeKg } from '../domain/sessionPlan'
import type { EffortLevel, PlannedExercise, ProgressionDecision, SessionLog, SessionTemplateId, SetLog } from '../domain/types'
import type { EntrenoDB } from './db'

export const localDate = localDay

export async function getActiveSession(db: EntrenoDB): Promise<SessionLog | undefined> {
  return db.sessions.where('status').equals('en_curso').first()
}

interface StartArgs {
  templateId: SessionTemplateId
  week: number
  blockId: string
  plan: PlannedExercise[]
}

/** Empieza una sesión. Si ya hay una en curso, devuelve esa (no se pueden tener dos). */
export async function startSession(db: EntrenoDB, args: StartArgs, now = new Date()): Promise<number> {
  return db.transaction('rw', db.sessions, db.settings, async () => {
    const active = await getActiveSession(db)
    if (active?.id != null) return active.id
    const settings = await db.settings.get('main')
    // La semana 1 del programa empieza el día de la primera sesión.
    if (settings && !settings.startDate) await db.settings.update('main', { startDate: localDate(now) })
    return db.sessions.add({
      templateId: args.templateId,
      date: localDate(now),
      status: 'en_curso',
      startedAt: now.toISOString(),
      week: args.week,
      blockId: args.blockId,
      plan: args.plan,
      skipped: [],
      pains: [],
    }) as Promise<number>
  })
}

/** Guarda (o corrige) una serie. Devuelve su id. */
export async function saveSet(db: EntrenoDB, set: SetLog): Promise<number> {
  return db.sets.put({ ...set, at: set.at ?? new Date().toISOString() }) as Promise<number>
}

export async function deleteSet(db: EntrenoDB, id: number): Promise<void> {
  await db.sets.delete(id)
}

export async function setSkipped(db: EntrenoDB, sessionId: number, slotIndex: number, skipped: boolean): Promise<void> {
  const session = await db.sessions.get(sessionId)
  if (!session) return
  const set = new Set(session.skipped ?? [])
  if (skipped) set.add(slotIndex)
  else set.delete(slotIndex)
  await db.sessions.update(sessionId, { skipped: [...set] })
}

/** Añade una serie extra a un ejercicio (copia la última planificada). */
export async function addPlannedSet(db: EntrenoDB, sessionId: number, slotIndex: number): Promise<void> {
  const session = await db.sessions.get(sessionId)
  if (!session?.plan) return
  const plan = session.plan.map((p) => (p.slotIndex === slotIndex && p.sets.length > 0 ? { ...p, sets: [...p.sets, { ...p.sets[p.sets.length - 1], tag: undefined }] } : p))
  await db.sessions.update(sessionId, { plan })
}

/** Quita la última serie planificada de un ejercicio, si no está apuntada. */
export async function removePlannedSet(db: EntrenoDB, sessionId: number, slotIndex: number): Promise<void> {
  const session = await db.sessions.get(sessionId)
  if (!session?.plan) return
  const done = await db.sets.where('sessionId').equals(sessionId).filter((s) => s.slotIndex === slotIndex).toArray()
  const plan = session.plan.map((p) => {
    if (p.slotIndex !== slotIndex || p.sets.length <= 1) return p
    const last = p.sets.length - 1
    if (done.some((s) => s.setIndex === last)) return p
    return { ...p, sets: p.sets.slice(0, last) }
  })
  await db.sessions.update(sessionId, { plan })
}

/** Borra la sesión en curso y sus series. */
export async function discardSession(db: EntrenoDB, sessionId: number): Promise<void> {
  await db.transaction('rw', db.sessions, db.sets, async () => {
    await db.sets.where('sessionId').equals(sessionId).delete()
    await db.sessions.delete(sessionId)
  })
}

/**
 * Termina la sesión: la marca como completada, avanza la rotación y pasa cada
 * ejercicio por el motor de progresión (src/domain/progression.ts), que decide
 * qué sube, repite o baja la próxima vez. Las decisiones se guardan en la sesión.
 */
export async function finishSession(db: EntrenoDB, sessionId: number, scale: EffortLevel[], now = new Date()): Promise<void> {
  await db.transaction('rw', [db.sessions, db.sets, db.settings, db.programs, db.exerciseStates, db.exercises], async () => {
    const session = await db.sessions.get(sessionId)
    if (!session || session.status !== 'en_curso') return
    const sets = await db.sets.where('sessionId').equals(sessionId).toArray()
    const started = session.startedAt ? new Date(session.startedAt) : now
    const durationMin = Math.max(1, Math.round((now.getTime() - started.getTime()) / 60000))

    const settings = await db.settings.get('main')
    const program = settings && (await db.programs.get(settings.programId))
    if (settings && program) {
      const idx = program.rotation.indexOf(session.templateId)
      if (idx >= 0) await db.settings.update('main', { rotationIndex: idx + 1 })
    }
    const block = program?.blocks.find((b) => b.id === session.blockId)

    const decisions: ProgressionDecision[] = []
    for (const planned of session.plan ?? []) {
      const mine = sets.filter((s) => s.slotIndex === planned.slotIndex && s.kind === 'efectiva')
      if (mine.length === 0) continue
      const exercise = await db.exercises.get(planned.exerciseId)
      const state = await db.exerciseStates.get(planned.exerciseId)
      if (!exercise || !state) continue
      const { decision, patch } = progress({ exercise, planned, sets: mine, state, block, scale, date: session.date })
      await db.exerciseStates.update(planned.exerciseId, patch)
      if (decision) decisions.push(decision)
    }

    await db.sessions.update(sessionId, { status: 'completada', endedAt: now.toISOString(), durationMin, progression: decisions })
  })
}

// ── Resumen ────────────────────────────────────────────────────────────────

export interface ExerciseSummary {
  slotIndex: number
  exerciseId: string
  sets: SetLog[]
  bestE1rmKg: number
  /** Mejor 1RM estimado de sesiones anteriores (0 si es la primera vez). */
  previousBestKg: number
  isRecord: boolean
  /** % de tu antigua marca (1RM estimado de la hoja), si la hay. */
  pctOfOldMark?: number
}

export interface SessionSummary {
  session: SessionLog
  durationMin: number
  setsDone: number
  volumeKg: number
  exercises: ExerciseSummary[]
}

export async function summarizeSession(db: EntrenoDB, sessionId: number, scale: EffortLevel[]): Promise<SessionSummary | undefined> {
  const session = await db.sessions.get(sessionId)
  if (!session) return undefined
  const sets = (await db.sets.where('sessionId').equals(sessionId).toArray()).filter((s) => s.kind === 'efectiva')
  const previousSessions = new Set(
    (await db.sessions.where('status').equals('completada').toArray()).filter((s) => s.id !== sessionId && (s.startedAt ?? s.date) < (session.startedAt ?? session.date)).map((s) => s.id),
  )
  const oldMarks = await db.benchmarks.where('source').equals('hoja').toArray()

  const exercises: ExerciseSummary[] = []
  for (const planned of session.plan ?? []) {
    const mine = sets.filter((s) => s.slotIndex === planned.slotIndex).sort((a, b) => a.setIndex - b.setIndex)
    if (mine.length === 0) continue
    const bestE1rmKg = Math.max(0, ...mine.map((s) => setE1RM(s, scale)))
    const history = await db.sets.where('exerciseId').equals(planned.exerciseId).filter((s) => previousSessions.has(s.sessionId) && s.kind === 'efectiva').toArray()
    const previousBestKg = Math.max(0, ...history.map((s) => setE1RM(s, scale)))
    const oldBest = Math.max(
      0,
      ...oldMarks.filter((b) => b.exerciseId === planned.exerciseId).map((b) => estimate1RM(b.weightKg, b.reps, b.level ? effortLevel(scale, b.level).rir : 0)),
    )
    exercises.push({
      slotIndex: planned.slotIndex,
      exerciseId: planned.exerciseId,
      sets: mine,
      bestE1rmKg,
      previousBestKg,
      isRecord: bestE1rmKg > 0 && previousBestKg > 0 && bestE1rmKg > previousBestKg + 0.01,
      pctOfOldMark: oldBest > 0 && bestE1rmKg > 0 ? Math.round((bestE1rmKg / oldBest) * 100) : undefined,
    })
  }

  const end = session.endedAt ? new Date(session.endedAt) : new Date()
  const start = session.startedAt ? new Date(session.startedAt) : end
  return {
    session,
    durationMin: session.durationMin ?? Math.max(1, Math.round((end.getTime() - start.getTime()) / 60000)),
    setsDone: sets.length,
    volumeKg: Math.round(sets.reduce((acc, s) => acc + setVolumeKg(s), 0)),
    exercises,
  }
}
