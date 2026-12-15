// Copia de seguridad: exporta TODOS los datos a un JSON y los restaura.
// En iPhone es la única protección si se borra la app o iOS limpia el almacenamiento.

import type { EntrenoDB } from './db'
import { seedIfNeeded } from './seed'

export const BACKUP_FORMAT = 'entreno-backup'
export const BACKUP_VERSION = 1

const TABLES = ['exercises', 'equipment', 'programs', 'exerciseStates', 'sessions', 'sets', 'bodyWeights', 'benchmarks', 'settings'] as const
type TableName = (typeof TABLES)[number]

export interface Backup {
  format: typeof BACKUP_FORMAT
  version: number
  exportedAt: string
  tables: Record<TableName, unknown[]>
}

export async function exportBackup(db: EntrenoDB, now = new Date()): Promise<Backup> {
  return db.transaction('r', TABLES.map((t) => db.table(t)), async () => {
    const tables = {} as Record<TableName, unknown[]>
    for (const t of TABLES) tables[t] = await db.table(t).toArray()
    return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: now.toISOString(), tables }
  })
}

export interface BackupInfo {
  exportedAt: string
  sessions: number
  sets: number
}

/** Comprueba que el archivo es una copia de esta app. Lanza un error legible si no. */
export function parseBackup(text: string): Backup {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('El archivo no es un JSON válido.')
  }
  const b = data as Partial<Backup>
  if (!b || b.format !== BACKUP_FORMAT || typeof b.version !== 'number' || !b.tables) {
    throw new Error('Este archivo no es una copia de seguridad de Entreno.')
  }
  if (b.version > BACKUP_VERSION) throw new Error('La copia es de una versión más nueva de la app. Actualiza la app primero.')
  for (const t of TABLES) {
    if (!Array.isArray(b.tables[t])) throw new Error(`A la copia le falta la tabla "${t}".`)
  }
  if (b.tables.settings.length === 0) throw new Error('La copia no tiene ajustes: parece incompleta.')
  return b as Backup
}

export function backupInfo(b: Backup): BackupInfo {
  return { exportedAt: b.exportedAt, sessions: b.tables.sessions.length, sets: b.tables.sets.length }
}

/** Sustituye TODOS los datos actuales por los de la copia. */
export async function importBackup(db: EntrenoDB, backup: Backup): Promise<void> {
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      await db.table(t).clear()
      await db.table(t).bulkAdd(backup.tables[t])
    }
  })
  // Si la copia es de una versión anterior del catálogo o del programa, se actualiza sin tocar tus registros.
  await seedIfNeeded(db)
}

export function backupFileName(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `entreno-copia-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`
}
