// Platform codes used throughout the system. Keep aligned with `platform_specs.platform`.
export const PLATFORMS = ['tb', 'jd', 'pdd', 'dy'] as const;
export type Platform = (typeof PLATFORMS)[number];

export const PLATFORM_NAMES: Record<Platform, string> = {
  tb: '淘宝/天猫',
  jd: '京东',
  pdd: '拼多多',
  dy: '抖音小店',
};

// Block types — every card in the workbench is one of these.
export const BLOCK_TYPES = [
  'title',
  'selling_points',
  'description',
  'params',
  'sku_matrix',
  'price',
  'cover',
  'scene',
  'detail_long',
] as const;
export type BlockType = (typeof BLOCK_TYPES)[number];

export const TEXT_BLOCKS: BlockType[] = [
  'title',
  'selling_points',
  'description',
  'params',
  'sku_matrix',
  'price',
];
export const IMAGE_BLOCKS: BlockType[] = ['cover', 'scene'];
export const COMPOSED_BLOCKS: BlockType[] = ['detail_long'];

export type BlockStatus = 'queued' | 'running' | 'ready' | 'failed' | 'locked';
export type GenerationStatus =
  | 'ingesting'
  | 'profiling'
  | 'generating'
  | 'ready'
  | 'failed'
  | 'cost_exceeded';
export type ProductStatus = GenerationStatus;

export type SourceType = 'url' | 'screenshot' | 'html' | 'manual';

// Unified product profile — the single intermediate representation that downstream
// per-platform generation feeds on. Avoids each platform reinterpreting raw_data.
export interface ProductProfile {
  category: string;
  category_path: string[];
  brand?: string;
  model?: string;
  material?: string;
  selling_points: Array<{ text: string; priority: number }>;
  target_audience: string[];
  use_cases: string[];
  specs: Record<string, string>;
  variants: Array<{
    dimension: string; // e.g. "color", "size", "capacity"
    options: string[];
  }>;
  keywords: string[];
  notes?: string;
}

// SKU matrix row — one physical variant.
export interface SkuRow {
  sku_name: string;
  variant_values: Record<string, string>; // e.g. {color: '茶卡棕', size: 'M'}
  price: number;
  stock: number;
  weight_g: number;
  barcode?: string;
}

// Image brief — output by text generation, consumed by image generation.
export interface ImageBrief {
  kind: 'cover' | 'scene' | 'param' | 'size_chart' | 'selling_point' | 'lifestyle';
  prompt: string;
  composition_hint?: string;
  width: number;
  height: number;
}

// Cost summary attached to each generation for monitoring.
export interface CostSummary {
  tokens_in: number;
  tokens_out: number;
  image_count: number;
  total_cny: number;
}
