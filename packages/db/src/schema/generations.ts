import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import {
  blockStatusEnum,
  blockTypeEnum,
  generationStatusEnum,
  platformEnum,
} from './enums';
import { products } from './products';

export const generations = pgTable('generations', {
  id: uuid('id').primaryKey().defaultRandom(),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id, { onDelete: 'cascade' }),
  status: generationStatusEnum('status').notNull().default('ingesting'),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp('finished_at', { withTimezone: true }),
  promptVersionSnapshot: text('prompt_version_snapshot'),
  costSummary: jsonb('cost_summary')
    .notNull()
    .default(sql`'{"tokens_in":0,"tokens_out":0,"image_count":0,"total_cny":0}'::jsonb`),
  errorLog: text('error_log'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const generationBlocks = pgTable(
  'generation_blocks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    generationId: uuid('generation_id')
      .notNull()
      .references(() => generations.id, { onDelete: 'cascade' }),
    platform: platformEnum('platform').notNull(),
    blockType: blockTypeEnum('block_type').notNull(),
    content: jsonb('content'),
    status: blockStatusEnum('status').notNull().default('queued'),
    version: integer('version').notNull().default(1),
    locked: boolean('locked').notNull().default(false),
    provider: text('provider'),
    tokensIn: integer('tokens_in').notNull().default(0),
    tokensOut: integer('tokens_out').notNull().default(0),
    imageCount: integer('image_count').notNull().default(0),
    costCny: numeric('cost_cny', { precision: 10, scale: 4 }).notNull().default('0'),
    errorLog: text('error_log'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    uniqGenPlatformType: unique('uniq_gen_platform_blocktype').on(
      table.generationId,
      table.platform,
      table.blockType,
    ),
    genIdx: index('blocks_gen_idx').on(table.generationId),
  }),
);

export const blockVersions = pgTable('block_versions', {
  id: uuid('id').primaryKey().defaultRandom(),
  blockId: uuid('block_id')
    .notNull()
    .references(() => generationBlocks.id, { onDelete: 'cascade' }),
  version: integer('version').notNull(),
  content: jsonb('content').notNull(),
  refineInstruction: text('refine_instruction'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const generationsRelations = relations(generations, ({ one, many }) => ({
  product: one(products, { fields: [generations.productId], references: [products.id] }),
  blocks: many(generationBlocks),
}));

export const generationBlocksRelations = relations(generationBlocks, ({ one, many }) => ({
  generation: one(generations, {
    fields: [generationBlocks.generationId],
    references: [generations.id],
  }),
  versions: many(blockVersions),
}));

export const blockVersionsRelations = relations(blockVersions, ({ one }) => ({
  block: one(generationBlocks, {
    fields: [blockVersions.blockId],
    references: [generationBlocks.id],
  }),
}));

export type Generation = typeof generations.$inferSelect;
export type NewGeneration = typeof generations.$inferInsert;
export type GenerationBlock = typeof generationBlocks.$inferSelect;
export type NewGenerationBlock = typeof generationBlocks.$inferInsert;
export type BlockVersion = typeof blockVersions.$inferSelect;
