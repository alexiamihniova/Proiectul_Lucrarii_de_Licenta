-- Reverts 0004_allow_processing_requeue.sql: the trigger as in 0000_init.sql.
-- A document that is processing stays processing; none is moved by this script.
CREATE OR REPLACE FUNCTION documents_enforce_status_transition() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'queued' THEN
      RAISE EXCEPTION 'a document must be created in status "queued", got "%"', NEW.status
        USING ERRCODE = 'check_violation', CONSTRAINT = 'documents_status_transition';
    END IF;
    RETURN NEW;
  END IF;

  IF OLD.status = 'deleted' THEN
    RAISE EXCEPTION 'document % is deleted and cannot be changed', OLD.id
      USING ERRCODE = 'check_violation', CONSTRAINT = 'documents_status_transition';
  END IF;

  IF NEW.status = OLD.status OR NEW.status = 'deleted' THEN
    RETURN NEW;
  END IF;

  IF (OLD.status, NEW.status) IN (
    ('queued', 'processing'),
    ('processing', 'ready'),
    ('processing', 'error'),
    ('ready', 'queued'),
    ('error', 'queued')
  ) THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'invalid document status transition: % -> %', OLD.status, NEW.status
    USING ERRCODE = 'check_violation', CONSTRAINT = 'documents_status_transition';
END;
$$;
