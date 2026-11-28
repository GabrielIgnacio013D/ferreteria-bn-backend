-- Productos en oferta: la página /ofertas y "Ofertas destacadas" del inicio filtran por esta columna.
-- Seguro de ejecutar más de una vez.
ALTER TABLE productos ADD COLUMN IF NOT EXISTS oferta BOOLEAN NOT NULL DEFAULT FALSE;
