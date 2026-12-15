import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import { backupFileName, backupInfo, exportBackup, importBackup, parseBackup } from '../db/backup'
import { db } from '../db/db'

const LAST_KEY = 'entreno.lastBackup'

function lastBackupDate(): Date | null {
  const v = localStorage.getItem(LAST_KEY)
  return v ? new Date(v) : null
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}

function formatDate(d: Date): string {
  return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
}

/**
 * Botón de exportar. La copia se prepara de antemano para que, al tocar, el iPhone
 * abra al instante el menú de compartir ("Guardar en Archivos", AirDrop, correo…).
 */
export function ExportBackupButton({ className = 'secondary', label = 'Exportar copia de seguridad', onDone }: { className?: string; label?: string; onDone?: () => void }) {
  const backup = useLiveQuery(() => exportBackup(db))
  const [msg, setMsg] = useState<string | null>(null)

  const onClick = async () => {
    if (!backup) return
    const name = backupFileName()
    const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' })
    const file = new File([blob], name, { type: 'application/json' })
    const markDone = () => {
      localStorage.setItem(LAST_KEY, new Date().toISOString())
      setMsg('Copia guardada.')
      onDone?.()
    }
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Copia de Entreno' })
        markDone()
        return
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return // cancelaste el menú de compartir
    }
    // Sin menú de compartir (p. ej. en el ordenador): descarga directa.
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
    markDone()
  }

  return (
    <>
      <button type="button" className={className} onClick={onClick} disabled={!backup}>
        {label}
      </button>
      {msg && <p className="sub ok-msg">{msg}</p>}
    </>
  )
}

export function BackupSection() {
  const inputRef = useRef<HTMLInputElement>(null)
  const [last, setLast] = useState(lastBackupDate)
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const backup = parseBackup(await file.text())
      const info = backupInfo(backup)
      const when = formatDate(new Date(info.exportedAt))
      const ok = window.confirm(
        `Copia del ${when}: ${plural(info.sessions, "sesión", "sesiones")} y ${plural(info.sets, "serie", "series")}.\n\nSe SUSTITUIRÁN todos los datos actuales de la app por los de la copia. ¿Continuar?`,
      )
      if (!ok) return
      await importBackup(db, backup)
      setStatus({ ok: true, text: `Copia del ${when} restaurada.` })
    } catch (e) {
      setStatus({ ok: false, text: (e as Error).message })
    } finally {
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div className="backup">
      <p className="sub">
        Tus datos solo están en este móvil. Guarda una copia de vez en cuando (por ejemplo en iCloud Drive con «Guardar en Archivos»).
      </p>
      <p className="sub">Última copia: {last ? formatDate(last) : 'nunca'}</p>
      <div className="backup-buttons">
        <ExportBackupButton label="Exportar copia" onDone={() => setLast(lastBackupDate())} />
        <button type="button" className="secondary" onClick={() => inputRef.current?.click()}>
          Restaurar copia
        </button>
      </div>
      <input ref={inputRef} type="file" accept="application/json,.json" hidden onChange={(e) => void onFile(e.target.files?.[0])} />
      {status && <p className={`sub ${status.ok ? 'ok-msg' : 'error-msg'}`}>{status.text}</p>}
    </div>
  )
}
