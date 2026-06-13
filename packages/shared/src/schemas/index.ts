import { z } from 'zod';
import { PLATFORMS, BLOCK_TYPES } from '../types';

// Zod schemas — shared between frontend and backend. zod schema = source of truth for types.

export const PlatformSchema = z.enum(PLATFORMS);
export const BlockTypeSchema = z.enum(BLOCK_TYPES);

// ============ Input: create product ============
export const CreateProductInput = z.object({
  source_url: z.string().url().optional(),
  source_html: z.string().optional(),
  source_type: z.enum(['url', 'screenshot', 'html', 'manual']),
  supplemental_text: z.string().max(2000).optional(),
  cost_price: z.number().positive(),
  target_margin: z.number().min(0).max(5), // 0–500%
  user_image_urls: z.array(z.string().url()).max(10).optional(),
});
export type CreateProductInput = z.infer<typeof CreateProductInput>;

// ============ Product profile (LLM output) ============
export const ProductProfileSchema = z.object({
  category: z.string(),
  category_path: z.array(z.string()),
  brand: z.string().optional(),
  model: z.string().optional(),
  material: z.string().optional(),
  selling_points: z.array(
    z.object({
      text: z.string(),
      priority: z.number().int().min(1).max(10),
    }),
  ),
  target_audience: z.array(z.string()),
  use_cases: z.array(z.string()),
  specs: z.record(z.string()),
  variants: z.array(
    z.object({
      dimension: z.string(),
      options: z.array(z.string()),
    }),
  ),
  keywords: z.array(z.string()),
  notes: z.string().optional(),
});

// ============ Per-block content schemas ============
export const TitleBlockContent = z.object({
  title: z.string(),
  keyword_breakdown: z.array(
    z.object({
      word: z.string(),
      category: z.enum(['品类核心词', '风格词', '修饰词', '时效词', '品牌词']),
      reason: z.string(),
    }),
  ),
  reason: z.string(),
  self_check: z.object({
    length_ok: z.boolean(),
    forbidden_words_ok: z.boolean(),
    style_match_score: z.number().min(0).max(100),
  }),
});

export const SellingPointsBlockContent = z.object({
  points: z.array(
    z.object({
      headline: z.string(),
      body: z.string(),
      icon_hint: z.string().optional(),
    }),
  ),
});

export const DescriptionBlockContent = z.object({
  sections: z.array(
    z.object({
      kind: z.string(),
      title: z.string(),
      body: z.string(),
      image_brief: z
        .object({
          kind: z.string(),
          prompt: z.string(),
          width: z.number(),
          height: z.number(),
        })
        .optional(),
    }),
  ),
});

export const ParamsBlockContent = z.object({
  rows: z.array(
    z.object({
      label: z.string(),
      value: z.string(),
    }),
  ),
});

export const SkuMatrixBlockContent = z.object({
  dimensions: z.array(
    z.object({
      name: z.string(),
      options: z.array(z.string()),
    }),
  ),
  rows: z.array(
    z.object({
      sku_name: z.string(),
      variant_values: z.record(z.string()),
      price: z.number().positive(),
      stock: z.number().int().min(0),
      weight_g: z.number().positive(),
      barcode: z.string().optional(),
    }),
  ),
});

export const PriceBlockContent = z.object({
  tag_price: z.number().positive(), // 吊牌价
  strike_price: z.number().positive(), // 划线价
  list_price: z.number().positive(), // 日常售价
  coupon_price: z.number().positive(), // 券后价 / 活动价
  reasoning: z.string(),
  margin_at_coupon: z.number(), // 券后毛利率
});

export const ImageBlockContent = z.object({
  asset_id: z.string().uuid().optional(),
  brief: z.object({
    kind: z.string(),
    prompt: z.string(),
    composition_hint: z.string().optional(),
    width: z.number(),
    height: z.number(),
  }),
});

export const DetailLongBlockContent = z.object({
  composed_asset_id: z.string().uuid().optional(),
  template_id: z.string().uuid(),
  layout_snapshot: z.unknown(),
});

// ============ Refine input ============
export const RefineBlockInput = z.object({
  user_instruction: z.string().max(500).optional(),
  locked_block_ids: z.array(z.string().uuid()).default([]),
});
export type RefineBlockInput = z.infer<typeof RefineBlockInput>;
