import { describe, expect, it } from 'vitest'
import { EQUIPMENT } from '../data/equipment'
import { EXERCISES } from '../data/exercises'
import { BENCHMARKS, STARTING_ASSISTANCE_KG, STARTING_WEIGHTS_KG } from '../data/initialState'
import { PROGRAM } from '../data/program'
import { DEFAULT_EFFORT_SCALE } from './effort'
import { estimate1RM, weightFor1RM } from './e1rm'
import { blockForWeek, currentWeek, describeScheme, nextSession, resolveScheme } from './program'
import { displayWeight, kgTo, roundToStep, toKg } from './units'

describe('unidades kg/lb', () => {
  it('convierte ida y vuelta sin perder precisión', () => {
    expect(kgTo(toKg(110, 'lb'), 'lb')).toBeCloseTo(110, 6)
    expect(toKg(100, 'kg')).toBe(100)
  })

  it('110 lb son unos 49,9 kg', () => {
    expect(toKg(110, 'lb')).toBeCloseTo(49.9, 1)
  })

  it('redondea al salto de la máquina', () => {
    expect(roundToStep(36.3, 2.5)).toBe(37.5)
    expect(roundToStep(12.4, 2.5)).toBe(12.5)
    expect(displayWeight(35, 'lb', { kg: 2.5, lb: 5 })).toBe(75) // 35 kg ≈ 77,2 lb → 75
    expect(displayWeight(17.5, 'kg', { kg: 2.5, lb: 5 })).toBe(17.5)
  })
})

describe('1RM estimado', () => {
  it('Epley corregido por RIR', () => {
    expect(estimate1RM(100, 4, 2)).toBeCloseTo(120, 6) // tu sentadilla 100×4 en naranja
    expect(estimate1RM(100, 4)).toBeCloseTo(113.33, 1)
  })

  it('limita reps + RIR a 12', () => {
    expect(estimate1RM(50, 15, 3)).toBeCloseTo(70, 6)
  })

  it('la inversa devuelve el peso de partida', () => {
    expect(weightFor1RM(estimate1RM(80, 8, 2), 8, 2)).toBeCloseTo(80, 6)
  })

  it('peso o reps a cero → 0', () => {
    expect(estimate1RM(0, 5)).toBe(0)
    expect(estimate1RM(60, 0)).toBe(0)
  })
})

describe('integridad del programa y del catálogo', () => {
  const ids = new Set(EXERCISES.map((e) => e.id))
  const equipmentIds = new Set(EQUIPMENT.map((e) => e.id))

  it('no hay ejercicios duplicados', () => {
    expect(ids.size).toBe(EXERCISES.length)
  })

  it('todos los ejercicios del programa existen', () => {
    for (const s of PROGRAM.sessions) {
      for (const slot of s.slots) {
        expect(ids.has(slot.exerciseId), `${s.id}: ${slot.exerciseId}`).toBe(true)
        if (slot.scheme.mode === 'circuito') {
          for (const id of slot.scheme.exerciseIds) expect(ids.has(id), `circuito: ${id}`).toBe(true)
        }
      }
    }
  })

  it('las alternativas y el material existen', () => {
    for (const e of EXERCISES) {
      for (const alt of e.alternatives) expect(ids.has(alt), `${e.id} → ${alt}`).toBe(true)
      for (const eq of e.equipment) expect(equipmentIds.has(eq), `${e.id} usa ${eq}`).toBe(true)
    }
  })

  it('pesos iniciales, asistencias y marcas apuntan a ejercicios reales', () => {
    for (const id of Object.keys(STARTING_WEIGHTS_KG)) expect(ids.has(id), id).toBe(true)
    for (const id of Object.keys(STARTING_ASSISTANCE_KG)) expect(ids.has(id), id).toBe(true)
    for (const b of BENCHMARKS) expect(ids.has(b.exerciseId), b.exerciseId).toBe(true)
  })

  it('la rotación usa sesiones existentes', () => {
    for (const id of PROGRAM.rotation) expect(PROGRAM.sessions.some((s) => s.id === id)).toBe(true)
  })

  it('los bloques cubren las 18 semanas sin huecos', () => {
    for (let w = 1; w <= PROGRAM.totalWeeks; w++) {
      const matches = PROGRAM.blocks.filter((b) => w >= b.weeks[0] && w <= b.weeks[1])
      expect(matches.length, `semana ${w}`).toBe(1)
    }
  })
})

describe('lógica del programa', () => {
  it('semana 1 sin fecha de inicio', () => {
    expect(currentWeek(PROGRAM, undefined)).toBe(1)
  })

  it('cuenta semanas desde la fecha de inicio y no pasa de 18', () => {
    expect(currentWeek(PROGRAM, '2026-12-15', new Date('2026-12-21T12:00:00'))).toBe(1)
    expect(currentWeek(PROGRAM, '2026-12-15', new Date('2026-12-22T12:00:00'))).toBe(2)
    expect(currentWeek(PROGRAM, '2026-12-15', new Date('2028-01-01T12:00:00'))).toBe(18)
  })

  it('bloque por semana', () => {
    expect(blockForWeek(PROGRAM, 1).id).toBe('reentrada')
    expect(blockForWeek(PROGRAM, 8).deload).toBe(true)
    expect(blockForWeek(PROGRAM, 18).id).toBe('test')
  })

  it('la rotación da la vuelta', () => {
    expect(nextSession(PROGRAM, 0).id).toBe('PA')
    expect(nextSession(PROGRAM, 5).id).toBe('PA')
    expect(nextSession(PROGRAM, 4).id).toBe('TB')
  })

  it('los principales toman el esquema del bloque, con excepciones', () => {
    const pa = PROGRAM.sessions.find((s) => s.id === 'PA')!
    const pb = PROGRAM.sessions.find((s) => s.id === 'PB')!
    const reentrada = blockForWeek(PROGRAM, 1)
    const squat = resolveScheme(pa.slots.find((s) => s.exerciseId === 'sentadilla')!, reentrada)
    const deadlift = resolveScheme(pb.slots.find((s) => s.exerciseId === 'peso_muerto')!, reentrada)
    expect(describeScheme(squat, DEFAULT_EFFORT_SCALE)).toBe('3×8 · Controlado')
    expect(describeScheme(deadlift, DEFAULT_EFFORT_SCALE)).toBe('3×6 · Controlado')
  })
})
