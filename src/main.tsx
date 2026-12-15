import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { db } from './db/db'
import { seedIfNeeded } from './db/seed'
import './index.css'

async function start() {
  await seedIfNeeded(db)
  // Pide a iOS/Android que no borre los datos de la app por falta de espacio.
  void navigator.storage?.persist?.()

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

void start()
