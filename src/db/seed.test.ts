import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { EXERCISES } from '../data/exercises'
import { SEED_VERSION } from '../data/initialState'
import { EntrenoDB } from './db'
import { seedIfNeeded } from './seed'

let n = 0
const dbs: EntrenoDB[] = []
function freshDb() {
  const db = new EntrenoDB(`test-${n++}`)
  dbs.push(db)
  return db
}

afterEach(async () => {
  for (const db of dbs.splice(0)) await db.delete()
})

describe('datos iniciales', () => {
  it('la primera vez carga todo', async () => {
    const db = freshDb()
    expect(await seedIfNeeded(db, '2026-12-15')).toBe('creada')
    expect(await db.exercises.count()).toBe(EXERCISES.length)
    expect(await db.exerciseStates.count()).toBe(EXERCISES.length)
    expect((await db.exerciseStates.get('sentadilla'))?.nextWeightKg).toBe(60)
    expect((await db.exerciseStates.get('face_pull'))?.nextWeightKg).toBeNull()
    expect((await db.settings.get('main'))?.profile.weightKg).toBe(110)
    expect(await db.bodyWeights.count()).toBe(1)
    expect(await db.programs.get('ciclo-1')).toBeDefined()
  })

  it('no duplica nada si se abre otra vez', async () => {
    const db = freshDb()
    await seedIfNeeded(db)
    const benchmarks = await db.benchmarks.count()
    expect(await seedIfNeeded(db)).toBe('al_dia')
    expect(await db.benchmarks.count()).toBe(benchmarks)
    expect(await db.bodyWeights.count()).toBe(1)
  })

  it('una actualización del catálogo respeta tus datos', async () => {
    const db = freshDb()
    await seedIfNeeded(db)
    // Simula uso real: cambias la unidad del jalón, marcas que no hay trineo y avanzas la rotación.
    await db.exerciseStates.update('jalon_prono', { displayUnit: 'lb', nextWeightKg: 40 })
    await db.equipment.update('trineo', { status: 'no' })
    await db.settings.update('main', { rotationIndex: 3, seedVersion: SEED_VERSION - 1 })
    const benchmarks = await db.benchmarks.count()

    expect(await seedIfNeeded(db)).toBe('actualizada')
    const jalon = await db.exerciseStates.get('jalon_prono')
    expect(jalon?.displayUnit).toBe('lb')
    expect(jalon?.nextWeightKg).toBe(40)
    expect((await db.equipment.get('trineo'))?.status).toBe('no')
    expect((await db.settings.get('main'))?.rotationIndex).toBe(3)
    expect(await db.benchmarks.count()).toBe(benchmarks)
  })

  it('v1 → v2: el curl femoral tumbado pasa a sentado (tope 40 kg)', async () => {
    const db = freshDb()
    await seedIfNeeded(db)
    // Simula una base de datos de la versión 1, con la máquina tumbada.
    await db.equipment.add({ id: 'curl_femoral_tumbado' as never, name: 'Curl femoral tumbado', status: 'si' })
    await db.exerciseStates.delete('curl_femoral_sentado')
    await db.settings.update('main', { seedVersion: 1 })

    expect(await seedIfNeeded(db)).toBe('actualizada')
    expect(await db.equipment.get('curl_femoral_tumbado' as never)).toBeUndefined()
    expect((await db.equipment.get('curl_femoral_sentado'))?.status).toBe('si')
    expect((await db.exercises.get('curl_femoral_sentado'))?.maxKg).toBe(40)
    expect((await db.exerciseStates.get('curl_femoral_sentado'))?.nextWeightKg).toBe(30)
    const program = await db.programs.get('ciclo-1')
    const slots = program!.sessions.flatMap((s) => s.slots.map((x) => x.exerciseId))
    expect(slots).toContain('curl_femoral_sentado')
    expect(slots).not.toContain('curl_femoral_tumbado')
  })
})
