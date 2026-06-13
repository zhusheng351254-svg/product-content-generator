import { jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { platformEnum } from './enums';

export const templates = pgTable('templates', {
  id: uuid('id').primaryKey().defaultRandom(),
  platform: platformEnum('platform').notNull(),
  name: text('name').notNull(),
  version: text('version').notNull().default('v1'),
  layout: jsonb('layout').notNull(),
  status: text('status').notNull().default('draft'), // 'draft' | 'published'
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type Template = typeof templates.$inferSelect;
