// Seedream image generation via Volcengine Ark (火山引擎方舟).
// API: https://ark.cn-beijing.volces.com/api/v3/images/generations
// Endpoint shape is OpenAI-images-compatible with extensions for size, watermark, etc.
import type { ImageGenRequest, ImageGenResponse, ImageProvider } from './types';

const DEFAULT_MODEL = 'doubao-seedream-3-0-t2i-250415';

// Pricing per image (CNY) — Seedream 3.0 baseline. Quality tiers approximate.
const PRICE_PER_IMAGE = { draft: 0.2, standard: 0.4, hd: 0.6 } as const;

export class SeedreamProvider implements ImageProvider {
  readonly name = 'seedream';

  constructor(
    private apiKey: string,
    private baseUrl = 'https://ark.cn-beijing.volces.com/api/v3',
  ) {}

  async generate(req: ImageGenRequest): Promise<ImageGenResponse> {
    const t0 = Date.now();
    const quality = req.quality ?? 'standard';
    const body = {
      model: req.model ?? DEFAULT_MODEL,
      prompt: req.prompt,
      ...(req.negative_prompt ? { negative_prompt: req.negative_prompt } : {}),
      size: `${req.width}x${req.height}`,
      n: req.n ?? 1,
      ...(req.seed !== undefined ? { seed: req.seed } : {}),
      ...(req.reference_image_urls && req.reference_image_urls.length > 0
        ? { image: req.reference_image_urls[0] }
        : {}),
      watermark: false,
    };
    const res = await fetch(`${this.baseUrl}/images/generations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      throw new Error(`Seedream ${res.status}: ${await res.text()}`);
    }
    const json = (await res.json()) as SeedreamResponse;
    const n = json.data.length;
    return {
      images: json.data.map((d) => ({
        url: d.url,
        width: req.width,
        height: req.height,
        seed: d.seed,
      })),
      model: req.model ?? DEFAULT_MODEL,
      latency_ms: Date.now() - t0,
      cost_cny: PRICE_PER_IMAGE[quality] * n,
    };
  }
}

interface SeedreamResponse {
  data: Array<{ url: string; seed?: number }>;
}
