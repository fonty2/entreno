import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from './db/db'
import { getActiveSession } from './db/sessions'
import { useAppData } from './hooks/useAppData'
import { ProgramView } from './views/ProgramView'
import { ProgressView } from './views/ProgressView'
import { SessionView } from './views/SessionView'
import { SettingsView } from './views/SettingsView'
import { SummaryView } from './views/SummaryView'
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
  // null = no hay sesión en curso; undefined = cargando.
  const active = useLiveQuery(async () => (await getActiveSession(db)) ?? null)
  const [tab, setTab] = useState<Tab>('hoy')
  const [summaryId, setSummaryId] = useState<number | null>(null)

  if (!data || active === undefined) return <div className="loading">Cargando…</div>

  if (active?.id != null) {
    return (
      <div className="app">
        <main className="content no-tabbar">
          <SessionView key={active.id} data={data} session={{ ...active, id: active.id }} onFinished={setSummaryId} />
        </main>
      </div>
    )
  }

  if (summaryId != null) {
    return (
      <div className="app">
        <main className="content no-tabbar">
          <SummaryView
            data={data}
            sessionId={summaryId}
            onClose={() => {
              setSummaryId(null)
              setTab('hoy')
            }}
          />
        </main>
      </div>
    )
  }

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
