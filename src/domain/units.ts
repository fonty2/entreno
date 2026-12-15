import type { Unit } from './types'

export const KG_PER_LB = 0.45359237

/** Convierte kg (unidad interna) a la unidad de visualización. */
export function kgTo(kg: number, unit: Unit): number {
  return unit === 'kg' ? kg : kg / KG_PER_LB
}

/** Convierte un valor introducido en `unit` a kg (unidad interna). */
export function toKg(value: number, unit: Unit): number {
  return unit === 'kg' ? value : value * KG_PER_LB
}

/** Redondea al salto disponible más cercano (p. ej. 2,5 kg o 5 lb). */
export function roundToStep(value: number, step: number): number {
  if (step <= 0) return value
  const rounded = Math.round(value / step) * step
  // Evita restos de coma flotante (p. ej. 12.500000001).
  return Math.round(rounded * 1000) / 1000
}

/** Peso en kg → número listo para mostrar en `unit`, redondeado al salto de la máquina. */
export function displayWeight(kg: number, unit: Unit, step: { kg: number; lb: number }): number {
  return roundToStep(kgTo(kg, unit), step[unit])
}

/** Formato español: 12,5 · 100 · 17,5 */
export function formatNumber(n: number): string {
  return n.toLocaleString('es-ES', { maximumFractionDigits: 2 })
}

export function otherUnit(unit: Unit): Unit {
  return unit === 'kg' ? 'lb' : 'kg'
}
