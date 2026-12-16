import { formatClock, type RestTimer } from '../hooks/useRestTimer'

/** Barra fija abajo con la cuenta atrás del descanso. */
export function RestBar({ rest }: { rest: RestTimer }) {
  const { timer, remainingSec, finished } = rest
  if (!timer) return null
  const progress = timer.totalSec > 0 ? 1 - remainingSec / timer.totalSec : 1

  return (
    <div className={`rest-bar ${finished ? 'finished' : ''}`} role="timer" aria-live={finished ? 'assertive' : 'off'}>
      <div className="rest-progress" style={{ transform: `scaleX(${Math.min(1, Math.max(0, progress))})` }} />
      <div className="rest-content">
        <div className="rest-info">
          <span className="rest-label">{finished ? '¡A por la siguiente!' : timer.label === 'siguiente ejercicio' ? 'Descanso · cambio de ejercicio' : 'Descanso'}</span>
          <span className="rest-clock">{finished ? '0:00' : formatClock(remainingSec)}</span>
        </div>
        <div className="rest-actions">
          {!finished && (
            <button type="button" onClick={() => rest.add(30)}>
              +30 s
            </button>
          )}
          <button type="button" onClick={rest.stop}>
            {finished ? 'Cerrar' : 'Saltar'}
          </button>
        </div>
      </div>
    </div>
  )
}
