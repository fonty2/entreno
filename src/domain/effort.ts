import type { EffortLevel, EffortLevelId } from './types'

/** Escala de esfuerzo por defecto (editable en Ajustes más adelante). */
export const DEFAULT_EFFORT_SCALE: EffortLevel[] = [
  { level: 1, name: 'Fácil', color: '#22c55e', rir: 4, description: 'Podrías haber hecho 4 o más' },
  { level: 2, name: 'Controlado', color: '#facc15', rir: 3, description: 'Cuesta, pero sobran unas 3' },
  { level: 3, name: 'En su punto', color: '#f97316', rir: 2, description: 'Duro y técnica limpia, sobran unas 2' },
  { level: 4, name: 'Al límite', color: '#ef4444', rir: 0.5, description: 'Quedaba 1 o ninguna' },
  { level: 5, name: 'Fallo', color: '#a855f7', rir: 0, description: 'No completaste las reps o necesitaste ayuda' },
]

export function effortLevel(scale: EffortLevel[], id: EffortLevelId): EffortLevel {
  return scale.find((l) => l.level === id) ?? DEFAULT_EFFORT_SCALE[id - 1]
}
