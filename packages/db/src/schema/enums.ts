import { pgEnum } from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', ['admin', 'operator']);

export const productStatusEnum = pgEnum('product_status', [
  'ingesting',
  'profiling',
  'generating',
  'ready',
  'failed',
  'cost_exceeded',
]);

export const sourceTypeEnum = pgEnum('source_type', ['url', 'screenshot', 'html', 'manual']);

export const platformEnum = pgEnum('platform', ['tb', 'jd', 'pdd', 'dy']);

export const blockTypeEnum = pgEnum('block_type', [
  'title',
  'selling_points',
  'description',
  'params',
  'sku_matrix',
  'price',
  'cover',
  'scene',
  'detail_long',
]);

export const blockStatusEnum = pgEnum('block_status', [
  'queued',
  'running',
  'ready',
  'failed',
  'locked',
]);

export const generationStatusEnum = pgEnum('generation_status', [
  'ingesting',
  'profiling',
  'generating',
  'ready',
  'failed',
  'cost_exceeded',
]);

export const assetKindEnum = pgEnum('asset_kind', [
  'cover',
  'scene',
  'param',
  'size_chart',
  'selling_point',
  'detail_long',
  'composed',
]);

export const providerKindEnum = pgEnum('provider_kind', ['text', 'vision', 'image']);

export const scrapeTargetEnum = pgEnum('scrape_target', [
  '1688',
  'jd',
  'tb',
  'pdd',
  'dy',
  'html',
]);

export const scrapeStatusEnum = pgEnum('scrape_status', [
  'queued',
  'running',
  'ready',
  'failed',
]);

export const productImageRoleEnum = pgEnum('product_image_role', [
  'reference',
  'white_bg',
  'detail',
]);
