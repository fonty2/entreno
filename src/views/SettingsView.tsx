import { BackupSection } from '../components/BackupSection'
import { db } from '../db/db'
import type { EquipmentStatus, Profile, Unit } from '../domain/types'
import type { AppData } from '../hooks/useAppData'
import { OFFLINE_LABEL, useOfflineStatus } from '../hooks/useOfflineStatus'

const STATUS_LABEL: Record<EquipmentStatus, string> = {
  si: 'Sí',
  probable: 'Probable',
  sin_confirmar: 'Sin confirmar',
  no: 'No hay',
}

export function SettingsView({ data }: { data: AppData }) {
  const { settings, equipment } = data
  const { profile } = settings
  const offline = useOfflineStatus()

  const setProfile = (patch: Partial<Profile>) => db.settings.update('main', { profile: { ...profile, ...patch } })

  const setDefaultUnit = async (unit: Unit) => {
    await db.settings.update('main', { defaultUnit: unit })
  }

  const applyUnitToAll = async () => {
    await db.exerciseStates.toCollection().modify({ displayUnit: settings.defaultUnit })
  }

  return (
    <section>
      <header className="page-head">
        <p className="eyebrow">Ajustes</p>
        <h1>Tu configuración</h1>
      </header>

      <h2>Perfil</h2>
      <div className="form-grid">
        <label>
          Edad
          <input type="number" inputMode="numeric" value={profile.age} onChange={(e) => setProfile({ age: Number(e.target.value) })} />
        </label>
        <label>
          Peso inicial (kg)
          <input type="number" inputMode="decimal" value={profile.weightKg} onChange={(e) => setProfile({ weightKg: Number(e.target.value) })} />
        </label>
        <label>
          Peso objetivo (kg)
          <input type="number" inputMode="decimal" value={profile.targetWeightKg} onChange={(e) => setProfile({ targetWeightKg: Number(e.target.value) })} />
        </label>
        <label>
          Meses sin entrenar
          <input type="number" inputMode="numeric" value={profile.monthsOff} onChange={(e) => setProfile({ monthsOff: Number(e.target.value) })} />
        </label>
      </div>
      <p className="sub">Lesiones: {profile.injuries.join(', ') || 'ninguna'}</p>

      <h2>Unidades</h2>
      <div className="row-between">
        <span>Unidad por defecto</span>
        <div className="unit-toggle big" role="group" aria-label="Unidad por defecto">
          {(['kg', 'lb'] as const).map((u) => (
            <button key={u} type="button" className={u === settings.defaultUnit ? 'active' : ''} aria-pressed={u === settings.defaultUnit} onClick={() => setDefaultUnit(u)}>
              {u}
            </button>
          ))}
        </div>
      </div>
      <p className="sub">Cada ejercicio tiene además su propio botón kg | lb en la pantalla de Hoy. Internamente todo se guarda en kg.</p>
      <button className="secondary" onClick={applyUnitToAll}>
        Poner todos los ejercicios en {settings.defaultUnit}
      </button>

      <h2>Escala de esfuerzo</h2>
      <ul className="scale">
        {settings.effortScale.map((l) => (
          <li key={l.level}>
            <span className="level-dot big" style={{ background: l.color }} />
            <div>
              <strong>{l.name}</strong>
              <div className="sub">{l.description}</div>
            </div>
          </li>
        ))}
      </ul>

      <h2>Material del gimnasio</h2>
      <p className="sub">Márcalo el primer día. Lo que no haya se sustituirá por una alternativa (a partir del paso 6).</p>
      <ul className="equipment">
        {equipment.map((item) => (
          <li key={item.id} className={`eq-${item.status}`}>
            <span>{item.name}</span>
            <select value={item.status} onChange={(e) => db.equipment.update(item.id, { status: e.target.value as EquipmentStatus })} aria-label={`Estado de ${item.name}`}>
              {Object.entries(STATUS_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </li>
        ))}
      </ul>

      <h2>Copia de seguridad</h2>
      <BackupSection />

      <h2>Modo sin conexión</h2>
      <p className={`offline-status offline-${offline}`} role="status">
        <span className="offline-dot" aria-hidden="true" />
        {OFFLINE_LABEL[offline]}
      </p>
      <p className="sub">
        En iPhone, ábrela desde el icono de inicio con internet la primera vez. La versión de Safari y la del icono guardan sus datos por separado.
      </p>

      <p className="sub footer-note">Datos guardados solo en este móvil · versión de datos {settings.seedVersion}</p>
    </section>
  )
}
