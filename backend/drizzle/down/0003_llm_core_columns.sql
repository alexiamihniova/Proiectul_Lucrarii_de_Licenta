-- Reverts 0003_llm_core_columns.sql.
-- Concepts made by the classic method are kept and relabelled 'model': the old check does not know 'classic'.
ALTER TABLE "concepts" DROP CONSTRAINT IF EXISTS "concepts_origin_check";
UPDATE "concepts" SET "origin" = 'model' WHERE "origin" = 'classic';
ALTER TABLE "concepts" ADD CONSTRAINT "concepts_origin_check" CHECK ("concepts"."origin" in ('model', 'manual'));
ALTER TABLE "concepts" DROP COLUMN IF EXISTS "active";
ALTER TABLE "llm_calls" DROP COLUMN IF EXISTS "prompt_version";
ALTER TABLE "documents" DROP CONSTRAINT IF EXISTS "documents_analysis_method_check";
ALTER TABLE "documents" DROP COLUMN IF EXISTS "analysis_method";
