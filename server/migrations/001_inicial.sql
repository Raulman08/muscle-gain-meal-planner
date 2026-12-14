-- 001: esquema inicial de Masa Plan

-- Perfil del plan (una sola fila, id = 1)
CREATE TABLE profile (
  id            INTEGER PRIMARY KEY CHECK (id = 1),
  nombre        TEXT    NOT NULL DEFAULT '',
  peso_inicial  REAL    NOT NULL,
  objetivo      TEXT    NOT NULL,
  kcal_min      INTEGER NOT NULL,
  kcal_max      INTEGER NOT NULL,
  prot_min      INTEGER NOT NULL,
  prot_max      INTEGER NOT NULL,
  factor        REAL    NOT NULL DEFAULT 1.0   -- escala de cantidades del menú
);

-- Ajustes clave/valor (zona, días de entreno, movilidad...) en JSON
CREATE TABLE settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Menú semanal: day 0 = lunes ... 6 = domingo
CREATE TABLE meals (
  id           INTEGER PRIMARY KEY,
  day          INTEGER NOT NULL CHECK (day BETWEEN 0 AND 6),
  slot         TEXT    NOT NULL CHECK (slot IN ('desayuno','comida','merienda','cena')),
  description  TEXT    NOT NULL,
  origin_type  TEXT    NOT NULL CHECK (origin_type IN ('bloque1','bloque2','fresco','rapida','mixto')),
  origin_label TEXT    NOT NULL,
  kcal         INTEGER NOT NULL DEFAULT 0,
  protein      INTEGER NOT NULL DEFAULT 0,
  carbs        INTEGER NOT NULL DEFAULT 0,
  fat          INTEGER NOT NULL DEFAULT 0,
  UNIQUE (day, slot)
);

-- Bloques de batch cooking
CREATE TABLE batch_blocks (
  id        INTEGER PRIMARY KEY,
  code      TEXT NOT NULL UNIQUE,          -- 'bloque1' | 'bloque2'
  name      TEXT NOT NULL,
  cook_day  TEXT NOT NULL,
  covers    TEXT NOT NULL,
  summary   TEXT NOT NULL
);

CREATE TABLE batch_steps (
  id        INTEGER PRIMARY KEY,
  block_id  INTEGER NOT NULL REFERENCES batch_blocks(id) ON DELETE CASCADE,
  position  INTEGER NOT NULL,
  kind      TEXT    NOT NULL CHECK (kind IN ('prep','coccion','enfriado','reparto')),
  title     TEXT    NOT NULL,
  detail    TEXT    NOT NULL DEFAULT '',
  minutes   INTEGER NOT NULL DEFAULT 0,   -- 0 = sin temporizador
  done      INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE batch_containers (
  id        INTEGER PRIMARY KEY,
  block_id  INTEGER NOT NULL REFERENCES batch_blocks(id) ON DELETE CASCADE,
  position  INTEGER NOT NULL,
  size_ml   INTEGER NOT NULL CHECK (size_ml IN (310,520,640,800,1040)),
  qty       INTEGER NOT NULL,
  content   TEXT    NOT NULL,
  for_meals TEXT    NOT NULL DEFAULT ''
);

-- Lista de la compra
CREATE TABLE shopping_items (
  id           INTEGER PRIMARY KEY,
  position     INTEGER NOT NULL,
  category     TEXT    NOT NULL CHECK (category IN ('proteinas','carbohidratos','frescos','despensa')),
  name         TEXT    NOT NULL,
  quantity     TEXT    NOT NULL,
  base_price   REAL,                       -- precio orientativo sembrado (origen estimado)
  optional     INTEGER NOT NULL DEFAULT 0,
  purchased    INTEGER NOT NULL DEFAULT 0,
  chosen_store TEXT                        -- supermercado elegido para este producto
);

-- Precios introducidos a mano o verificados por el usuario (prioridad sobre caché/estimado)
CREATE TABLE price_overrides (
  item_id    INTEGER NOT NULL REFERENCES shopping_items(id) ON DELETE CASCADE,
  store      TEXT    NOT NULL,
  price      REAL    NOT NULL,
  origin     TEXT    NOT NULL CHECK (origin IN ('manual','verificado')),
  updated_at TEXT    NOT NULL,
  PRIMARY KEY (item_id, store)
);

-- Caché de precios por zona (estimados o traídos por adaptadores), con TTL
CREATE TABLE price_cache (
  zone_key   TEXT    NOT NULL,
  store      TEXT    NOT NULL,
  item_id    INTEGER NOT NULL,
  price      REAL    NOT NULL,
  origin     TEXT    NOT NULL CHECK (origin IN ('estimado','verificado')),
  source     TEXT    NOT NULL DEFAULT '',
  fetched_at INTEGER NOT NULL,             -- epoch ms
  PRIMARY KEY (zone_key, store, item_id)
);

-- Entrenamiento
CREATE TABLE workout_days (
  id       INTEGER PRIMARY KEY,
  code     TEXT NOT NULL UNIQUE,           -- 'A' | 'B' | 'C'
  name     TEXT NOT NULL,
  position INTEGER NOT NULL
);

CREATE TABLE exercises (
  id        INTEGER PRIMARY KEY,
  day_id    INTEGER NOT NULL REFERENCES workout_days(id) ON DELETE CASCADE,
  slug      TEXT    NOT NULL UNIQUE,       -- clave estable: los logs la usan y sobreviven a un reset
  position  INTEGER NOT NULL,
  name      TEXT    NOT NULL,
  muscle    TEXT    NOT NULL,
  sets      TEXT    NOT NULL,              -- '3–4'
  reps      TEXT    NOT NULL,              -- '8–15', '30–60 s'
  rir       TEXT    NOT NULL DEFAULT '1–2',
  tempo     TEXT    NOT NULL DEFAULT '2–3 s bajada',
  rest_s    INTEGER NOT NULL DEFAULT 90,
  notes     TEXT    NOT NULL DEFAULT ''
);

-- Log por serie (no se borra al resetear)
CREATE TABLE workout_sets (
  id            INTEGER PRIMARY KEY,
  exercise_slug TEXT    NOT NULL,
  date          TEXT    NOT NULL,          -- YYYY-MM-DD
  set_no        INTEGER NOT NULL,
  weight        REAL,                      -- kg o nivel de banda
  reps          INTEGER,
  note          TEXT    NOT NULL DEFAULT '',
  created_at    TEXT    NOT NULL
);
CREATE INDEX idx_sets_slug_date ON workout_sets(exercise_slug, date);

-- Peso corporal (no se borra al resetear)
CREATE TABLE weights (
  id    INTEGER PRIMARY KEY,
  date  TEXT NOT NULL UNIQUE,              -- YYYY-MM-DD
  kg    REAL NOT NULL,
  note  TEXT NOT NULL DEFAULT ''
);
