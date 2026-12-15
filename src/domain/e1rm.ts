/** Máximo de reps + RIR que se cuenta (por encima, la estimación pierde precisión). */
export const MAX_REPS_PLUS_RIR = 12

/**
 * 1RM estimado (Epley corregido por repeticiones en reserva):
 * e1RM = peso × (1 + (reps + RIR) / 30)
 */
export function estimate1RM(weightKg: number, reps: number, rir = 0): number {
  if (weightKg <= 0 || reps <= 0) return 0
  const effective = Math.min(reps + rir, MAX_REPS_PLUS_RIR)
  return weightKg * (1 + effective / 30)
}

/** Inversa: peso para hacer `reps` dejando `rir` en reserva con un 1RM dado. */
export function weightFor1RM(e1rmKg: number, reps: number, rir = 0): number {
  const effective = Math.min(reps + rir, MAX_REPS_PLUS_RIR)
  return e1rmKg / (1 + effective / 30)
}
