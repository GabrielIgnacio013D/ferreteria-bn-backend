-- Migración del EFT: rol Vendedor, perfil, cuenta corriente, modalidad de entrega y subcategorías.
-- Es segura de repetir (usa IF NOT EXISTS / ON CONFLICT). Aplicar una vez sobre la base existente:
--   psql -h <endpoint-rds> -U <usuario> -d ferreteria_bn -f docs/migracion-eft.sql

INSERT INTO roles (nombre) VALUES ('VENDEDOR') ON CONFLICT (nombre) DO NOTHING;

-- Perfil editable y cuenta corriente del cliente
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS telefono VARCHAR(30);
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS direccion VARCHAR(255);
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS cuenta_corriente BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS limite_credito INTEGER NOT NULL DEFAULT 0 CHECK (limite_credito >= 0);

-- Subcategorías (un solo nivel: padre_id apunta a otra categoría)
ALTER TABLE categorias ADD COLUMN IF NOT EXISTS padre_id INTEGER REFERENCES categorias(id) ON DELETE RESTRICT;

-- Modalidad de entrega, forma de pago y ubicación del despacho
ALTER TABLE solicitudes ADD COLUMN IF NOT EXISTS modalidad VARCHAR(10) NOT NULL DEFAULT 'RETIRO'
  CHECK (modalidad IN ('RETIRO', 'DESPACHO'));
ALTER TABLE solicitudes ADD COLUMN IF NOT EXISTS forma_pago VARCHAR(20) NOT NULL DEFAULT 'CONTADO'
  CHECK (forma_pago IN ('CONTADO', 'CUENTA_CORRIENTE'));
ALTER TABLE solicitudes ADD COLUMN IF NOT EXISTS pagada BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE solicitudes ADD COLUMN IF NOT EXISTS latitud NUMERIC(9, 6);
ALTER TABLE solicitudes ADD COLUMN IF NOT EXISTS longitud NUMERIC(9, 6);

-- Subcategorías de ejemplo (el catálogo real del caso se carga después)
INSERT INTO categorias (nombre, descripcion, padre_id)
  SELECT 'Martillos', 'Martillos y mazos', id FROM categorias WHERE nombre = 'Herramientas manuales'
  ON CONFLICT (nombre) DO NOTHING;
INSERT INTO categorias (nombre, descripcion, padre_id)
  SELECT 'Alicates', 'Alicates y tenazas', id FROM categorias WHERE nombre = 'Herramientas manuales'
  ON CONFLICT (nombre) DO NOTHING;
