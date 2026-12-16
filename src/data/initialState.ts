import { DEFAULT_EFFORT_SCALE } from '../domain/effort'
import type { Benchmark, Settings } from '../domain/types'
import { KG_PER_LB } from '../domain/units'

/** Sube este número cuando cambie el catálogo o el programa: la app lo actualizará sin borrar tus registros. */
/** 2: curl femoral tumbado → sentado (el gimnasio solo tiene sentado, tope 40 kg). */
export const SEED_VERSION = 2

/**
 * Pesos de la semana 1 (≈60 % de tus antiguos pesos de trabajo), en kg.
 * null = se calibra el primer día. En mancuernas y granjero, el peso es por mano.
 */
export const STARTING_WEIGHTS_KG: Record<string, number | null> = {
  sentadilla: 60,
  peso_muerto: 70,
  press_banca: 45,
  press_militar: 25,
  remo_barra: 40,
  peso_muerto_rumano: 60,
  sentadilla_pausa: 50,
  press_inclinado: 35,
  press_inclinado_mancuernas: 12.5,
  press_banca_mancuernas: 12.5,
  press_hombro_mancuernas: 10,
  jalon_prono: 35,
  jalon_neutro: 35,
  prensa: 70,
  curl_femoral_sentado: 30,
  extension_cuadriceps: 35,
  zancadas_mancuernas: 10,
  elevaciones_laterales: 4,
  triceps_polea_cuerda: 17.5,
  triceps_polea_barra: 17.5,
  curl_predicador_ez: 5,
  curl_martillo: 10,
  paseo_granjero: 20,
  sentadilla_goblet: 16,
  remo_mancuerna: 20,
  swing_kettlebell: 16,
  swing_mancuerna: 15,
  extension_muneca_excentrica: 3,
  rotaciones_antebrazo: 3,
  face_pull: null,
  remo_polea: null,
  remo_pecho_apoyado: null,
  peso_muerto_rumano_mancuernas: null,
  empuje_trineo: null,
  pallof_press: null,
}

/** Asistencia inicial de los ejercicios asistidos (null = calibrar). */
export const STARTING_ASSISTANCE_KG: Record<string, number | null> = {
  dominadas_asistidas: null,
  fondos_asistidos: null,
}

export const LOAD_NOTES: Record<string, string> = {
  curl_predicador_ez: 'Peso = discos añadidos a la barra EZ (sin contar la barra).',
}

const lb = (v: number) => Math.round(v * KG_PER_LB * 10) / 10

/** Tus mejores marcas de la hoja (punto a recuperar) y los objetivos del ciclo 1. */
export const BENCHMARKS: Benchmark[] = [
  { exerciseId: 'sentadilla', source: 'hoja', label: 'Hoja 3', weightKg: 100, reps: 4, level: 3 },
  { exerciseId: 'peso_muerto', source: 'hoja', label: 'Hoja 3', weightKg: 100, reps: 6, level: 3 },
  { exerciseId: 'press_banca', source: 'hoja', label: 'Hoja 2', weightKg: 65, reps: 4 },
  { exerciseId: 'press_militar', source: 'hoja', label: 'Hoja 3', weightKg: 40, reps: 4, level: 2 },
  { exerciseId: 'remo_barra', source: 'hoja', label: 'Hoja 3', weightKg: 70, reps: 4, level: 2 },
  { exerciseId: 'peso_muerto_rumano', source: 'hoja', label: 'Hoja 3', weightKg: 90, reps: 6, level: 2 },
  { exerciseId: 'press_inclinado', source: 'hoja', label: 'Hoja 3', weightKg: 50, reps: 10, level: 2 },
  { exerciseId: 'press_banca_mancuernas', source: 'hoja', label: 'Hoja 3', weightKg: 22.5, reps: 6, level: 3 },
  { exerciseId: 'jalon_prono', source: 'hoja', label: 'Hoja 3 (110 lb)', weightKg: lb(110), reps: 10, level: 2 },

  { exerciseId: 'sentadilla', source: 'objetivo', label: 'Objetivo ciclo 1 (1RM)', weightKg: 125, reps: 1 },
  { exerciseId: 'peso_muerto', source: 'objetivo', label: 'Objetivo ciclo 1 (1RM)', weightKg: 137.5, reps: 1 },
  { exerciseId: 'press_banca', source: 'objetivo', label: 'Objetivo ciclo 1 (1RM)', weightKg: 82.5, reps: 1 },
  { exerciseId: 'press_militar', source: 'objetivo', label: 'Objetivo ciclo 1 (1RM)', weightKg: 52.5, reps: 1 },
  { exerciseId: 'remo_barra', source: 'objetivo', label: 'Objetivo ciclo 1', weightKg: 85, reps: 5 },
]

export function defaultSettings(): Settings {
  return {
    id: 'main',
    seedVersion: SEED_VERSION,
    profile: {
      age: 35,
      weightKg: 110,
      targetWeightKg: 90,
      monthsOff: 12,
      injuries: ['Epicondilitis codo derecho (sin molestias ahora)'],
      sessionMinutes: [75, 90],
    },
    defaultUnit: 'kg',
    programId: 'ciclo-1',
    rotationIndex: 0,
    effortScale: DEFAULT_EFFORT_SCALE,
  }
}
