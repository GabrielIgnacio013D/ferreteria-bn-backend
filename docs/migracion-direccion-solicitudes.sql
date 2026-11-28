-- Migración: agrega la dirección de entrega o retiro a las solicitudes.
-- Se ejecuta una sola vez sobre la base ferreteria_bn (es seguro repetirla).
ALTER TABLE solicitudes ADD COLUMN IF NOT EXISTS direccion VARCHAR(255) NOT NULL DEFAULT '';
