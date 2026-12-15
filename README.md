# Entreno

Tu entrenador personal de fuerza: app web instalable en el iPhone que funciona sin conexión. El plan completo está en `../PLANNING_APP_ENTRENO.md`.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Arranca la app en local con recarga automática |
| `npm test` | Pasa las pruebas (cálculos, programa, base de datos) |
| `npm run build` | Genera la versión para publicar en `dist/` |
| `npm run preview` | Sirve la versión de `dist/` como en producción |
| `npm run generate-pwa-assets` | Regenera los iconos a partir de `public/logo.svg` |

## Estructura

- `src/domain/`: tipos, unidades kg/lb, 1RM estimado, lógica del programa, plan de cada sesión y **motor de progresión** (`progression.ts`: qué sube, repite o baja). Sin interfaz y con tests.
- `src/data/`: catálogo de ejercicios, programa de 18 semanas, inventario del gimnasio, pesos iniciales y marcas.
- `src/db/`: base de datos local (IndexedDB con Dexie), carga inicial, sesión en curso y copia de seguridad.
- `src/views/` y `src/components/`: pantallas (Hoy, Sesión en curso, Resumen, Programa, Progreso, Ajustes).
- `src/hooks/` y `src/lib/`: temporizador de descanso, pantalla encendida, sonido y estado sin conexión.

Todos los pesos se guardan en **kg**; el botón kg | lb solo cambia cómo se muestran.

Si cambias el catálogo o el programa en `src/data/`, sube `SEED_VERSION` en `src/data/initialState.ts`. La app lo actualizará sin borrar tus registros.

## Publicar

`.github/workflows/deploy.yml` publica en GitHub Pages en cada push a `main`. Para activarlo, en el repo: Settings → Pages → Source: "GitHub Actions".
