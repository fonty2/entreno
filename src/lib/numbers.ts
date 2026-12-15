import { formatNumber } from '../domain/units'

/** Lee un número escrito con coma o punto. Vacío o inválido → null. */
export function parseNum(s: string): number | null {
  const n = Number.parseFloat(s.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

/** Número en formato español para un campo de texto (sin separador de miles). */
export function numToField(n: number | null | undefined): string {
  return n == null ? '' : formatNumber(n).replace(/\./g, '')
}
