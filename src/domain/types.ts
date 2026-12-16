// Modelo de datos de la app (sección 5 del planning).
// Regla clave: TODOS los pesos se guardan en kg. La unidad (kg/lb) solo afecta a cómo se muestran.

export type Unit = 'kg' | 'lb'

/** Nivel de esfuerzo de la escala de 5 colores (1 = Fácil … 5 = Fallo). */
export type EffortLevelId = 1 | 2 | 3 | 4 | 5

export interface EffortLevel {
  level: EffortLevelId
  name: string
  color: string
  /** Repeticiones en reserva que usa el cálculo del 1RM estimado. */
  rir: number
  description: string
}

export type EquipmentStatus = 'si' | 'probable' | 'sin_confirmar' | 'no'

export type EquipmentId =
  | 'barra'
  | 'rack'
  | 'tarima'
  | 'banco'
  | 'banco_inclinado'
  | 'mancuernas'
  | 'barra_ez'
  | 'polea'
  | 'cuerda_polea'
  | 'jalon'
  | 'prensa'
  | 'curl_femoral_sentado'
  | 'extension_cuadriceps'
  | 'barra_dominadas'
  | 'paralelas'
  | 'asistencia'
  | 'remo_ergometro'
  | 'bici'
  | 'cinta'
  | 'trineo'
  | 'cajon'
  | 'kettlebell'
  | 'rueda_abdominal'
  | 'correas'

export interface EquipmentItem {
  id: EquipmentId
  name: string
  status: EquipmentStatus
}

export type MovementPattern =
  | 'sentadilla'
  | 'bisagra'
  | 'empuje_horizontal'
  | 'empuje_vertical'
  | 'tiron_horizontal'
  | 'tiron_vertical'
  | 'unilateral'
  | 'aislamiento'
  | 'core'
  | 'carga'
  | 'potencia'
  | 'cardio'
  | 'prehab'

export type ExerciseRole = 'principal' | 'secundario' | 'accesorio' | 'core' | 'cardio' | 'prehab'

/**
 * Cómo se interpreta la carga:
 * - externo: peso en la barra/máquina/mancuerna
 * - corporal: solo peso corporal (progresa por reps)
 * - asistido: el peso registrado es la ASISTENCIA (menos = más difícil)
 * - cardio: tiempo / distancia / calorías
 */
export type LoadType = 'externo' | 'corporal' | 'asistido' | 'cardio'

export interface Exercise {
  id: string
  name: string
  pattern: MovementPattern
  role: ExerciseRole
  loadType: LoadType
  /** Todo el material necesario (si falta alguno, se propone una alternativa). */
  equipment: EquipmentId[]
  /** Unidad con la que se muestra por defecto. */
  defaultUnit: Unit
  /** Salto mínimo de peso en cada unidad (para redondear sugerencias). */
  step: { kg: number; lb: number }
  /** El peso indicado es por mano/lado (mancuernas, granjero). */
  perHand?: boolean
  /** Ejercicios que pueden sustituirlo (mismo patrón de movimiento). */
  alternatives: string[]
  /** Necesita barras de seguridad o spotter. */
  needsSafety?: boolean
  /** Carga el codo (agarre fuerte / extensión de muñeca): se ajusta si hay molestias. */
  elbowSensitive?: boolean
  /** Usar correas cuando el agarre limite. */
  useStraps?: boolean
  /** Peso máximo de la máquina (kg). Al llegar, se progresa con reps, tempo o a una pierna. */
  maxKg?: number
  notes?: string
}

/** Esquema de series de un hueco de la sesión. */
export type SetScheme =
  /** Lo decide el bloque actual (ejercicios principales). */
  | { mode: 'segun_bloque' }
  | { mode: 'fijo'; sets: number; reps: number; target: EffortLevelId }
  | { mode: 'top_backoff'; topReps: number; backoffSets: number; backoffReps: number; backoffPct: number; target: EffortLevelId }
  | { mode: 'doble_progresion'; sets: number; repMin: number; repMax: number; target: EffortLevelId }
  | { mode: 'max_reps'; sets: number; repMin?: number; repMax?: number }
  | { mode: 'tiempo'; sets: number; seconds: number }
  | { mode: 'distancia'; sets: number; meters: number }
  | { mode: 'intervalos'; rounds: number; workSec: number; restSec: number; extraMin?: number }
  | { mode: 'continuo'; minutes: number; zone: 'z2' | 'sostenido' }
  | { mode: 'circuito'; minutes: number; format: 'AMRAP' | 'EMOM'; exerciseIds: string[] }
  | { mode: 'test'; description: string }

export interface SessionSlot {
  exerciseId: string
  scheme: SetScheme
  /** Descanso entre series, en segundos. */
  restSec?: number
  note?: string
}

export type SessionTemplateId = 'PA' | 'TA' | 'PB' | 'TB' | 'F'

export interface SessionTemplate {
  id: SessionTemplateId
  name: string
  focus: string
  durationMin: [number, number]
  /** Se puede saltar si esa semana solo vas 4 días. */
  optional?: boolean
  slots: SessionSlot[]
}

export interface Block {
  id: string
  name: string
  weeks: [number, number]
  /** Esquema por defecto de los ejercicios principales en este bloque. */
  mainScheme: SetScheme
  /** Excepciones por ejercicio (p. ej. peso muerto 3×6 en reentrada). */
  mainOverrides?: Record<string, SetScheme>
  deload?: boolean
  description: string
}

export interface ProgramTemplate {
  id: string
  name: string
  totalWeeks: number
  /** Orden de la rotación: la app propone siempre la siguiente. */
  rotation: SessionTemplateId[]
  sessions: SessionTemplate[]
  blocks: Block[]
}

/** Estado vivo de cada ejercicio (lo irá actualizando el motor de progresión). */
export interface ExerciseState {
  exerciseId: string
  /** Peso sugerido para la próxima vez, en kg (null = calibrar el primer día). */
  nextWeightKg: number | null
  /** Para ejercicios asistidos: asistencia sugerida en kg (null = calibrar). */
  nextAssistanceKg?: number | null
  /** 1RM estimado de entrenamiento, en kg. */
  e1rmKg?: number
  failStreak: number
  lastDate?: string
  /** Reps objetivo de la próxima sesión (doble progresión y máximo de reps). */
  nextReps?: number
  /** Principales: bloque con el que se calculó nextWeightKg (al cambiar de bloque se recalcula con el 1RM). */
  weightBlockId?: string
  /** Última decisión del motor de progresión (para mostrar ↑ = ↓ en "Hoy"). */
  lastDecision?: { action: ProgressionAction; date: string; reason: string }
  /** Unidad elegida con el botón kg/lb (se recuerda por ejercicio). */
  displayUnit: Unit
  /** Nota sobre la carga (p. ej. "discos añadidos a la barra EZ"). */
  loadNote?: string
}

export type SessionStatus = 'en_curso' | 'completada'

export interface Readiness {
  sleep: number
  energy: number
  soreness: number
}

export type PainArea = 'codo' | 'hombro' | 'lumbar' | 'rodilla' | 'otro'

/** Qué se apunta en cada serie según el tipo de ejercicio. */
export type SetInput =
  | 'peso_reps' // peso (o asistencia) + reps
  | 'reps' // solo reps (peso corporal)
  | 'tiempo' // segundos (plancha)
  | 'distancia' // metros + peso (trineo)
  | 'cardio' // minutos (+ distancia/calorías opcionales)
  | 'rondas' // rondas completadas (intervalos, circuitos)

/** Serie planificada al empezar la sesión (lo que se precarga en pantalla). */
export interface PlannedSet {
  /** 'top' y 'backoff' solo en esquemas top + back-off. */
  tag?: 'top' | 'backoff'
  /** Reps objetivo (las que se precargan). */
  reps?: number
  /** Rango de reps (doble progresión / máximo de reps). */
  repRange?: [number, number]
  /** Máximo de reps: la cifra la pones tú. */
  maxReps?: boolean
  /** Nivel de esfuerzo objetivo. */
  target?: EffortLevelId
  /** Peso en kg (o asistencia, si el ejercicio es asistido). null = calibrar. */
  weightKg?: number | null
  seconds?: number
  meters?: number
  minutes?: number
  rounds?: number
}

/** Ejercicio de la sesión con sus series planificadas. */
export interface PlannedExercise {
  /** Posición en la plantilla: distingue p. ej. la bici de calentamiento de la del final. */
  slotIndex: number
  exerciseId: string
  input: SetInput
  /** Modo del esquema (fijo, top + back-off, doble progresión…). */
  mode?: SetScheme['mode']
  /** Ejercicio principal (su esquema lo marca el bloque). */
  main?: boolean
  /** Texto del esquema, p. ej. "3×8 · Controlado". */
  schemeText: string
  /** Ajustes aplicados al peso al planificar (bloque nuevo, días sin hacerlo, objetivo de reps…). */
  adjustNote?: string
  restSec: number
  note?: string
  /** Ejercicios del circuito (solo en circuitos). */
  circuit?: string[]
  sets: PlannedSet[]
}

export interface SessionLog {
  id?: number
  templateId: SessionTemplateId
  /** Día (AAAA-MM-DD). */
  date: string
  status: SessionStatus
  /** Momento de inicio y fin (ISO). */
  startedAt?: string
  endedAt?: string
  week?: number
  blockId?: string
  /** Plan congelado al empezar: no cambia aunque se actualicen los pesos a mitad de sesión. */
  plan?: PlannedExercise[]
  /** Ejercicios saltados (por slotIndex). */
  skipped?: number[]
  readiness?: Readiness
  pains: PainArea[]
  durationMin?: number
  notes?: string
  /** Decisiones del motor de progresión al terminar (qué sube, repite o baja). */
  progression?: ProgressionDecision[]
}

export type ProgressionAction = 'sube' | 'repite' | 'baja' | 'mantiene'

/** Lo que decide el motor de progresión para un ejercicio al terminar la sesión. */
export interface ProgressionDecision {
  slotIndex: number
  exerciseId: string
  action: ProgressionAction
  /** El peso es la asistencia (menos = más difícil). */
  assisted?: boolean
  /** Peso (o asistencia) de referencia de hoy, en kg. */
  fromKg?: number
  /** Peso (o asistencia) propuesto para la próxima vez, en kg. */
  toKg?: number
  /** Reps objetivo la próxima vez. */
  nextReps?: number
  reason: string
}

export interface SetLog {
  id?: number
  sessionId: number
  exerciseId: string
  /** Hueco de la sesión al que pertenece (ver PlannedExercise.slotIndex). */
  slotIndex?: number
  setIndex: number
  kind: 'calentamiento' | 'efectiva'
  weightKg?: number
  assistanceKg?: number
  reps?: number
  level?: EffortLevelId
  seconds?: number
  meters?: number
  calories?: number
  rounds?: number
  /** Momento en que se apuntó (ISO). */
  at?: string
  note?: string
}

export interface BodyWeightLog {
  id?: number
  date: string
  kg: number
}

export interface Benchmark {
  id?: number
  exerciseId: string
  source: 'hoja' | 'objetivo'
  label: string
  weightKg: number
  reps: number
  level?: EffortLevelId
}

export interface Profile {
  age: number
  weightKg: number
  targetWeightKg: number
  monthsOff: number
  injuries: string[]
  sessionMinutes: [number, number]
}

export interface Settings {
  id: 'main'
  /** Versión de los datos iniciales cargados (para futuras actualizaciones del catálogo). */
  seedVersion: number
  profile: Profile
  defaultUnit: Unit
  programId: string
  /** Fecha de inicio del programa (ISO). Se fija al hacer la primera sesión. */
  startDate?: string
  /** Posición en la rotación de sesiones. */
  rotationIndex: number
  effortScale: EffortLevel[]
}
