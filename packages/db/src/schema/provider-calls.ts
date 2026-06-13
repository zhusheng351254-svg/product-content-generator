import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { generationBlocks } from './generations';
import { providerKindEnum } from './enums';

export const providerCalls = pgTable(
  'provider_calls',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    blockId: uuid('block_id').references(() => generationBlocks.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull(),
    model: text('model').notNull(),
    kind: providerKindEnum('kind').notNull(),
    promptHash: text('prompt_hash'),
    cached: boolean('cached').notNull().default(false),
    tokensIn: integer('tokens_in').notNull().default(0),
    tokensOut: integer('tokens_out').notNull().default(0),
    imageCount: integer('image_count').notNull().default(0),
    latencyMs: integer('latency_ms').notNull().default(0),
    costCny: numeric('cost_cny', { precision: 10, scale: 4 }).notNull().default('0'),
    request: jsonb('request'),
    response: jsonb('response'),
    status: text('status').notNull().default('ok'), // 'ok' | 'error'
    error: text('error'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    promptHashIdx: index('provider_calls_prompt_hash_idx').on(table.promptHash),
  }),
);

export type ProviderCall = typeof providerCalls.$inferSelect;
