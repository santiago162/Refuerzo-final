CREATE SCHEMA IF NOT EXISTS authentication;
CREATE SCHEMA IF NOT EXISTS servicios_publicos;

CREATE TABLE IF NOT EXISTS authentication.accounts (
  id BIGSERIAL PRIMARY KEY,
  email VARCHAR(254) NOT NULL UNIQUE,
  display_name VARCHAR(120) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS authentication.oauth_states (
  state_hash CHAR(64) PRIMARY KEY,
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS authentication.oauth_codes (
  code_hash CHAR(64) PRIMARY KEY,
  account_id BIGINT NOT NULL REFERENCES authentication.accounts(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS servicios_publicos.clientes (
  id BIGSERIAL PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL,
  correo VARCHAR(254) NOT NULL UNIQUE,
  direccion VARCHAR(200) NOT NULL,
  ciudad VARCHAR(100) NOT NULL,
  latitud DOUBLE PRECISION,
  longitud DOUBLE PRECISION,
  estado SMALLINT NOT NULL DEFAULT 1 CHECK (estado IN (0, 1)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS servicios_publicos.servicios_contratados (
  id BIGSERIAL PRIMARY KEY,
  cliente_id BIGINT NOT NULL REFERENCES servicios_publicos.clientes(id),
  tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('Acueducto', 'Energía', 'Gas')),
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS servicios_unico_activo_por_tipo
  ON servicios_publicos.servicios_contratados(cliente_id, tipo) WHERE activo;

CREATE TABLE IF NOT EXISTS servicios_publicos.consumos (
  id BIGSERIAL PRIMARY KEY,
  servicio_id BIGINT NOT NULL REFERENCES servicios_publicos.servicios_contratados(id),
  periodo DATE NOT NULL,
  lectura_fecha DATE NOT NULL,
  cantidad NUMERIC(12, 3) NOT NULL CHECK (cantidad > 0),
  temperatura_c NUMERIC(6, 2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (servicio_id, periodo)
);

CREATE TABLE IF NOT EXISTS servicios_publicos.facturas (
  id BIGSERIAL PRIMARY KEY,
  consumo_id BIGINT NOT NULL UNIQUE REFERENCES servicios_publicos.consumos(id),
  tarifa NUMERIC(12, 2) NOT NULL,
  valor_total NUMERIC(14, 2) NOT NULL,
  pagada BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS servicios_publicos.pqrs (
  id BIGSERIAL PRIMARY KEY,
  cliente_id BIGINT NOT NULL REFERENCES servicios_publicos.clientes(id),
  tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('Petición', 'Queja', 'Reclamo', 'Sugerencia')),
  descripcion VARCHAR(2000) NOT NULL,
  estado VARCHAR(20) NOT NULL DEFAULT 'abierta' CHECK (estado IN ('abierta', 'respondida')),
  respuesta VARCHAR(2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  responded_at TIMESTAMPTZ
);

INSERT INTO authentication.accounts(email, display_name)
VALUES ('cuenta.demo@example.com', 'Cuenta de demostración')
ON CONFLICT (email) DO NOTHING;

INSERT INTO servicios_publicos.clientes(nombre, correo, direccion, ciudad, latitud, longitud)
VALUES ('Cliente Demostración', 'demo@example.com', 'Calle Ficticia 123', 'Bogotá', 4.711, -74.072)
ON CONFLICT (correo) DO NOTHING;

INSERT INTO servicios_publicos.servicios_contratados(cliente_id, tipo)
SELECT c.id, 'Acueducto'
FROM servicios_publicos.clientes c
WHERE c.correo = 'demo@example.com'
  AND NOT EXISTS (
    SELECT 1 FROM servicios_publicos.servicios_contratados s
    WHERE s.cliente_id = c.id AND s.tipo = 'Acueducto' AND s.activo = TRUE
  );

INSERT INTO servicios_publicos.consumos(servicio_id, periodo, lectura_fecha, cantidad, temperatura_c)
SELECT s.id, DATE '2026-11-01', DATE '2026-11-20', 12.5, 17.8
FROM servicios_publicos.servicios_contratados s
JOIN servicios_publicos.clientes c ON c.id = s.cliente_id
WHERE c.correo = 'demo@example.com' AND s.tipo = 'Acueducto'
ON CONFLICT (servicio_id, periodo) DO NOTHING;

INSERT INTO servicios_publicos.facturas(consumo_id, tarifa, valor_total)
SELECT co.id, 2800, ROUND(co.cantidad * 2800, 2)
FROM servicios_publicos.consumos co
JOIN servicios_publicos.servicios_contratados s ON s.id = co.servicio_id
JOIN servicios_publicos.clientes c ON c.id = s.cliente_id
WHERE c.correo = 'demo@example.com' AND co.periodo = DATE '2026-11-01'
ON CONFLICT (consumo_id) DO NOTHING;

INSERT INTO servicios_publicos.pqrs(cliente_id, tipo, descripcion)
SELECT c.id, 'Petición', 'Solicitud ficticia de información sobre el consumo del periodo.'
FROM servicios_publicos.clientes c
WHERE c.correo = 'demo@example.com'
  AND NOT EXISTS (
    SELECT 1 FROM servicios_publicos.pqrs p
    WHERE p.cliente_id = c.id AND p.descripcion = 'Solicitud ficticia de información sobre el consumo del periodo.'
  );
