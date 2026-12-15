import { describe, expect, it } from 'vitest'
import { EXERCISES } from '../data/exercises'
import { STARTING_WEIGHTS_KG } from '../data/initialState'
import { PROGRAM } from '../data/program'
import { DEFAULT_EFFORT_SCALE } from './effort'
import { blockForWeek } from './program'
import { buildSessionPlan, setE1RM } from './sessionPlan'
import type { ExerciseState, SessionTemplateId } from './types'

const exercises = new Map(EXERCISES.map((e) => [e.id, e]))
const states = new Map<string, ExerciseState>(
  EXERCISES.map((e) => [e.id, { exerciseId: e.id, nextWeightKg: STARTING_WEIGHTS_KG[e.id] ?? null, failStreak: 0, displayUnit: 'kg' }]),
)
const session = (id: SessionTemplateId) => PROGRAM.sessions.find((s) => s.id === id)!
const plan = (id: SessionTemplateId, week: number) => buildSessionPlan(session(id), blockForWeek(PROGRAM, week), exercises, states, DEFAULT_EFFORT_SCALE)

describe('plan de la sesión', () => {
  it('reentrada: sentadilla 3×8 a 60 kg, nivel Controlado', () => {
    const squat = plan('PA', 1).find((p) => p.exerciseId === 'sentadilla')!
    expect(squat.input).toBe('peso_reps')
    expect(squat.restSec).toBe(180)
    expect(squat.sets).toHaveLength(3)
    expect(squat.sets.every((s) => s.reps === 8 && s.weightKg === 60 && s.target === 2)).toBe(true)
  })

  it('peso muerto usa la excepción 3×6 de la reentrada', () => {
    const dl = plan('PB', 2).find((p) => p.exerciseId === 'peso_muerto')!
    expect(dl.sets.map((s) => s.reps)).toEqual([6, 6, 6])
  })

  it('descarga: principales al 90 % redondeado al salto de la barra', () => {
    const squat = plan('PA', 8).find((p) => p.exerciseId === 'sentadilla')!
    expect(squat.sets).toHaveLength(2)
    expect(squat.sets[0].weightKg).toBe(55) // 60 × 0,9 = 54 → 55
  })

  it('fuerza: serie top + back-off al −10 %', () => {
    const bench = plan('TA', 10).find((p) => p.exerciseId === 'press_banca')!
    expect(bench.sets.map((s) => s.tag)).toEqual(['top', 'backoff', 'backoff', 'backoff'])
    expect(bench.sets[0].weightKg).toBe(45)
    expect(bench.sets[1].weightKg).toBe(40) // 40,5 → 40
  })

  it('doble progresión precarga el mínimo del rango', () => {
    const press = plan('PA', 1).find((p) => p.exerciseId === 'prensa')!
    expect(press.sets[0]).toMatchObject({ reps: 10, repRange: [10, 12], weightKg: 70 })
  })

  it('sin peso de inicio → calibrar (null)', () => {
    const facePull = plan('TB', 1).find((p) => p.exerciseId === 'face_pull')!
    expect(facePull.sets[0].weightKg).toBeNull()
  })

  it('distingue los dos bloques de bici de Pierna A por su posición', () => {
    const bikes = plan('PA', 1).filter((p) => p.exerciseId === 'bici')
    expect(bikes.map((b) => b.input)).toEqual(['cardio', 'rondas'])
    expect(new Set(bikes.map((b) => b.slotIndex)).size).toBe(2)
  })

  it('cada tipo de ejercicio tiene su forma de apuntarse', () => {
    const f = plan('F', 1)
    expect(f.find((p) => p.exerciseId === 'plancha')!.input).toBe('tiempo')
    expect(f.find((p) => p.exerciseId === 'salto_cajon')!.input).toBe('reps')
    expect(f.find((p) => p.input === 'rondas' && p.exerciseId === 'sentadilla_goblet')).toBeDefined()
    const pb = plan('PB', 1)
    expect(pb.find((p) => p.exerciseId === 'empuje_trineo')!.input).toBe('distancia')
  })

  it('todas las sesiones y semanas generan series', () => {
    for (let week = 1; week <= PROGRAM.totalWeeks; week++) {
      for (const s of PROGRAM.sessions) {
        for (const p of plan(s.id, week)) expect(p.sets.length).toBeGreaterThan(0)
      }
    }
  })
})

describe('1RM de una serie registrada', () => {
  it('usa el RIR del color', () => {
    expect(setE1RM({ sessionId: 1, exerciseId: 'x', setIndex: 0, kind: 'efectiva', weightKg: 100, reps: 4, level: 3 }, DEFAULT_EFFORT_SCALE)).toBeCloseTo(120)
  })
  it('sin color no estima', () => {
    expect(setE1RM({ sessionId: 1, exerciseId: 'x', setIndex: 0, kind: 'efectiva', weightKg: 100, reps: 4 }, DEFAULT_EFFORT_SCALE)).toBe(0)
  })
})
