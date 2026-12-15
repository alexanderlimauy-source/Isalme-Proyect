BEGIN;
UPDATE metodos_pago SET nombre = 'Transferencia Bancaria' WHERE nombre = 'Transferencia';
UPDATE metodos_pago SET activo = false WHERE nombre NOT IN ('Transferencia Bancaria','Mercado Pago');
DELETE FROM metodos_pago m WHERE nombre = 'Tarjeta'
  AND NOT EXISTS (SELECT 1 FROM pagos p WHERE p.metodo_pago_id = m.id);

CREATE OR REPLACE FUNCTION vincular_metodo_pago() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.metodo_pago_id IS NOT NULL THEN RETURN NEW; END IF;
  SELECT id INTO NEW.metodo_pago_id FROM metodos_pago
  WHERE activo AND lower(nombre) = CASE lower(btrim(NEW.metodo))
    WHEN 'mercado_pago' THEN 'mercado pago'
    WHEN 'transferencia' THEN 'transferencia bancaria'
    ELSE lower(btrim(NEW.metodo))
  END;
  RETURN NEW;
END;
$$;
COMMIT;
