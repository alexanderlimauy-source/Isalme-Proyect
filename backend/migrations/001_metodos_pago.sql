BEGIN;

CREATE TABLE IF NOT EXISTS metodos_pago (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL UNIQUE CHECK (btrim(nombre) <> ''),
  activo BOOLEAN NOT NULL DEFAULT TRUE
);

INSERT INTO metodos_pago (nombre)
VALUES ('Transferencia'), ('Tarjeta'), ('Mercado Pago')
ON CONFLICT (nombre) DO NOTHING;

ALTER TABLE pagos ADD COLUMN IF NOT EXISTS metodo_pago_id INTEGER
  REFERENCES metodos_pago(id);

-- Compatibilidad con los textos que envían el panel y la tienda.
CREATE OR REPLACE FUNCTION vincular_metodo_pago() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.metodo_pago_id IS NOT NULL THEN RETURN NEW; END IF;
  SELECT id INTO NEW.metodo_pago_id
  FROM metodos_pago
  WHERE lower(nombre) = CASE lower(btrim(NEW.metodo))
    WHEN 'mercado_pago' THEN 'mercado pago'
    WHEN 'tarjeta de crédito o débito' THEN 'tarjeta'
    WHEN 'transferencia bancaria' THEN 'transferencia'
    ELSE lower(btrim(NEW.metodo))
  END;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS vincular_metodo_pago_texto ON pagos;
CREATE TRIGGER vincular_metodo_pago_texto
BEFORE INSERT OR UPDATE OF metodo ON pagos
FOR EACH ROW
EXECUTE FUNCTION vincular_metodo_pago();

UPDATE pagos SET metodo = metodo WHERE metodo_pago_id IS NULL AND metodo <> 'pendiente';
COMMIT;

