import { useState } from 'react'
import { useAppData } from './hooks/useAppData'
import { ProgramView } from './views/ProgramView'
import { ProgressView } from './views/ProgressView'
import { SettingsView } from './views/SettingsView'
import { TodayView } from './views/TodayView'

type Tab = 'hoy' | 'programa' | 'progreso' | 'ajustes'

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'hoy', label: 'Hoy', icon: '🏋️' },
  { id: 'programa', label: 'Programa', icon: '🗓️' },
  { id: 'progreso', label: 'Progreso', icon: '📈' },
  { id: 'ajustes', label: 'Ajustes', icon: '⚙️' },
]

export default function App() {
  const data = useAppData()
  const [tab, setTab] = useState<Tab>('hoy')

  if (!data) return <div className="loading">Cargando…</div>

  return (
    <div className="app">
      <main className="content">
        {tab === 'hoy' && <TodayView data={data} />}
        {tab === 'programa' && <ProgramView data={data} />}
        {tab === 'progreso' && <ProgressView data={data} />}
        {tab === 'ajustes' && <SettingsView data={data} />}
      </main>

      <nav className="tabbar" aria-label="Secciones">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'active' : ''} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
            <span aria-hidden="true">{t.icon}</span>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  )
}
