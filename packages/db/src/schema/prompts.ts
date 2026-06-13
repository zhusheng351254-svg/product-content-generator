import { boolean, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { blockTypeEnum, platformEnum } from './enums';

export const promptTemplates = pgTable('prompt_templates', {
  id: uuid('id').primaryKey().defaultRandom(),
  key: text('key').notNull(),
  platform: platformEnum('platform'),
  blockType: blockTypeEnum('block_type'),
  version: integer('version').notNull().default(1),
  systemPrompt: text('system_prompt').notNull(),
  userPromptTemplate: text('user_prompt_template').notNull(),
  modelDefault: text('model_default'),
  params: jsonb('params'),
  published: boolean('published').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type PromptTemplate = typeof promptTemplates.$inferSelect;
