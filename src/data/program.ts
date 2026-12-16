import type { EffortLevelId, ProgramTemplate, SessionSlot, SetScheme } from '../domain/types'

// Atajos para escribir el programa de forma legible.
const principal = (exerciseId: string): SessionSlot => ({ exerciseId, scheme: { mode: 'segun_bloque' }, restSec: 180 })
const fijo = (sets: number, reps: number, target: EffortLevelId): SetScheme => ({ mode: 'fijo', sets, reps, target })
const rango = (sets: number, repMin: number, repMax: number, target: EffortLevelId = 3): SetScheme => ({ mode: 'doble_progresion', sets, repMin, repMax, target })
const prehab: SessionSlot[] = [
  { exerciseId: 'extension_muneca_excentrica', scheme: fijo(2, 15, 1), restSec: 30, note: 'Prehabilitación del codo' },
  { exerciseId: 'rotaciones_antebrazo', scheme: fijo(2, 15, 1), restSec: 30, note: 'Prehabilitación del codo' },
]

/** Ciclo 1 (18 semanas) del planning, sección 3. */
export const PROGRAM: ProgramTemplate = {
  id: 'ciclo-1',
  name: 'Ciclo 1: recuperar y superar',
  totalWeeks: 18,
  rotation: ['PA', 'TA', 'F', 'PB', 'TB'],
  sessions: [
    {
      id: 'PA',
      name: 'Pierna A',
      focus: 'Sentadilla',
      durationMin: [75, 85],
      slots: [
        { exerciseId: 'bici', scheme: { mode: 'continuo', minutes: 5, zone: 'z2' }, note: 'Calentamiento (o remo) + movilidad de cadera y tobillo' },
        principal('sentadilla'),
        { exerciseId: 'peso_muerto_rumano', scheme: fijo(3, 8, 3), restSec: 150 },
        { exerciseId: 'prensa', scheme: rango(3, 10, 12), restSec: 120 },
        { exerciseId: 'curl_femoral_sentado', scheme: rango(3, 10, 15), restSec: 90 },
        { exerciseId: 'rueda_abdominal', scheme: { mode: 'max_reps', sets: 3, repMin: 6, repMax: 10 }, restSec: 90 },
        { exerciseId: 'bici', scheme: { mode: 'intervalos', rounds: 10, workSec: 30, restSec: 30, extraMin: 2 }, note: 'Finisher: 30" fuerte / 30" suave (o remo) + 2\' suaves' },
      ],
    },
    {
      id: 'TA',
      name: 'Torso A',
      focus: 'Press banca',
      durationMin: [75, 85],
      slots: [
        ...prehab,
        principal('press_banca'),
        { exerciseId: 'remo_barra', scheme: rango(4, 6, 8), restSec: 150 },
        { exerciseId: 'press_inclinado', scheme: rango(3, 8, 10), restSec: 120 },
        { exerciseId: 'jalon_prono', scheme: rango(3, 8, 12), restSec: 90 },
        { exerciseId: 'elevaciones_laterales', scheme: rango(3, 12, 15), restSec: 60 },
        { exerciseId: 'triceps_polea_cuerda', scheme: rango(3, 10, 12), restSec: 60 },
        { exerciseId: 'curl_predicador_ez', scheme: rango(3, 10, 12), restSec: 60 },
        { exerciseId: 'remo_ergometro', scheme: { mode: 'continuo', minutes: 12, zone: 'z2' }, note: 'Cardio zona 2 (o bici)' },
      ],
    },
    {
      id: 'F',
      name: 'Funcional + cardio',
      focus: 'Acondicionamiento',
      durationMin: [60, 75],
      optional: true,
      slots: [
        { exerciseId: 'bici', scheme: { mode: 'continuo', minutes: 5, zone: 'z2' }, note: 'Calentamiento' },
        { exerciseId: 'swing_kettlebell', scheme: fijo(5, 10, 2), restSec: 60 },
        { exerciseId: 'salto_cajon', scheme: fijo(4, 3, 1), restSec: 60 },
        {
          exerciseId: 'sentadilla_goblet',
          scheme: { mode: 'circuito', minutes: 20, format: 'AMRAP', exerciseIds: ['sentadilla_goblet', 'flexiones', 'remo_mancuerna', 'zancadas_mancuernas', 'empuje_trineo', 'burpees'] },
          note: 'Circuito: tantas rondas como puedas en 20\'',
        },
        { exerciseId: 'remo_ergometro', scheme: { mode: 'continuo', minutes: 20, zone: 'z2' }, note: 'Zona 2: que puedas hablar' },
        { exerciseId: 'bici', scheme: { mode: 'continuo', minutes: 15, zone: 'z2' }, note: 'Zona 2' },
        { exerciseId: 'plancha', scheme: { mode: 'tiempo', sets: 3, seconds: 45 }, restSec: 45 },
        { exerciseId: 'pallof_press', scheme: fijo(3, 10, 2), restSec: 45, note: 'Por lado' },
        { exerciseId: 'dead_bug', scheme: fijo(3, 10, 2), restSec: 45, note: 'Por lado' },
      ],
    },
    {
      id: 'PB',
      name: 'Pierna B',
      focus: 'Peso muerto',
      durationMin: [75, 85],
      slots: [
        { exerciseId: 'remo_ergometro', scheme: { mode: 'continuo', minutes: 5, zone: 'z2' }, note: 'Calentamiento + movilidad' },
        principal('peso_muerto'),
        { exerciseId: 'sentadilla_pausa', scheme: fijo(3, 5, 2), restSec: 150, note: 'Ligera: segundo estímulo de sentadilla' },
        { exerciseId: 'zancadas_mancuernas', scheme: fijo(3, 10, 3), restSec: 90, note: 'Por pierna' },
        { exerciseId: 'extension_cuadriceps', scheme: rango(3, 12, 15), restSec: 60 },
        { exerciseId: 'elevaciones_piernas_colgado', scheme: { mode: 'max_reps', sets: 3, repMin: 8, repMax: 12 }, restSec: 60, note: 'Si molesta el agarre: en paralelas' },
        { exerciseId: 'empuje_trineo', scheme: { mode: 'distancia', sets: 4, meters: 20 }, restSec: 90, note: 'O paseo del granjero 3×30 m si el codo va bien' },
        { exerciseId: 'remo_ergometro', scheme: { mode: 'continuo', minutes: 12, zone: 'sostenido' }, note: 'Finisher: ritmo sostenido (o intervalos en bici)' },
      ],
    },
    {
      id: 'TB',
      name: 'Torso B',
      focus: 'Press militar',
      durationMin: [75, 85],
      slots: [
        ...prehab,
        principal('press_militar'),
        { exerciseId: 'jalon_neutro', scheme: rango(4, 8, 10), restSec: 90 },
        { exerciseId: 'dominadas_asistidas', scheme: { mode: 'max_reps', sets: 2 }, restSec: 120, note: 'Objetivo: llegar a dominadas estrictas' },
        { exerciseId: 'press_banca_mancuernas', scheme: rango(3, 8, 10), restSec: 120 },
        { exerciseId: 'remo_polea', scheme: rango(3, 10, 12), restSec: 90 },
        { exerciseId: 'fondos_asistidos', scheme: rango(3, 6, 10), restSec: 90 },
        { exerciseId: 'curl_martillo', scheme: rango(3, 10, 12), restSec: 60 },
        { exerciseId: 'face_pull', scheme: rango(3, 12, 15, 2), restSec: 60 },
        { exerciseId: 'bici', scheme: { mode: 'continuo', minutes: 12, zone: 'z2' }, note: 'Cardio zona 2' },
      ],
    },
  ],
  blocks: [
    {
      id: 'reentrada',
      name: 'Reentrada',
      weeks: [1, 3],
      mainScheme: fijo(3, 8, 2),
      mainOverrides: { peso_muerto: fijo(3, 6, 2) },
      description: 'Volver a coger técnica y tolerancia. Subidas rápidas mientras salga fácil.',
    },
    { id: 'volumen', name: 'Volumen', weeks: [4, 7], mainScheme: fijo(4, 6, 3), description: 'Más trabajo útil en la zona "En su punto".' },
    { id: 'descarga-1', name: 'Descarga', weeks: [8, 8], mainScheme: fijo(2, 6, 1), deload: true, description: '60 % del volumen y −10 % de peso. Recuperar para seguir subiendo.' },
    { id: 'fuerza', name: 'Fuerza', weeks: [9, 12], mainScheme: { mode: 'top_backoff', topReps: 5, backoffSets: 3, backoffReps: 5, backoffPct: 10, target: 3 }, description: 'Serie top de 5 y tres series al −10 %.' },
    { id: 'descarga-2', name: 'Descarga', weeks: [13, 13], mainScheme: fijo(2, 5, 1), deload: true, description: 'Semana suave antes de intensificar.' },
    { id: 'intensificacion', name: 'Intensificación', weeks: [14, 17], mainScheme: { mode: 'top_backoff', topReps: 3, backoffSets: 3, backoffReps: 3, backoffPct: 10, target: 3 }, description: 'Serie top de 3 y tres series al −10 %. Pesos cerca de tus marcas.' },
    { id: 'test', name: 'Test', weeks: [18, 18], mainScheme: { mode: 'test', description: 'Test de 1RM o AMRAP al 85 %: ¡a batir tus antiguas marcas!' }, description: 'Semana de récords. Después, ciclo nuevo con los 1RM actualizados.' },
  ],
}
