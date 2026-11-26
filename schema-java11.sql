-- schema-java11.sql
-- Java 11 · Përgjigjja e shoferit bëhet njoftim personal për udhëtarin.
-- Ekzekuto në Neon SQL Editor pas schema.sql, schema-kerkesa.sql dhe
-- schema-java05.sql (kolonat pronari / shofer_id në udhetimet).

CREATE TABLE IF NOT EXISTS njoftimet (
  id BIGSERIAL PRIMARY KEY,
  kerkesa_id INTEGER NOT NULL REFERENCES kerkesa(id) ON DELETE CASCADE,
  marresi_login TEXT NOT NULL,
  lloji TEXT NOT NULL CHECK (lloji IN ('pranuar', 'refuzuar')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read_at TIMESTAMPTZ,
  -- Një përgjigje e vetme për kërkesën: përsëritja e pranimit/refuzimit
  -- nuk mund të shtojë një rresht tjetër, edhe nëse dy klikime ndodhin njëherësh.
  UNIQUE (kerkesa_id)
);

CREATE INDEX IF NOT EXISTS idx_njoftimet_marresi
  ON njoftimet (LOWER(TRIM(marresi_login)), read_at, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_njoftimet_kerkesa
  ON njoftimet (kerkesa_id);

-- created_at plotësohet nga serveri kur krijohet njoftimi;
-- read_at mbetet NULL derisa marrësi ta hapë dhe serveri ta konfirmojë.

SELECT id, kerkesa_id, marresi_login, lloji, created_at, read_at
FROM njoftimet
ORDER BY created_at DESC, id DESC;
