CREATE OR REPLACE FUNCTION public.normalize_store_whatsapp_destination()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_raw_phone TEXT := BTRIM(COALESCE(NEW.whatsapp_number, ''));
  v_phone TEXT := REGEXP_REPLACE(v_raw_phone, '\D', '', 'g');
  v_country_code TEXT := REGEXP_REPLACE(COALESCE(NEW.whatsapp_country_code, ''), '\D', '', 'g');
  v_has_international_prefix BOOLEAN;
BEGIN
  v_has_international_prefix :=
    LEFT(v_raw_phone, 1) = '+' OR
    LEFT(v_phone, 2) = '00' OR
    (LENGTH(v_phone) > 10 AND LEFT(v_phone, LENGTH(v_country_code)) = v_country_code);

  IF LEFT(v_phone, 2) = '00' THEN
    v_phone := SUBSTRING(v_phone FROM 3);
  END IF;

  IF v_country_code <> '' AND NOT v_has_international_prefix THEN
    v_phone := v_country_code || REGEXP_REPLACE(v_phone, '^0', '');
  END IF;

  NEW.whatsapp_number := v_phone;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS normalize_store_whatsapp_destination ON public.store_settings;

CREATE TRIGGER normalize_store_whatsapp_destination
BEFORE INSERT OR UPDATE ON public.store_settings
FOR EACH ROW
EXECUTE FUNCTION public.normalize_store_whatsapp_destination();

UPDATE public.store_settings
SET whatsapp_number = whatsapp_number;
