ALTER TABLE "concepts" DROP CONSTRAINT "concepts_origin_check";--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN "analysis_method" varchar(10) DEFAULT 'llm' NOT NULL;--> statement-breakpoint
ALTER TABLE "concepts" ADD COLUMN "active" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "llm_calls" ADD COLUMN "prompt_version" varchar(40);--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_analysis_method_check" CHECK ("documents"."analysis_method" in ('llm', 'classic'));--> statement-breakpoint
ALTER TABLE "concepts" ADD CONSTRAINT "concepts_origin_check" CHECK ("concepts"."origin" in ('model', 'manual', 'classic'));