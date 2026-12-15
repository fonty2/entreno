import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import type { EquipmentItem, Exercise, ExerciseState, ProgramTemplate, Settings } from '../domain/types'

export interface AppData {
  settings: Settings
  program: ProgramTemplate
  exercises: Map<string, Exercise>
  states: Map<string, ExerciseState>
  equipment: EquipmentItem[]
}

/** Datos base de la app, reactivos: cualquier cambio en la base de datos refresca la pantalla. */
export function useAppData(): AppData | undefined {
  return useLiveQuery(async () => {
    const settings = await db.settings.get('main')
    if (!settings) return undefined
    const program = await db.programs.get(settings.programId)
    if (!program) return undefined
    const [exercises, states, equipment] = await Promise.all([
      db.exercises.toArray(),
      db.exerciseStates.toArray(),
      db.equipment.toArray(),
    ])
    return {
      settings,
      program,
      exercises: new Map(exercises.map((e) => [e.id, e])),
      states: new Map(states.map((s) => [s.exerciseId, s])),
      equipment,
    }
  })
}
