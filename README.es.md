# Masa Plan

<p align="center">
  <img src="docs/screenshots/menu-mobile.png" width="19%" alt="Menú diario con kcal y macros">
  <img src="docs/screenshots/cocina-mobile.png" width="19%" alt="Sesión de batch cooking paso a paso">
  <img src="docs/screenshots/compra-mobile.png" width="19%" alt="Lista de la compra con precios">
  <img src="docs/screenshots/entreno-mobile.png" width="19%" alt="Registro de entreno por serie">
  <img src="docs/screenshots/peso-mobile.png" width="19%" alt="Gráfica de peso con banda objetivo">
</p>

<p align="center">
  <img src="docs/screenshots/menu-desktop.png" width="49%" alt="Menú en escritorio">
  <img src="docs/screenshots/compra-desktop.png" width="49%" alt="Compra en escritorio">
</p>

Aplicación web autoalojada (PWA) para seguir un plan de ganancia de masa muscular: menú semanal pensado para batch cooking, lista de la compra con comparador de supermercados, rutina de entrenamiento en casa con registro por serie y seguimiento semanal del peso que avisa cuándo comer más.

Todo se guarda en un único fichero SQLite en tu propio servidor, así que el móvil, la tablet y el ordenador ven el mismo plan.

[English version](README.md)

## Funciones

| Sección | Qué hace |
|---|---|
| **Menú** | Lunes–domingo × 4 comidas con kcal y macros orientativos y su origen (táper Bloque 1/2, fresco, rápida N min). Editar, intercambiar entre días, factor de cantidades y volver al menú inicial. |
| **Cocina** | Dos sesiones de batch cooking (domingo → lun–mié, miércoles → jue–dom): pasos ordenados, enfriado sin tapar, reparto por táperes de vidrio de cada tamaño, checklist persistente y temporizador por paso. |
| **Compra** | Lista por categorías con casillas, zona editable (ciudad, CP, supermercados), precios por súper con origen visible (estimado / verificado / manual), comparador de cesta, elegir súper para todo o por producto y editar precios. |
| **Entreno** | Días A/B/C (empuje, tirón, piernas) para entrenar en casa, frecuencia configurable, series/reps/RIR/tempo/descanso/técnica, registro por serie, última sesión visible y descanso con sonido y vibración. |
| **Peso** | Registro semanal, gráfica SVG propia con la banda de ritmo objetivo (0,25–0,5 kg/sem) y aviso de +150–200 kcal si se estanca 2–3 semanas (un toque sube el factor del menú). |

Además: instalable como PWA, caché sin conexión con service worker (solo HTTPS), sin paso de build, sin peticiones externas y con tipografías incluidas.

## Arranque rápido con Docker

```bash
git clone https://github.com/Raulman08/muscle-gain-meal-planner.git
cd muscle-gain-meal-planner
cp .env.example .env        # opcional: dirección de escucha, puerto, zona horaria
docker compose up -d --build
```

Abre <http://127.0.0.1:8104>. En el primer arranque se crea `./data/masa-plan.db` con el plan de ejemplo.

```bash
docker compose logs -f      # registros
docker compose down         # parar (los datos quedan en ./data)
```

Para abrirla desde el móvil, pon en `MASA_BIND` (en `.env`) una dirección a la que llegue el móvil (ver [Seguridad](#seguridad)).

## Sin Docker

Necesita Node.js 20 o superior (`better-sqlite3` trae binarios precompilados para las plataformas habituales; si no, necesita Python y un compilador de C++).

```bash
npm ci
npm start                   # http://127.0.0.1:8104
npm run dev                 # recarga al guardar (node --watch)
```

Hay una unidad systemd de ejemplo en [`deploy/masa-plan.service`](deploy/masa-plan.service). No la uses a la vez que Docker: comparten puerto.

## Configuración

Docker Compose lee `.env` (cópialo de [`.env.example`](.env.example)):

| Variable | Por defecto | Uso |
|---|---|---|
| `MASA_BIND` | `127.0.0.1` | Dirección del host donde se publica el puerto |
| `MASA_PORT` | `8104` | Puerto del host |
| `MASA_DATA` | `./data` | Carpeta del host con la base de datos SQLite |
| `TZ` | `UTC` | Zona horaria (decide qué es "hoy" en los registros) |
| `PRICE_TTL_HOURS` | `24` | Caducidad de la caché de precios por zona |
| `PRICES_LIVE` | (vacío) | `1` = permitir adaptadores con fuente real (ninguno implementado) |

Sin Docker el servidor lee `PORT` (8104), `HOST` (`127.0.0.1`) y `DB_PATH` (`data/masa-plan.db`), además de `PRICE_TTL_HOURS` y `PRICES_LIVE`.

## Datos y copias de seguridad

Todo está en `data/masa-plan.db` (SQLite en modo WAL). Copia en caliente:

```bash
sqlite3 data/masa-plan.db ".backup 'masa-plan-copia.db'"
```

o para el contenedor y copia la carpeta `data/`.

**Volver al plan inicial** (por sección o todo, desde Ajustes) re-siembra menú, bloques, lista y rutina. **Nunca** borra el historial de peso ni las series registradas (se guardan por el `slug` del ejercicio). Resetear la compra sí borra los precios manuales.

El plan de ejemplo (menú, recetas, compra, rutina, peso inicial y zona) está en [`server/seed-data.js`](server/seed-data.js). Edítalo antes del primer arranque si quieres otro punto de partida; el peso inicial y la zona también se cambian desde la app.

## Seguridad

Masa Plan **no tiene autenticación**: cualquiera que llegue al puerto puede ver y cambiar el plan.

- Por defecto `MASA_BIND=127.0.0.1`: solo desde la propia máquina (pon delante un proxy inverso con autenticación si lo necesitas).
- Para usarla desde el móvil, escucha en una IP de VPN (Tailscale, WireGuard) o en `0.0.0.0` dentro de una red doméstica de confianza.
- No la expongas nunca directamente a internet.
- El service worker (modo sin conexión) solo se registra con HTTPS; por HTTP la app funciona igual pero sin caché offline. Una VPN con HTTPS (p. ej. `tailscale serve`) o un proxy inverso dan las dos cosas.

## Arquitectura

- **Backend:** Node.js + Express + SQLite ([better-sqlite3](https://github.com/WiseLibs/better-sqlite3)) con migraciones SQL versionadas.
- **Frontend:** SPA en JavaScript sin framework, con módulos ES y sin build.

La estructura de carpetas y la API están descritas en el [README en inglés](README.md#architecture).

## Precios: qué es real y qué es estimado

- No hay ninguna API pública oficial de supermercados en España. Los adaptadores implementan la interfaz pero **ninguno consulta una fuente en directo**: la estimación es el camino normal.
- Estimado = precio orientativo del plan × nivel de precios de la cadena × ajuste de zona (p. ej. Baleares +4 %) × variación estable por producto (±6 %). Sirve para comparar, **no** es un precio real.
- Cuando compruebes un precio, guárdalo como **verificado** o **manual**: tiene prioridad sobre la estimación y no caduca.
- Para añadir un adaptador real: subclase de `StoreAdapter` con `live = true` y `fetchLive()` (usa `fetchJson`, que tiene timeout), regístrala en `server/prices/adapters/index.js` y arranca con `PRICES_LIVE=1`. Si falla o tarda más de 4 s se usa la estimación. Respeta las condiciones de uso de cada web.

## Tests

```bash
npm test                    # API con BD en memoria (node:test)
npm run verify-seed         # comprueba el seed en una BD nueva
npm run verify-seed -- --db # comprueba tu BD real (DB_PATH o data/masa-plan.db)
docker exec masa-plan node scripts/verify-seed.js --db
```

## Limitaciones

- Un solo usuario, sin cuentas ni autenticación.
- Kcal y macros son estimaciones con tablas de composición habituales (los días de ejemplo suman ~2.920–3.040 kcal y ~153–170 g de proteína). No es consejo médico ni nutricional: adáptalo o consulta a un profesional.
- Los precios son estimados salvo los que apuntes tú.
- En iPhone el navegador no permite vibración; el aviso sonoro funciona tras tocar la pantalla una vez.

## Licencia

[MIT](LICENSE) © Raulman08. Las tipografías incluidas (Barlow, Barlow Condensed, IBM Plex Mono) están bajo la SIL Open Font License.
