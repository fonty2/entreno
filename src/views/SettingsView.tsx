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
  const unconfirmed = equipment.filter((e) => e.status === 'sin_confirmar' || e.status === 'probable').length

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
        <h1>Ajustes</h1>
      </header>

      <h2>Peso corporal</h2>
      <div className="form-grid">
        <label>
          Inicial (kg)
          <input type="number" inputMode="decimal" value={profile.weightKg} onChange={(e) => setProfile({ weightKg: Number(e.target.value) })} />
        </label>
        <label>
          Objetivo (kg)
          <input type="number" inputMode="decimal" value={profile.targetWeightKg} onChange={(e) => setProfile({ targetWeightKg: Number(e.target.value) })} />
        </label>
      </div>

      <h2>Unidades</h2>
      <div className="row-between">
        <span>Por defecto</span>
        <div className="unit-toggle big" role="group" aria-label="Unidad por defecto">
          {(['kg', 'lb'] as const).map((u) => (
            <button key={u} type="button" className={u === settings.defaultUnit ? 'active' : ''} aria-pressed={u === settings.defaultUnit} onClick={() => setDefaultUnit(u)}>
              {u}
            </button>
          ))}
        </div>
      </div>
      <p className="sub">Cada máquina recuerda la suya: cámbiala junto al peso durante la sesión.</p>
      <button className="secondary" onClick={applyUnitToAll}>
        Poner todo en {settings.defaultUnit}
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

      <h2>Copia de seguridad</h2>
      <BackupSection />

      <details className="session-card settings-more">
        <summary>
          <span>Material del gimnasio</span>
          {unconfirmed > 0 && <span className="sub">{unconfirmed} por confirmar</span>}
        </summary>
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
      </details>

      <p className={`offline-status offline-${offline}`} role="status">
        <span className="offline-dot" aria-hidden="true" />
        {OFFLINE_LABEL[offline]}
      </p>
      <p className="sub footer-note">Datos guardados solo en este móvil · v{settings.seedVersion}</p>
    </section>
  )
}
