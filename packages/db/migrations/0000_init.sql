CREATE TYPE "public"."asset_kind" AS ENUM('cover', 'scene', 'param', 'size_chart', 'selling_point', 'detail_long', 'composed');--> statement-breakpoint
CREATE TYPE "public"."block_status" AS ENUM('queued', 'running', 'ready', 'failed', 'locked');--> statement-breakpoint
CREATE TYPE "public"."block_type" AS ENUM('title', 'selling_points', 'description', 'params', 'sku_matrix', 'price', 'cover', 'scene', 'detail_long');--> statement-breakpoint
CREATE TYPE "public"."generation_status" AS ENUM('ingesting', 'profiling', 'generating', 'ready', 'failed', 'cost_exceeded');--> statement-breakpoint
CREATE TYPE "public"."platform" AS ENUM('tb', 'jd', 'pdd', 'dy');--> statement-breakpoint
CREATE TYPE "public"."product_image_role" AS ENUM('reference', 'white_bg', 'detail');--> statement-breakpoint
CREATE TYPE "public"."product_status" AS ENUM('ingesting', 'profiling', 'generating', 'ready', 'failed', 'cost_exceeded');--> statement-breakpoint
CREATE TYPE "public"."provider_kind" AS ENUM('text', 'vision', 'image');--> statement-breakpoint
CREATE TYPE "public"."scrape_status" AS ENUM('queued', 'running', 'ready', 'failed');--> statement-breakpoint
CREATE TYPE "public"."scrape_target" AS ENUM('1688', 'jd', 'tb', 'pdd', 'dy', 'html');--> statement-breakpoint
CREATE TYPE "public"."source_type" AS ENUM('url', 'screenshot', 'html', 'manual');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('admin', 'operator');--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"role" "user_role" DEFAULT 'operator' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "product_images" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_id" uuid NOT NULL,
	"storage_path" text NOT NULL,
	"role" "product_image_role" DEFAULT 'reference' NOT NULL,
	"width" integer,
	"height" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"status" "product_status" DEFAULT 'ingesting' NOT NULL,
	"source_type" "source_type" NOT NULL,
	"source_url" text,
	"supplemental_text" text,
	"cost_price" numeric(12, 2),
	"target_margin" numeric(5, 4),
	"profile" jsonb,
	"raw_data" jsonb,
	"error_log" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "block_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"block_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"content" jsonb NOT NULL,
	"refine_instruction" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "generation_blocks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"generation_id" uuid NOT NULL,
	"platform" "platform" NOT NULL,
	"block_type" "block_type" NOT NULL,
	"content" jsonb,
	"status" "block_status" DEFAULT 'queued' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"locked" boolean DEFAULT false NOT NULL,
	"provider" text,
	"tokens_in" integer DEFAULT 0 NOT NULL,
	"tokens_out" integer DEFAULT 0 NOT NULL,
	"image_count" integer DEFAULT 0 NOT NULL,
	"cost_cny" numeric(10, 4) DEFAULT '0' NOT NULL,
	"error_log" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uniq_gen_platform_blocktype" UNIQUE("generation_id","platform","block_type")
);
--> statement-breakpoint
CREATE TABLE "generations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_id" uuid NOT NULL,
	"status" "generation_status" DEFAULT 'ingesting' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"prompt_version_snapshot" text,
	"cost_summary" jsonb DEFAULT '{"tokens_in":0,"tokens_out":0,"image_count":0,"total_cny":0}'::jsonb NOT NULL,
	"error_log" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"generation_id" uuid,
	"block_id" uuid,
	"kind" "asset_kind" NOT NULL,
	"storage_path" text NOT NULL,
	"width" integer,
	"height" integer,
	"mime" text,
	"prompt" text,
	"model" text,
	"seed" bigint,
	"parent_asset_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "scrape_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_id" uuid NOT NULL,
	"target" "scrape_target" NOT NULL,
	"status" "scrape_status" DEFAULT 'queued' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"payload" jsonb,
	"result" jsonb,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "prompt_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"platform" "platform",
	"block_type" "block_type",
	"version" integer DEFAULT 1 NOT NULL,
	"system_prompt" text NOT NULL,
	"user_prompt_template" text NOT NULL,
	"model_default" text,
	"params" jsonb,
	"published" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "platform_specs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"platform" "platform" NOT NULL,
	"key" text NOT NULL,
	"value_json" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uniq_platform_key" UNIQUE("platform","key")
);
--> statement-breakpoint
CREATE TABLE "templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"platform" "platform" NOT NULL,
	"name" text NOT NULL,
	"version" text DEFAULT 'v1' NOT NULL,
	"layout" jsonb NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "provider_calls" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"block_id" uuid,
	"provider" text NOT NULL,
	"model" text NOT NULL,
	"kind" "provider_kind" NOT NULL,
	"prompt_hash" text,
	"cached" boolean DEFAULT false NOT NULL,
	"tokens_in" integer DEFAULT 0 NOT NULL,
	"tokens_out" integer DEFAULT 0 NOT NULL,
	"image_count" integer DEFAULT 0 NOT NULL,
	"latency_ms" integer DEFAULT 0 NOT NULL,
	"cost_cny" numeric(10, 4) DEFAULT '0' NOT NULL,
	"request" jsonb,
	"response" jsonb,
	"status" text DEFAULT 'ok' NOT NULL,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "product_images" ADD CONSTRAINT "product_images_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "block_versions" ADD CONSTRAINT "block_versions_block_id_generation_blocks_id_fk" FOREIGN KEY ("block_id") REFERENCES "public"."generation_blocks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "generation_blocks" ADD CONSTRAINT "generation_blocks_generation_id_generations_id_fk" FOREIGN KEY ("generation_id") REFERENCES "public"."generations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "generations" ADD CONSTRAINT "generations_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assets" ADD CONSTRAINT "assets_generation_id_generations_id_fk" FOREIGN KEY ("generation_id") REFERENCES "public"."generations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assets" ADD CONSTRAINT "assets_block_id_generation_blocks_id_fk" FOREIGN KEY ("block_id") REFERENCES "public"."generation_blocks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scrape_jobs" ADD CONSTRAINT "scrape_jobs_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provider_calls" ADD CONSTRAINT "provider_calls_block_id_generation_blocks_id_fk" FOREIGN KEY ("block_id") REFERENCES "public"."generation_blocks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "products_user_status_idx" ON "products" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "blocks_gen_idx" ON "generation_blocks" USING btree ("generation_id");--> statement-breakpoint
CREATE INDEX "provider_calls_prompt_hash_idx" ON "provider_calls" USING btree ("prompt_hash");