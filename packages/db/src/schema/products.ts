import { relations } from 'drizzle-orm';
import {
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { productImageRoleEnum, productStatusEnum, sourceTypeEnum } from './enums';
import { users } from './users';

export const products = pgTable(
  'products',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    status: productStatusEnum('status').notNull().default('ingesting'),
    sourceType: sourceTypeEnum('source_type').notNull(),
    sourceUrl: text('source_url'),
    supplementalText: text('supplemental_text'),
    costPrice: numeric('cost_price', { precision: 12, scale: 2 }),
    targetMargin: numeric('target_margin', { precision: 5, scale: 4 }),
    profile: jsonb('profile'),
    rawData: jsonb('raw_data'),
    errorLog: text('error_log'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    userStatusIdx: index('products_user_status_idx').on(table.userId, table.status),
  }),
);

export const productImages = pgTable('product_images', {
  id: uuid('id').primaryKey().defaultRandom(),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id, { onDelete: 'cascade' }),
  storagePath: text('storage_path').notNull(),
  role: productImageRoleEnum('role').notNull().default('reference'),
  width: integer('width'),
  height: integer('height'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const productsRelations = relations(products, ({ many, one }) => ({
  user: one(users, { fields: [products.userId], references: [users.id] }),
  images: many(productImages),
}));

export const productImagesRelations = relations(productImages, ({ one }) => ({
  product: one(products, { fields: [productImages.productId], references: [products.id] }),
}));

export type Product = typeof products.$inferSelect;
export type NewProduct = typeof products.$inferInsert;
export type ProductImage = typeof productImages.$inferSelect;
