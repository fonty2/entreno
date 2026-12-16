import { EQUIPMENT } from '../data/equipment'
import { EXERCISES } from '../data/exercises'
import {
  BENCHMARKS,
  defaultSettings,
  LOAD_NOTES,
  SEED_VERSION,
  STARTING_ASSISTANCE_KG,
  STARTING_WEIGHTS_KG,
} from '../data/initialState'
import { PROGRAM } from '../data/program'
import type { EquipmentId, ExerciseState } from '../domain/types'
import type { EntrenoDB } from './db'

function initialState(exerciseId: string): ExerciseState {
  return {
    exerciseId,
    nextWeightKg: STARTING_WEIGHTS_KG[exerciseId] ?? null,
    nextAssistanceKg: STARTING_ASSISTANCE_KG[exerciseId] ?? undefined,
    failStreak: 0,
    displayUnit: 'kg',
    loadNote: LOAD_NOTES[exerciseId],
  }
}

/**
 * Carga los datos iniciales la primera vez que se abre la app.
 * Si ya hay datos de una versión anterior, actualiza catálogo, programa e inventario
 * SIN tocar tus registros, el estado de tus ejercicios ni tus ajustes.
 */
export async function seedIfNeeded(db: EntrenoDB, today = new Date().toISOString().slice(0, 10)): Promise<'creada' | 'actualizada' | 'al_dia'> {
  const settings = await db.settings.get('main')
  if (settings && settings.seedVersion >= SEED_VERSION) return 'al_dia'

  await db.transaction('rw', [db.exercises, db.equipment, db.programs, db.exerciseStates, db.benchmarks, db.settings, db.bodyWeights], async () => {
    await db.exercises.bulkPut(EXERCISES)
    await db.programs.put(PROGRAM)

    // Inventario: añade lo nuevo, respeta lo que ya hayas marcado.
    const knownEquipment = new Set(await db.equipment.toCollection().primaryKeys())
    await db.equipment.bulkAdd(EQUIPMENT.filter((e) => !knownEquipment.has(e.id)))

    // Estado de ejercicios: solo para ejercicios nuevos.
    const knownStates = new Set(await db.exerciseStates.toCollection().primaryKeys())
    await db.exerciseStates.bulkAdd(EXERCISES.filter((e) => !knownStates.has(e.id)).map((e) => initialState(e.id)))

    if (!settings) {
      await db.benchmarks.bulkAdd(BENCHMARKS)
      await db.settings.put(defaultSettings())
      await db.bodyWeights.add({ date: today, kg: defaultSettings().profile.weightKg })
    } else {
      // v2: ya no hay curl femoral tumbado (el sentado lo sustituye).
      if (settings.seedVersion < 2) await db.equipment.delete('curl_femoral_tumbado' as EquipmentId)
      await db.settings.update('main', { seedVersion: SEED_VERSION })
    }
  })

  return settings ? 'actualizada' : 'creada'
}
