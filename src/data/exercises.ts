import type { Exercise } from '../domain/types'

// Saltos de peso mínimos por tipo de material.
const BARRA = { kg: 2.5, lb: 5 }
const MANCUERNA = { kg: 2.5, lb: 5 }
const MANCUERNA_LIGERA = { kg: 1, lb: 2.5 }
const MAQUINA = { kg: 2.5, lb: 5 }
const PRENSA = { kg: 5, lb: 10 }
const SIN_CARGA = { kg: 2.5, lb: 5 }

type Base = Pick<Exercise, 'id' | 'name' | 'pattern' | 'role' | 'equipment'> & Partial<Exercise>

function ex(e: Base): Exercise {
  return {
    loadType: 'externo',
    defaultUnit: 'kg',
    step: MAQUINA,
    alternatives: [],
    ...e,
  }
}

export const EXERCISES: Exercise[] = [
  // ── Principales ─────────────────────────────────────────────
  ex({ id: 'sentadilla', name: 'Sentadilla trasera', pattern: 'sentadilla', role: 'principal', equipment: ['barra', 'rack'], step: BARRA, needsSafety: true, alternatives: ['prensa', 'sentadilla_goblet'] }),
  ex({ id: 'peso_muerto', name: 'Peso muerto convencional', pattern: 'bisagra', role: 'principal', equipment: ['barra', 'tarima'], step: BARRA, useStraps: true, alternatives: ['peso_muerto_rumano'], notes: 'Correas solo cuando el agarre limite. Agarre siempre sin dolor de codo.' }),
  ex({ id: 'press_banca', name: 'Press banca con barra', pattern: 'empuje_horizontal', role: 'principal', equipment: ['barra', 'rack', 'banco'], step: BARRA, needsSafety: true, alternatives: ['press_banca_mancuernas'], notes: 'Siempre con barras de seguridad o spotter.' }),
  ex({ id: 'press_militar', name: 'Press militar de pie', pattern: 'empuje_vertical', role: 'principal', equipment: ['barra', 'rack'], step: BARRA, alternatives: ['press_hombro_mancuernas'] }),

  // ── Secundarios ─────────────────────────────────────────────
  ex({ id: 'remo_barra', name: 'Remo con barra', pattern: 'tiron_horizontal', role: 'secundario', equipment: ['barra'], step: BARRA, useStraps: true, elbowSensitive: true, alternatives: ['remo_pecho_apoyado', 'remo_polea'] }),
  ex({ id: 'peso_muerto_rumano', name: 'Peso muerto rumano', pattern: 'bisagra', role: 'secundario', equipment: ['barra'], step: BARRA, useStraps: true, elbowSensitive: true, alternatives: ['peso_muerto_rumano_mancuernas'] }),
  ex({ id: 'sentadilla_pausa', name: 'Sentadilla con pausa (2")', pattern: 'sentadilla', role: 'secundario', equipment: ['barra', 'rack'], step: BARRA, needsSafety: true, alternatives: ['prensa'], notes: 'Pausa de 2 segundos abajo, sin rebote.' }),

  // ── Pierna (accesorios) ─────────────────────────────────────
  ex({ id: 'prensa', name: 'Prensa de piernas', pattern: 'sentadilla', role: 'accesorio', equipment: ['prensa'], step: PRENSA, alternatives: ['sentadilla_goblet'] }),
  ex({ id: 'curl_femoral_tumbado', name: 'Curl femoral tumbado', pattern: 'aislamiento', role: 'accesorio', equipment: ['curl_femoral_tumbado'], alternatives: ['peso_muerto_rumano_mancuernas'], notes: 'El sentado no: "la máquina es terrible".' }),
  ex({ id: 'extension_cuadriceps', name: 'Extensión de cuádriceps', pattern: 'aislamiento', role: 'accesorio', equipment: ['extension_cuadriceps'], alternatives: ['zancadas_mancuernas'] }),
  ex({ id: 'zancadas_mancuernas', name: 'Zancadas con mancuernas', pattern: 'unilateral', role: 'accesorio', equipment: ['mancuernas'], step: MANCUERNA, perHand: true, alternatives: ['prensa'] }),
  ex({ id: 'peso_muerto_rumano_mancuernas', name: 'Peso muerto rumano con mancuernas', pattern: 'bisagra', role: 'accesorio', equipment: ['mancuernas'], step: MANCUERNA, perHand: true, useStraps: true, elbowSensitive: true, alternatives: ['curl_femoral_tumbado'] }),
  ex({ id: 'sentadilla_goblet', name: 'Sentadilla goblet', pattern: 'sentadilla', role: 'accesorio', equipment: ['mancuernas'], step: MANCUERNA, alternatives: ['prensa'] }),

  // ── Empuje (accesorios) ─────────────────────────────────────
  ex({ id: 'press_inclinado', name: 'Press inclinado con barra', pattern: 'empuje_horizontal', role: 'accesorio', equipment: ['barra', 'rack', 'banco_inclinado'], step: BARRA, needsSafety: true, alternatives: ['press_inclinado_mancuernas'] }),
  ex({ id: 'press_inclinado_mancuernas', name: 'Press inclinado con mancuernas', pattern: 'empuje_horizontal', role: 'accesorio', equipment: ['mancuernas', 'banco_inclinado'], step: MANCUERNA, perHand: true, alternatives: ['press_inclinado'] }),
  ex({ id: 'press_banca_mancuernas', name: 'Press banca con mancuernas', pattern: 'empuje_horizontal', role: 'accesorio', equipment: ['mancuernas', 'banco'], step: MANCUERNA, perHand: true, alternatives: ['press_banca'] }),
  ex({ id: 'press_hombro_mancuernas', name: 'Press de hombros con mancuernas', pattern: 'empuje_vertical', role: 'accesorio', equipment: ['mancuernas', 'banco'], step: MANCUERNA, perHand: true, alternatives: ['press_militar'] }),
  ex({ id: 'fondos_asistidos', name: 'Fondos asistidos', pattern: 'empuje_horizontal', role: 'accesorio', loadType: 'asistido', equipment: ['paralelas', 'asistencia'], elbowSensitive: true, alternatives: ['flexiones', 'press_banca_mancuernas'], notes: 'El peso es la ASISTENCIA: menos asistencia = más difícil. Sin asistencia cuando hagas 3×10.' }),
  ex({ id: 'flexiones', name: 'Flexiones', pattern: 'empuje_horizontal', role: 'accesorio', loadType: 'corporal', equipment: [], step: SIN_CARGA, alternatives: ['press_banca_mancuernas'] }),
  ex({ id: 'elevaciones_laterales', name: 'Elevaciones laterales', pattern: 'aislamiento', role: 'accesorio', equipment: ['mancuernas'], step: MANCUERNA_LIGERA, perHand: true }),
  ex({ id: 'triceps_polea_cuerda', name: 'Tríceps en polea con cuerda', pattern: 'aislamiento', role: 'accesorio', equipment: ['polea', 'cuerda_polea'], elbowSensitive: true, alternatives: ['triceps_polea_barra'], notes: 'Sin dolor de codo. Si molesta, baja peso o cambia de agarre.' }),
  ex({ id: 'triceps_polea_barra', name: 'Tríceps en polea con barra V', pattern: 'aislamiento', role: 'accesorio', equipment: ['polea'], elbowSensitive: true, alternatives: ['triceps_polea_cuerda'] }),

  // ── Tirón (accesorios) ──────────────────────────────────────
  ex({ id: 'jalon_prono', name: 'Jalón al pecho prono', pattern: 'tiron_vertical', role: 'accesorio', equipment: ['jalon'], alternatives: ['jalon_neutro', 'dominadas_asistidas'] }),
  ex({ id: 'jalon_neutro', name: 'Jalón agarre neutro', pattern: 'tiron_vertical', role: 'accesorio', equipment: ['jalon'], alternatives: ['jalon_prono', 'dominadas_asistidas'] }),
  ex({ id: 'dominadas_asistidas', name: 'Dominadas asistidas', pattern: 'tiron_vertical', role: 'accesorio', loadType: 'asistido', equipment: ['barra_dominadas', 'asistencia'], alternatives: ['jalon_neutro'], notes: 'El peso es la ASISTENCIA. Objetivo: dominadas estrictas.' }),
  ex({ id: 'remo_polea', name: 'Remo en polea sentado', pattern: 'tiron_horizontal', role: 'accesorio', equipment: ['polea'], alternatives: ['remo_pecho_apoyado', 'remo_mancuerna'] }),
  ex({ id: 'remo_pecho_apoyado', name: 'Remo con pecho apoyado', pattern: 'tiron_horizontal', role: 'accesorio', equipment: ['mancuernas', 'banco_inclinado'], step: MANCUERNA, perHand: true, alternatives: ['remo_polea'] }),
  ex({ id: 'remo_mancuerna', name: 'Remo con mancuerna a una mano', pattern: 'tiron_horizontal', role: 'accesorio', equipment: ['mancuernas', 'banco'], step: MANCUERNA, alternatives: ['remo_polea'] }),
  ex({ id: 'face_pull', name: 'Face pull', pattern: 'tiron_horizontal', role: 'accesorio', equipment: ['polea', 'cuerda_polea'], notes: 'Salud del hombro: ligero y controlado.' }),
  ex({ id: 'curl_predicador_ez', name: 'Curl predicador con barra EZ', pattern: 'aislamiento', role: 'accesorio', equipment: ['barra_ez', 'banco'], step: BARRA, elbowSensitive: true, alternatives: ['curl_martillo'] }),
  ex({ id: 'curl_martillo', name: 'Curl martillo', pattern: 'aislamiento', role: 'accesorio', equipment: ['mancuernas'], step: MANCUERNA, perHand: true, alternatives: ['curl_predicador_ez'], notes: 'Agarre neutro: el más amable con el codo.' }),

  // ── Core ────────────────────────────────────────────────────
  ex({ id: 'rueda_abdominal', name: 'Rueda abdominal (de rodillas)', pattern: 'core', role: 'core', loadType: 'corporal', equipment: ['rueda_abdominal'], step: SIN_CARGA, alternatives: ['plancha'] }),
  ex({ id: 'elevaciones_piernas_colgado', name: 'Elevaciones de piernas colgado', pattern: 'core', role: 'core', loadType: 'corporal', equipment: ['barra_dominadas'], step: SIN_CARGA, elbowSensitive: true, alternatives: ['elevaciones_piernas_paralelas', 'dead_bug'] }),
  ex({ id: 'elevaciones_piernas_paralelas', name: 'Elevaciones de piernas en paralelas', pattern: 'core', role: 'core', loadType: 'corporal', equipment: ['paralelas'], step: SIN_CARGA, alternatives: ['dead_bug'] }),
  ex({ id: 'plancha', name: 'Plancha', pattern: 'core', role: 'core', loadType: 'corporal', equipment: [], step: SIN_CARGA, alternatives: ['dead_bug'] }),
  ex({ id: 'pallof_press', name: 'Pallof press', pattern: 'core', role: 'core', equipment: ['polea'], alternatives: ['plancha'] }),
  ex({ id: 'dead_bug', name: 'Dead bug', pattern: 'core', role: 'core', loadType: 'corporal', equipment: [], step: SIN_CARGA, alternatives: ['plancha'] }),

  // ── Carga y potencia (funcional) ────────────────────────────
  ex({ id: 'paseo_granjero', name: 'Paseo del granjero', pattern: 'carga', role: 'accesorio', equipment: ['mancuernas'], step: MANCUERNA, perHand: true, elbowSensitive: true, alternatives: ['empuje_trineo'], notes: 'Solo si el codo va bien.' }),
  ex({ id: 'empuje_trineo', name: 'Empuje de trineo', pattern: 'carga', role: 'accesorio', equipment: ['trineo'], step: PRENSA, alternatives: ['paseo_granjero', 'bici'] }),
  ex({ id: 'swing_kettlebell', name: 'Swing con kettlebell', pattern: 'potencia', role: 'accesorio', equipment: ['kettlebell'], step: { kg: 4, lb: 10 }, alternatives: ['swing_mancuerna'] }),
  ex({ id: 'swing_mancuerna', name: 'Swing con mancuerna', pattern: 'potencia', role: 'accesorio', equipment: ['mancuernas'], step: MANCUERNA, alternatives: ['swing_kettlebell'] }),
  ex({ id: 'salto_cajon', name: 'Salto al cajón', pattern: 'potencia', role: 'accesorio', loadType: 'corporal', equipment: ['cajon'], step: SIN_CARGA, alternatives: ['salto_longitud'], notes: 'Baja del cajón andando, no saltando (cuida las rodillas).' }),
  ex({ id: 'salto_longitud', name: 'Salto de longitud', pattern: 'potencia', role: 'accesorio', loadType: 'corporal', equipment: [], step: SIN_CARGA }),
  ex({ id: 'burpees', name: 'Burpees', pattern: 'potencia', role: 'accesorio', loadType: 'corporal', equipment: [], step: SIN_CARGA, alternatives: ['bici'] }),

  // ── Cardio ──────────────────────────────────────────────────
  ex({ id: 'bici', name: 'Bici', pattern: 'cardio', role: 'cardio', loadType: 'cardio', equipment: ['bici'], alternatives: ['remo_ergometro', 'cinta_inclinada'] }),
  ex({ id: 'remo_ergometro', name: 'Remo ergómetro', pattern: 'cardio', role: 'cardio', loadType: 'cardio', equipment: ['remo_ergometro'], alternatives: ['bici', 'cinta_inclinada'] }),
  ex({ id: 'cinta_inclinada', name: 'Caminar en cinta inclinada', pattern: 'cardio', role: 'cardio', loadType: 'cardio', equipment: ['cinta'], alternatives: ['bici'] }),

  // ── Prehabilitación del codo ────────────────────────────────
  ex({ id: 'extension_muneca_excentrica', name: 'Extensión de muñeca excéntrica', pattern: 'prehab', role: 'prehab', equipment: ['mancuernas'], step: MANCUERNA_LIGERA, notes: 'Sube ayudándote con la otra mano y baja lento (3–4 s). Sin dolor.' }),
  ex({ id: 'rotaciones_antebrazo', name: 'Rotaciones de antebrazo', pattern: 'prehab', role: 'prehab', equipment: ['mancuernas'], step: MANCUERNA_LIGERA, notes: 'Mancuerna ligera cogida por un extremo: gira la palma arriba y abajo despacio.' }),
]
