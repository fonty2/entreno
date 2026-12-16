import type { EquipmentItem } from '../domain/types'

/** Inventario de La Nave Strength Center (editable en Ajustes). */
export const EQUIPMENT: EquipmentItem[] = [
  { id: 'barra', name: 'Barra olímpica y discos', status: 'si' },
  { id: 'rack', name: 'Rack con barras de seguridad', status: 'si' },
  { id: 'tarima', name: 'Tarima de peso muerto', status: 'si' },
  { id: 'banco', name: 'Banco plano', status: 'si' },
  { id: 'banco_inclinado', name: 'Banco inclinable', status: 'si' },
  { id: 'mancuernas', name: 'Mancuernas', status: 'si' },
  { id: 'barra_ez', name: 'Barra EZ', status: 'si' },
  { id: 'polea', name: 'Poleas', status: 'si' },
  { id: 'cuerda_polea', name: 'Cuerda para polea', status: 'probable' },
  { id: 'jalon', name: 'Máquina de jalón', status: 'si' },
  { id: 'prensa', name: 'Prensa de piernas', status: 'si' },
  { id: 'curl_femoral_sentado', name: 'Curl femoral sentado (máx. 40 kg)', status: 'si' },
  { id: 'extension_cuadriceps', name: 'Extensión de cuádriceps', status: 'si' },
  { id: 'barra_dominadas', name: 'Barra de dominadas', status: 'si' },
  { id: 'paralelas', name: 'Paralelas (fondos)', status: 'probable' },
  { id: 'asistencia', name: 'Máquina asistida o gomas', status: 'sin_confirmar' },
  { id: 'remo_ergometro', name: 'Remo ergómetro', status: 'si' },
  { id: 'bici', name: 'Bici', status: 'si' },
  { id: 'cinta', name: 'Cinta de correr', status: 'sin_confirmar' },
  { id: 'trineo', name: 'Trineo', status: 'probable' },
  { id: 'cajon', name: 'Cajón de saltos', status: 'probable' },
  { id: 'kettlebell', name: 'Kettlebells', status: 'sin_confirmar' },
  { id: 'rueda_abdominal', name: 'Rueda abdominal', status: 'probable' },
  { id: 'correas', name: 'Correas (straps) propias', status: 'sin_confirmar' },
]
