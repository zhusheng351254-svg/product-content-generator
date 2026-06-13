import { relations } from 'drizzle-orm';
import { bigint, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { assetKindEnum } from './enums';
import { generations, generationBlocks } from './generations';

export const assets = pgTable('assets', {
  id: uuid('id').primaryKey().defaultRandom(),
  generationId: uuid('generation_id').references(() => generations.id, {
    onDelete: 'cascade',
  }),
  blockId: uuid('block_id').references(() => generationBlocks.id, {
    onDelete: 'cascade',
  }),
  kind: assetKindEnum('kind').notNull(),
  storagePath: text('storage_path').notNull(),
  width: integer('width'),
  height: integer('height'),
  mime: text('mime'),
  prompt: text('prompt'),
  model: text('model'),
  seed: bigint('seed', { mode: 'number' }),
  parentAssetId: uuid('parent_asset_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const assetsRelations = relations(assets, ({ one }) => ({
  generation: one(generations, { fields: [assets.generationId], references: [generations.id] }),
  block: one(generationBlocks, {
    fields: [assets.blockId],
    references: [generationBlocks.id],
  }),
}));

export type Asset = typeof assets.$inferSelect;
export type NewAsset = typeof assets.$inferInsert;
