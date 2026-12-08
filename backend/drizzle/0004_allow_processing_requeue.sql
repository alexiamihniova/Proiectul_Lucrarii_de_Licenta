-- Segment 3B (llm.md §14): a worker that is told to stop while its document waits for the rate
-- limiter hands the document back to the queue. New cell of the state table: processing -> queued
-- (event "processing_interrupted"). Everything else of the trigger is unchanged.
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
    ('processing', 'queued'),
    ('ready', 'queued'),
    ('error', 'queued')
  ) THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'invalid document status transition: % -> %', OLD.status, NEW.status
    USING ERRCODE = 'check_violation', CONSTRAINT = 'documents_status_transition';
END;
$$;
