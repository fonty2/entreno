import Dexie, { type EntityTable } from 'dexie'
import type {
  Benchmark,
  BodyWeightLog,
  EquipmentItem,
  Exercise,
  ExerciseState,
  ProgramTemplate,
  SessionLog,
  SetLog,
  Settings,
} from '../domain/types'

/** Base de datos local (IndexedDB) del móvil. Todo funciona sin conexión. */
export class EntrenoDB extends Dexie {
  exercises!: EntityTable<Exercise, 'id'>
  equipment!: EntityTable<EquipmentItem, 'id'>
  programs!: EntityTable<ProgramTemplate, 'id'>
  exerciseStates!: EntityTable<ExerciseState, 'exerciseId'>
  sessions!: EntityTable<SessionLog, 'id'>
  sets!: EntityTable<SetLog, 'id'>
  bodyWeights!: EntityTable<BodyWeightLog, 'id'>
  benchmarks!: EntityTable<Benchmark, 'id'>
  settings!: EntityTable<Settings, 'id'>

  constructor(name = 'entreno') {
    super(name)
    this.version(1).stores({
      exercises: 'id, role, pattern',
      equipment: 'id, status',
      programs: 'id',
      exerciseStates: 'exerciseId',
      sessions: '++id, date, templateId, status',
      sets: '++id, sessionId, exerciseId, [exerciseId+sessionId]',
      bodyWeights: '++id, date',
      benchmarks: '++id, exerciseId, source',
      settings: 'id',
    })
  }
}

export const db = new EntrenoDB()
