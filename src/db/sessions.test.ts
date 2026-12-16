import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { DEFAULT_EFFORT_SCALE } from '../domain/effort'
import { blockForWeek } from '../domain/program'
import { buildSessionPlan } from '../domain/sessionPlan'
import type { SessionTemplateId } from '../domain/types'
import { backupInfo, exportBackup, importBackup, parseBackup } from './backup'
import { EntrenoDB } from './db'
import { seedIfNeeded } from './seed'
import { addPlannedSet, discardSession, finishSession, getActiveSession, removePlannedSet, saveSet, startSession, summarizeSession } from './sessions'

let n = 0
const dbs: EntrenoDB[] = []
async function freshDb() {
  const db = new EntrenoDB(`sessions-test-${n++}`)
  dbs.push(db)
  await seedIfNeeded(db, '2026-12-15')
  return db
}
afterEach(async () => {
  for (const db of dbs.splice(0)) await db.delete()
})

async function start(db: EntrenoDB, templateId: SessionTemplateId, week = 1, now = new Date('2026-12-16T10:00:00')) {
  const program = (await db.programs.get('ciclo-1'))!
  const block = blockForWeek(program, week)
  const exercises = new Map((await db.exercises.toArray()).map((e) => [e.id, e]))
  const states = new Map((await db.exerciseStates.toArray()).map((s) => [s.exerciseId, s]))
  const template = program.sessions.find((s) => s.id === templateId)!
  const plan = buildSessionPlan(template, block, exercises, states, DEFAULT_EFFORT_SCALE)
  const id = await startSession(db, { templateId, week, blockId: block.id, plan }, now)
  return { id, plan }
}

describe('sesión en curso', () => {
  it('empezar fija la fecha de inicio del programa y no permite dos sesiones a la vez', async () => {
    const db = await freshDb()
    const a = await start(db, 'PA')
    const b = await start(db, 'TA')
    expect(b.id).toBe(a.id)
    expect((await db.settings.get('main'))?.startDate).toBe('2026-12-16')
    expect((await getActiveSession(db))?.templateId).toBe('PA')
  })

  it('terminar avanza la rotación según la sesión hecha', async () => {
    const db = await freshDb()
    const { id } = await start(db, 'PB') // eliges Pierna B aunque tocaba Pierna A
    await finishSession(db, id, DEFAULT_EFFORT_SCALE, new Date('2026-12-16T11:20:00'))
    const s = (await db.sessions.get(id))!
    expect(s.status).toBe('completada')
    expect(s.durationMin).toBe(80)
    expect((await db.settings.get('main'))?.rotationIndex).toBe(4) // siguiente: Torso B
    expect(await getActiveSession(db)).toBeUndefined()
  })

  it('si calibras (sin peso sugerido), se guarda el que usaste', async () => {
    const db = await freshDb()
    const { id, plan } = await start(db, 'TB')
    const fp = plan.find((p) => p.exerciseId === 'face_pull')!
    expect(fp.sets[0].weightKg).toBeNull()
    await saveSet(db, { sessionId: id, exerciseId: 'face_pull', slotIndex: fp.slotIndex, setIndex: 0, kind: 'efectiva', weightKg: 20, reps: 15, level: 2 })
    await finishSession(db, id, DEFAULT_EFFORT_SCALE)
    expect((await db.exerciseStates.get('face_pull'))?.nextWeightKg).toBe(20)
  })

  it('al terminar, el motor decide qué sube, repite o baja y lo guarda en la sesión', async () => {
    const db = await freshDb()
    const { id, plan } = await start(db, 'PA')
    const squat = plan.find((p) => p.exerciseId === 'sentadilla')!
    const rdl = plan.find((p) => p.exerciseId === 'peso_muerto_rumano')!
    const curl = plan.find((p) => p.exerciseId === 'curl_femoral_sentado')!
    for (let i = 0; i < 3; i++) {
      await saveSet(db, { sessionId: id, exerciseId: 'sentadilla', slotIndex: squat.slotIndex, setIndex: i, kind: 'efectiva', weightKg: 60, reps: 8, level: 1 })
      await saveSet(db, { sessionId: id, exerciseId: 'peso_muerto_rumano', slotIndex: rdl.slotIndex, setIndex: i, kind: 'efectiva', weightKg: 65, reps: 8, level: 3 })
      await saveSet(db, { sessionId: id, exerciseId: 'curl_femoral_sentado', slotIndex: curl.slotIndex, setIndex: i, kind: 'efectiva', weightKg: 30, reps: 12, level: 3 })
    }
    await finishSession(db, id, DEFAULT_EFFORT_SCALE)
    // Sentadilla todo Fácil en reentrada: subida doble (+10 kg).
    const squatState = (await db.exerciseStates.get('sentadilla'))!
    expect(squatState.nextWeightKg).toBe(70)
    expect(squatState.lastDate).toBe('2026-12-16')
    expect(squatState.e1rmKg).toBeCloseTo(60 * (1 + 12 / 30), 0)
    expect(squatState.lastDecision?.action).toBe('sube')
    // Rumano con más peso del sugerido y en su objetivo: sube desde el que usaste.
    expect((await db.exerciseStates.get('peso_muerto_rumano'))?.nextWeightKg).toBe(67.5)
    // Curl femoral 3×12 de un rango 10–15: repite e intenta 13.
    const curlState = (await db.exerciseStates.get('curl_femoral_sentado'))!
    expect(curlState.nextWeightKg).toBe(30)
    expect(curlState.nextReps).toBe(13)
    const decisions = (await db.sessions.get(id))!.progression!
    expect(decisions.map((d) => [d.exerciseId, d.action])).toEqual([
      ['sentadilla', 'sube'],
      ['peso_muerto_rumano', 'sube'],
      ['curl_femoral_sentado', 'repite'],
    ])
  })

  it('en descarga no se toca el peso de referencia de los principales', async () => {
    const db = await freshDb()
    const { id, plan } = await start(db, 'PA', 8)
    const squat = plan.find((p) => p.exerciseId === 'sentadilla')!
    expect(squat.sets[0].weightKg).toBe(55)
    await saveSet(db, { sessionId: id, exerciseId: 'sentadilla', slotIndex: squat.slotIndex, setIndex: 0, kind: 'efectiva', weightKg: 50, reps: 6, level: 1 })
    await finishSession(db, id, DEFAULT_EFFORT_SCALE)
    expect((await db.exerciseStates.get('sentadilla'))?.nextWeightKg).toBe(60)
  })

  it('series extra: se añaden y se quitan solo si no están apuntadas', async () => {
    const db = await freshDb()
    const { id, plan } = await start(db, 'PA')
    const squat = plan.find((p) => p.exerciseId === 'sentadilla')!
    const count = async () => (await db.sessions.get(id))!.plan!.find((p) => p.slotIndex === squat.slotIndex)!.sets.length
    await addPlannedSet(db, id, squat.slotIndex)
    expect(await count()).toBe(4)
    await saveSet(db, { sessionId: id, exerciseId: 'sentadilla', slotIndex: squat.slotIndex, setIndex: 3, kind: 'efectiva', weightKg: 60, reps: 8, level: 2 })
    await removePlannedSet(db, id, squat.slotIndex)
    expect(await count()).toBe(4)
  })

  it('descartar borra la sesión y sus series', async () => {
    const db = await freshDb()
    const { id, plan } = await start(db, 'PA')
    await saveSet(db, { sessionId: id, exerciseId: 'sentadilla', slotIndex: plan[1].slotIndex, setIndex: 0, kind: 'efectiva', weightKg: 60, reps: 8, level: 2 })
    await discardSession(db, id)
    expect(await db.sessions.count()).toBe(0)
    expect(await db.sets.count()).toBe(0)
  })

  it('el resumen detecta récords frente a sesiones anteriores y compara con tu antigua marca', async () => {
    const db = await freshDb()
    const first = await start(db, 'PA', 1, new Date('2026-12-16T10:00:00'))
    const slot = first.plan.find((p) => p.exerciseId === 'sentadilla')!.slotIndex
    await saveSet(db, { sessionId: first.id, exerciseId: 'sentadilla', slotIndex: slot, setIndex: 0, kind: 'efectiva', weightKg: 60, reps: 8, level: 2 })
    await finishSession(db, first.id, DEFAULT_EFFORT_SCALE, new Date('2026-12-16T11:00:00'))

    const second = await start(db, 'PA', 1, new Date('2026-12-20T10:00:00'))
    await saveSet(db, { sessionId: second.id, exerciseId: 'sentadilla', slotIndex: slot, setIndex: 0, kind: 'efectiva', weightKg: 65, reps: 8, level: 2 })
    await finishSession(db, second.id, DEFAULT_EFFORT_SCALE, new Date('2026-12-20T11:00:00'))

    const s1 = (await summarizeSession(db, first.id, DEFAULT_EFFORT_SCALE))!
    const s2 = (await summarizeSession(db, second.id, DEFAULT_EFFORT_SCALE))!
    expect(s1.exercises[0].isRecord).toBe(false) // primera vez: no es récord
    expect(s2.exercises[0].isRecord).toBe(true)
    expect(s2.volumeKg).toBe(520)
    expect(s2.exercises[0].pctOfOldMark).toBeGreaterThan(50)
    expect(s2.exercises[0].pctOfOldMark).toBeLessThan(100)
  })
})

describe('copia de seguridad', () => {
  it('exportar e importar recupera todo', async () => {
    const db = await freshDb()
    const { id, plan } = await start(db, 'PA')
    await saveSet(db, { sessionId: id, exerciseId: 'sentadilla', slotIndex: plan[1].slotIndex, setIndex: 0, kind: 'efectiva', weightKg: 60, reps: 8, level: 2 })
    await finishSession(db, id, DEFAULT_EFFORT_SCALE)
    await db.exerciseStates.update('jalon_prono', { displayUnit: 'lb' })

    const text = JSON.stringify(await exportBackup(db))
    const backup = parseBackup(text)
    expect(backupInfo(backup)).toMatchObject({ sessions: 1, sets: 1 })

    const other = await freshDb()
    await importBackup(other, backup)
    expect(await other.sessions.count()).toBe(1)
    expect(await other.sets.count()).toBe(1)
    expect((await other.exerciseStates.get('jalon_prono'))?.displayUnit).toBe('lb')
    expect((await other.settings.get('main'))?.rotationIndex).toBe(1)
  })

  it('rechaza archivos que no son copias', () => {
    expect(() => parseBackup('hola')).toThrow('JSON')
    expect(() => parseBackup('{"a":1}')).toThrow('no es una copia')
  })
})
