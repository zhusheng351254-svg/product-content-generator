import { jsonb, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { platformEnum } from './enums';

export const platformSpecsTable = pgTable(
  'platform_specs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    platform: platformEnum('platform').notNull(),
    key: text('key').notNull(),
    valueJson: jsonb('value_json').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    uniqPlatformKey: unique('uniq_platform_key').on(table.platform, table.key),
  }),
);

export type PlatformSpecRow = typeof platformSpecsTable.$inferSelect;
