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

/** Iconos de línea (trazos SVG de 24×24). */
const ICONS: Record<Tab, string> = {
  hoy: 'M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11',
  programa: 'M4 6.5h16v13H4zM4 10.5h16M8.5 4v4M15.5 4v4',
  progreso: 'M4 19.5h16M6 15l4-4 3 3 5-6',
  ajustes: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4',
}

const TABS: { id: Tab; label: string }[] = [
  { id: 'hoy', label: 'Hoy' },
  { id: 'programa', label: 'Programa' },
  { id: 'progreso', label: 'Progreso' },
  { id: 'ajustes', label: 'Ajustes' },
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
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={ICONS[t.id]} />
            </svg>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  )
}
