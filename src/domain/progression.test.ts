import { describe, expect, it } from 'vitest'
import { EXERCISES } from '../data/exercises'
import { PROGRAM } from '../data/program'
import { DEFAULT_EFFORT_SCALE } from './effort'
import { blockForWeek } from './program'
import { layoffAdjustment, planMode, progress, scaleWeight, shiftWeight, type ProgressionInput } from './progression'
import { planSlot } from './sessionPlan'
import type { EffortLevelId, ExerciseState, PlannedExercise, SessionTemplateId, SetLog } from './types'
import { displayWeight } from './units'

const scale = DEFAULT_EFFORT_SCALE
const ex = (id: string) => EXERCISES.find((e) => e.id === id)!
const state = (exerciseId: string, extra: Partial<ExerciseState> = {}): ExerciseState => ({
  exerciseId,
  nextWeightKg: null,
  failStreak: 0,
  displayUnit: 'kg',
  lastDate: '2026-12-10',
  ...extra,
})

/** Plan del ejercicio tal y como lo prepara la app para esa sesión y semana. */
function plan(templateId: SessionTemplateId, exerciseId: string, st: ExerciseState, week = 1, today = '2026-12-16'): PlannedExercise {
  const template = PROGRAM.sessions.find((s) => s.id === templateId)!
  const idx = template.slots.findIndex((s) => s.exerciseId === exerciseId)
  return planSlot(template.slots[idx], idx, blockForWeek(PROGRAM, week), ex(exerciseId), st, scale, today)
}

/** Series: [peso, reps, color] (o asistencia, en asistidos). */
function sets(planned: PlannedExercise, rows: [number | undefined, number, EffortLevelId][], assisted = false): SetLog[] {
  return rows.map(([w, reps, level], i) => ({
    sessionId: 1,
    exerciseId: planned.exerciseId,
    slotIndex: planned.slotIndex,
    setIndex: i,
    kind: 'efectiva',
    ...(assisted ? { assistanceKg: w } : { weightKg: w }),
    reps,
    level,
  }))
}

function run(templateId: SessionTemplateId, exerciseId: string, st: ExerciseState, rows: [number | undefined, number, EffortLevelId][], week = 1) {
  const planned = plan(templateId, exerciseId, st, week)
  const input: ProgressionInput = {
    exercise: ex(exerciseId),
    planned,
    sets: sets(planned, rows, ex(exerciseId).loadType === 'asistido'),
    state: st,
    block: blockForWeek(PROGRAM, week),
    scale,
    date: '2026-12-16',
  }
  return progress(input)
}

describe('principales (reentrada 3×8, objetivo Controlado)', () => {
  const squat = state('sentadilla', { nextWeightKg: 60 })

  it('todo en Controlado → sube 5 kg (pierna)', () => {
    const r = run('PA', 'sentadilla', squat, [[60, 8, 2], [60, 8, 2], [60, 8, 2]])
    expect(r.decision).toMatchObject({ action: 'sube', fromKg: 60, toKg: 65 })
    expect(r.patch).toMatchObject({ nextWeightKg: 65, failStreak: 0, weightBlockId: 'reentrada', lastDate: '2026-12-16' })
  })

  it('más fácil de lo previsto en reentrada → subida doble', () => {
    const r = run('PA', 'sentadilla', squat, [[60, 8, 1], [60, 8, 1], [60, 8, 2]])
    expect(r.decision).toMatchObject({ action: 'sube', toKg: 65 })
    const easy = run('PA', 'sentadilla', squat, [[60, 8, 1], [60, 8, 1], [60, 8, 1]])
    expect(easy.decision).toMatchObject({ action: 'sube', toKg: 70 })
  })

  it('torso sube 2,5 kg', () => {
    const r = run('TA', 'press_banca', state('press_banca', { nextWeightKg: 45 }), [[45, 8, 2], [45, 8, 2], [45, 8, 2]])
    expect(r.decision).toMatchObject({ action: 'sube', toKg: 47.5 })
  })

  it('un color peor que el objetivo → repite', () => {
    const r = run('PA', 'sentadilla', squat, [[60, 8, 2], [60, 8, 2], [60, 8, 3]])
    expect(r.decision).toMatchObject({ action: 'repite', toKg: 60 })
    expect(r.patch.failStreak).toBe(0)
  })

  it('Al límite con objetivo Controlado → baja 5 %', () => {
    const r = run('PA', 'sentadilla', squat, [[60, 8, 2], [60, 8, 3], [60, 8, 4]])
    expect(r.decision).toMatchObject({ action: 'baja', toKg: 57.5 })
    expect(r.patch.failStreak).toBe(1)
  })

  it('reps cortas → baja 5 %; dos veces seguidas → baja 10 % y reinicia la racha', () => {
    const once = run('PA', 'sentadilla', squat, [[60, 8, 3], [60, 8, 3], [60, 6, 5]])
    expect(once.decision).toMatchObject({ action: 'baja', toKg: 57.5 })
    const twice = run('PA', 'sentadilla', { ...squat, failStreak: 1 }, [[60, 8, 3], [60, 7, 4], [60, 6, 5]])
    expect(twice.decision).toMatchObject({ action: 'baja', toKg: 55 })
    expect(twice.patch.failStreak).toBe(0)
    expect(twice.decision?.reason).toMatch(/segunda vez/)
  })

  it('si faltan series, repite', () => {
    const r = run('PA', 'sentadilla', squat, [[60, 8, 2], [60, 8, 2]])
    expect(r.decision).toMatchObject({ action: 'repite', toKg: 60 })
  })

  it('decide con el peso que usaste, no con el sugerido', () => {
    const r = run('PA', 'sentadilla', squat, [[62.5, 8, 2], [62.5, 8, 2], [62.5, 8, 2]])
    expect(r.decision).toMatchObject({ action: 'sube', fromKg: 62.5, toKg: 67.5 })
  })

  it('actualiza el 1RM de entrenamiento con más peso a la última sesión', () => {
    const r = run('PA', 'sentadilla', { ...squat, e1rmKg: 80 }, [[60, 8, 2], [60, 8, 2], [60, 8, 2]])
    const best = 60 * (1 + 11 / 30)
    expect(r.patch.e1rmKg).toBeCloseTo(0.6 * best + 0.4 * 80, 0)
  })
})

describe('principales en otros bloques', () => {
  it('fuerza (top + back-off): manda la serie top', () => {
    const st = state('sentadilla', { nextWeightKg: 100, weightBlockId: 'fuerza' })
    const planned = plan('PA', 'sentadilla', st, 9)
    expect(planned.sets.map((s) => s.weightKg)).toEqual([100, 90, 90, 90])
    const r = run('PA', 'sentadilla', st, [[100, 5, 3], [90, 5, 2], [90, 5, 2], [90, 5, 3]], 9)
    expect(r.decision).toMatchObject({ action: 'sube', toKg: 105 })
    const bad = run('PA', 'sentadilla', st, [[100, 5, 3], [90, 5, 3], [90, 4, 5], [90, 3, 5]], 9)
    expect(bad.decision?.action).toBe('baja')
  })

  it('descarga: no cambia el peso de referencia ni el 1RM', () => {
    const st = state('sentadilla', { nextWeightKg: 80, e1rmKg: 100 })
    const planned = plan('PA', 'sentadilla', st, 8)
    expect(planned.sets[0].weightKg).toBe(72.5)
    const r = run('PA', 'sentadilla', st, [[72.5, 6, 1], [72.5, 6, 1]], 8)
    expect(r.decision?.action).toBe('mantiene')
    expect(r.patch.nextWeightKg).toBeUndefined()
    expect(r.patch.e1rmKg).toBeUndefined()
  })

  it('al cambiar de bloque, el peso sale del 1RM estimado', () => {
    const st = state('sentadilla', { nextWeightKg: 75, e1rmKg: 90, weightBlockId: 'reentrada' })
    const planned = plan('PA', 'sentadilla', st, 4) // volumen 4×6 · En su punto
    expect(planned.sets).toHaveLength(4)
    expect(planned.sets[0].weightKg).toBe(70) // 90 / (1 + 8/30) = 71 → 70
    expect(planned.adjustNote).toMatch(/Bloque nuevo/)
    // Mismo bloque: se respeta el peso guardado.
    expect(plan('PA', 'sentadilla', { ...st, weightBlockId: 'volumen' }, 4).sets[0].weightKg).toBe(75)
  })

  it('semana de test: 85 % del 1RM estimado; el 1RM nuevo se toma tal cual', () => {
    const st = state('sentadilla', { nextWeightKg: 110, e1rmKg: 130 })
    const planned = plan('PA', 'sentadilla', st, 18)
    expect(planned.sets[0].weightKg).toBe(110) // 130 × 0,85 = 110,5 → 110
    const r = run('PA', 'sentadilla', st, [[110, 8, 5]], 18)
    expect(r.decision?.action).toBe('mantiene')
    expect(r.patch.e1rmKg).toBeCloseTo(110 * (1 + 8 / 30), 0)
  })
})

describe('accesorios: doble progresión', () => {
  const curl = state('curl_femoral_sentado', { nextWeightKg: 35 }) // 3×10–15 · En su punto

  it('todas al máximo sin pasar de En su punto → sube un salto y vuelve al mínimo', () => {
    const r = run('PA', 'curl_femoral_sentado', curl, [[35, 15, 2], [35, 15, 3], [35, 15, 3]])
    expect(r.decision).toMatchObject({ action: 'sube', toKg: 37.5, nextReps: 10 })
  })

  it('sin llegar al máximo → repite e intenta una rep más', () => {
    const r = run('PA', 'curl_femoral_sentado', curl, [[35, 13, 3], [35, 12, 3], [35, 12, 4]])
    expect(r.decision).toMatchObject({ action: 'repite', toKg: 35, nextReps: 13 })
    expect(plan('PA', 'curl_femoral_sentado', { ...curl, nextReps: 13 }).sets[0].reps).toBe(13)
  })

  it('por debajo del mínimo dos veces seguidas → baja 10 %', () => {
    const r1 = run('PA', 'curl_femoral_sentado', curl, [[35, 10, 4], [35, 9, 5], [35, 8, 5]])
    expect(r1.decision).toMatchObject({ action: 'repite', nextReps: 10 })
    expect(r1.patch.failStreak).toBe(1)
    const r2 = run('PA', 'curl_femoral_sentado', { ...curl, failStreak: 1 }, [[35, 10, 4], [35, 9, 5], [35, 8, 5]])
    expect(r2.decision).toMatchObject({ action: 'baja', toKg: 32.5 })
  })

  it('tope de la máquina (curl sentado, 40 kg): nunca propone más', () => {
    const near = state('curl_femoral_sentado', { nextWeightKg: 37.5 })
    const r1 = run('PA', 'curl_femoral_sentado', near, [[37.5, 15, 1], [37.5, 15, 1], [37.5, 15, 1]])
    expect(r1.decision?.toKg).toBe(40) // la subida doble (42,5) se queda en 40
    expect(r1.decision?.reason).toMatch(/Tope de la máquina/)

    const atMax = state('curl_femoral_sentado', { nextWeightKg: 40 })
    const r2 = run('PA', 'curl_femoral_sentado', atMax, [[40, 15, 3], [40, 15, 3], [40, 15, 3]])
    expect(r2.decision).toMatchObject({ action: 'mantiene', toKg: 40, nextReps: 15 })
    expect(r2.decision?.reason).toMatch(/una pierna/)

    // En el tope sin llegar al máximo de reps: sigue la doble progresión normal.
    const r3 = run('PA', 'curl_femoral_sentado', atMax, [[40, 12, 3], [40, 11, 3], [40, 11, 3]])
    expect(r3.decision).toMatchObject({ action: 'repite', toKg: 40, nextReps: 12 })
  })

  it('máquina en libras: sube de 5 en 5 lb', () => {
    const jalon = state('jalon_prono', { nextWeightKg: 35, displayUnit: 'lb' }) // 35 kg ≈ 77 lb → 75 lb
    const r = run('TA', 'jalon_prono', jalon, [[34.019, 12, 3], [34.019, 12, 3], [34.019, 12, 2]])
    expect(r.decision?.action).toBe('sube')
    expect(displayWeight(r.decision!.toKg!, 'lb', ex('jalon_prono').step)).toBe(80)
  })

  it('calibrando y muy fácil → sube rápido', () => {
    const r = run('TB', 'remo_polea', state('remo_polea', { lastDate: undefined }), [[40, 12, 1], [40, 12, 1], [40, 12, 1]])
    expect(r.decision?.action).toBe('sube')
    expect(r.decision!.toKg!).toBeGreaterThanOrEqual(45)
  })
})

describe('asistidos y peso corporal', () => {
  it('fondos: todas al máximo → quita asistencia; menos del mínimo → añade', () => {
    const st = state('fondos_asistidos', { nextAssistanceKg: 30 }) // 3×6–10
    const up = run('TB', 'fondos_asistidos', st, [[30, 10, 3], [30, 10, 3], [30, 10, 3]])
    expect(up.decision).toMatchObject({ action: 'sube', assisted: true, toKg: 27.5, nextReps: 6 })
    expect(up.patch.nextAssistanceKg).toBe(27.5)
    const down = run('TB', 'fondos_asistidos', st, [[30, 6, 4], [30, 5, 5], [30, 4, 5]])
    expect(down.decision).toMatchObject({ action: 'baja', toKg: 32.5 })
  })

  it('dominadas 2×máx: con 8 en las dos se quita asistencia', () => {
    const st = state('dominadas_asistidas', { nextAssistanceKg: 2.5 })
    const r = run('TB', 'dominadas_asistidas', st, [[2.5, 8, 3], [2.5, 9, 3]])
    expect(r.decision).toMatchObject({ action: 'sube', toKg: 0 })
    expect(r.decision?.reason).toMatch(/sin asistencia/)
    expect(run('TB', 'dominadas_asistidas', st, [[2.5, 6, 3], [2.5, 5, 4]]).decision?.action).toBe('repite')
  })

  it('peso corporal: progresa por reps y propone variante al llegar al máximo', () => {
    const st = state('rueda_abdominal') // 3×máx (6–10)
    expect(run('PA', 'rueda_abdominal', st, [[undefined, 7, 3], [undefined, 6, 3], [undefined, 8, 3]]).decision).toMatchObject({ action: 'repite', nextReps: 7 })
    const top = run('PA', 'rueda_abdominal', st, [[undefined, 10, 3], [undefined, 10, 3], [undefined, 11, 3]])
    expect(top.decision?.action).toBe('sube')
    expect(top.decision?.reason).toMatch(/variante/)
  })
})

describe('otros', () => {
  it('prehabilitación: no sube sola', () => {
    const r = run('TA', 'extension_muneca_excentrica', state('extension_muneca_excentrica', { nextWeightKg: 3 }), [[3, 15, 1], [3, 15, 1]])
    expect(r.decision).toMatchObject({ action: 'mantiene', toKg: 3 })
  })

  it('cardio: sin decisión, solo la fecha', () => {
    const planned = plan('PA', 'bici', state('bici'))
    const r = progress({ exercise: ex('bici'), planned, sets: [{ sessionId: 1, exerciseId: 'bici', slotIndex: 0, setIndex: 0, kind: 'efectiva', seconds: 300 }], state: state('bici'), scale, date: '2026-12-16' })
    expect(r.decision).toBeUndefined()
    expect(r.patch).toEqual({ lastDate: '2026-12-16' })
  })

  it('días sin entrenar el ejercicio: −5 % a partir de 11 días, −10 % a partir de 22', () => {
    expect(layoffAdjustment('2026-12-01', '2026-12-11')).toBeUndefined()
    expect(layoffAdjustment('2026-12-01', '2026-12-12')).toEqual({ factor: 0.95, days: 11 })
    expect(layoffAdjustment('2026-12-01', '2026-12-23')).toEqual({ factor: 0.9, days: 22 })
    const p = plan('PA', 'sentadilla', state('sentadilla', { nextWeightKg: 60, lastDate: '2026-12-01' }), 1, '2026-12-16')
    expect(p.sets[0].weightKg).toBe(57.5)
    expect(p.adjustNote).toMatch(/15 días/)
  })

  it('redondeos: siempre al salto de la máquina', () => {
    const sq = ex('sentadilla')
    expect(shiftWeight(60, 2, sq, 'kg')).toBe(65)
    expect(scaleWeight(60, 0.95, sq, 'kg')).toBe(57.5)
    expect(scaleWeight(2.5, 0.95, sq, 'kg')).toBe(0) // si baja, baja al menos un salto
  })

  it('deduce el esquema de sesiones guardadas antes del motor', () => {
    const p = plan('PA', 'curl_femoral_sentado', state('curl_femoral_sentado', { nextWeightKg: 35 }))
    expect(planMode({ ...p, mode: undefined })).toBe('doble_progresion')
    const top = plan('PA', 'sentadilla', state('sentadilla', { nextWeightKg: 100 }), 9)
    expect(planMode({ ...top, mode: undefined })).toBe('top_backoff')
  })
})
