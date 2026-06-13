// Static seed of platform specs. At runtime these are read from `platform_specs` table,
// but this file is the source of truth for migrations and tests. Edit DB rows at runtime.
import type { Platform } from './types';

export interface PlatformSpec {
  title: {
    max_len: number;
    min_len: number;
    style_hint: string;
    forbidden_words: string[];
  };
  description: {
    sections: string[]; // ordered section names for the detail page template
    tone: string;
  };
  sku_naming: {
    style_hint: string;
    embed_keywords: boolean;
  };
  pricing: {
    commission_rate: number;
    typical_subsidy: number;
    common_price_points: number[]; // e.g. JD likes 9.9, 19.9, etc.
    style_hint: string;
  };
  cover_image: {
    width: number;
    height: number;
    max_size_mb: number;
    white_bg_required: boolean;
    text_area_ratio_max: number;
  };
  detail_image: {
    width: number;
    max_size_mb: number;
    max_height: number;
  };
}

export const PLATFORM_SPECS: Record<Platform, PlatformSpec> = {
  tb: {
    title: {
      max_len: 30,
      min_len: 20,
      style_hint: '卖点形容词前置，关键词堆砌为辅；不可有"最/第一/极致"等极限词',
      forbidden_words: ['最好', '第一', '极致', '国家级', '全球首发'],
    },
    description: {
      sections: ['hero', 'scene_story', 'selling_grid', 'param_table', 'guarantee', 'brand'],
      tone: '细腻、有温度、女性向用语为主',
    },
    sku_naming: {
      style_hint: '维度名 + 搜索词嵌入，例：M-法式碎花黑-显瘦修身',
      embed_keywords: true,
    },
    pricing: {
      commission_rate: 0.05,
      typical_subsidy: 0,
      common_price_points: [9.9, 19.9, 29.9, 39, 59, 79, 99, 129, 159, 199],
      style_hint: '建议留 8 折券空间，吊牌价 = 售价 ÷ 0.6',
    },
    cover_image: {
      width: 800,
      height: 800,
      max_size_mb: 3,
      white_bg_required: true,
      text_area_ratio_max: 0.15,
    },
    detail_image: { width: 790, max_size_mb: 3, max_height: 30000 },
  },
  jd: {
    title: {
      max_len: 30,
      min_len: 20,
      style_hint: '品牌 + 型号 + 关键参数前置；3C 风格，重事实、轻形容',
      forbidden_words: ['最好', '第一', '极致'],
    },
    description: {
      sections: ['hero', 'param_table', 'selling_grid', 'audience', 'brand', 'guarantee'],
      tone: '专业、精准、参数为王，男性向用语为主',
    },
    sku_naming: {
      style_hint: '维度名 + 型号编码，例：32G-DDR5-黑色',
      embed_keywords: false,
    },
    pricing: {
      commission_rate: 0.06,
      typical_subsidy: 0.05,
      common_price_points: [99, 199, 299, 399, 499, 599, 799, 999, 1299, 1599, 1999],
      style_hint: '京东常凑单价，建议尾数 9；预留 8 折券 + 平台百亿补贴空间',
    },
    cover_image: {
      width: 800,
      height: 800,
      max_size_mb: 5,
      white_bg_required: true,
      text_area_ratio_max: 0.1,
    },
    detail_image: { width: 750, max_size_mb: 5, max_height: 30000 },
  },
  pdd: {
    title: {
      max_len: 60,
      min_len: 30,
      style_hint: '利益点前置：包邮、特价、整箱、买一送一；价格敏感型用户',
      forbidden_words: ['最好', '第一', '极致'],
    },
    description: {
      sections: ['price_benefit', 'selling_6grid', 'testimonial', 'guarantee'],
      tone: '直白、利益化、强促销',
    },
    sku_naming: {
      style_hint: '维度 + 优惠词嵌入，例：3 件装-原价 99 现价 39',
      embed_keywords: true,
    },
    pricing: {
      commission_rate: 0.006,
      typical_subsidy: 0.1,
      common_price_points: [9.9, 14.9, 19.9, 29.9, 39, 49, 79, 99],
      style_hint: '主打低价，建议比淘宝低 15-25%，质厚补贴可叠加',
    },
    cover_image: {
      width: 800,
      height: 800,
      max_size_mb: 1,
      white_bg_required: false,
      text_area_ratio_max: 0.3,
    },
    detail_image: { width: 720, max_size_mb: 1, max_height: 20000 },
  },
  dy: {
    title: {
      max_len: 30,
      min_len: 15,
      style_hint: '场景/情绪钩子前置：夏天必备、学生党、闺蜜推荐；口语化',
      forbidden_words: ['最好', '第一', '极致'],
    },
    description: {
      sections: ['story_hero', 'scene_usage', 'emotion_selling', 'guarantee'],
      tone: '故事化、强情绪、弱参数；适合短视频引流',
    },
    sku_naming: {
      style_hint: '场景词 + 维度，例：闺蜜聚会款-茶卡棕',
      embed_keywords: true,
    },
    pricing: {
      commission_rate: 0.05,
      typical_subsidy: 0,
      common_price_points: [19.9, 29.9, 39.9, 59, 79, 99, 129, 159, 199],
      style_hint: '需预留达人佣金 20-25% 空间，售价 = 成本 × (1+毛利) ÷ (1−佣金率)',
    },
    cover_image: {
      width: 1080,
      height: 1440, // 3:4 vertical for short-video shop
      max_size_mb: 3,
      white_bg_required: false,
      text_area_ratio_max: 0.2,
    },
    detail_image: { width: 1080, max_size_mb: 3, max_height: 20000 },
  },
};

// Helper — get spec value by dotted key (used by prompt templates: {{spec.tb.title.max_len}})
export function getSpec(platform: Platform, path: string): unknown {
  const parts = path.split('.');
  let cursor: unknown = PLATFORM_SPECS[platform];
  for (const part of parts) {
    if (cursor && typeof cursor === 'object' && part in cursor) {
      cursor = (cursor as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return cursor;
}
