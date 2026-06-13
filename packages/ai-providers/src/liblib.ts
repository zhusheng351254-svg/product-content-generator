// Liblib image generation — backup for Seedream.
// Liblib uses HMAC-SHA1 signed requests; sign URL has 5min lifetime.
// API ref: https://liblibai.com (商用 API) — fill out access/secret in .env.
import { createHmac, randomUUID } from 'node:crypto';
import type { ImageGenRequest, ImageGenResponse, ImageProvider } from './types';

const DEFAULT_MODEL_ID = 'liblib-default'; // configure per project

export class LiblibProvider implements ImageProvider {
  readonly name = 'liblib';

  constructor(
    private accessKey: string,
    private secretKey: string,
    private baseUrl = 'https://openapi.liblibai.cloud',
  ) {}

  async generate(req: ImageGenRequest): Promise<ImageGenResponse> {
    const t0 = Date.now();
    const path = '/api/generate/webui/text2img';
    const ts = Date.now().toString();
    const nonce = randomUUID().replace(/-/g, '').slice(0, 16);
    const signStr = `${path}&${ts}&${nonce}`;
    const sign = createHmac('sha1', this.secretKey).update(signStr).digest('base64');

    const submit = await fetch(
      `${this.baseUrl}${path}?AccessKey=${this.accessKey}&Signature=${encodeURIComponent(
        sign,
      )}&Timestamp=${ts}&SignatureNonce=${nonce}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateUuid: req.model ?? DEFAULT_MODEL_ID,
          generateParams: {
            prompt: req.prompt,
            negativePrompt: req.negative_prompt ?? '',
            width: req.width,
            height: req.height,
            imgCount: req.n ?? 1,
            ...(req.seed !== undefined ? { seed: req.seed } : {}),
          },
        }),
      },
    );
    if (!submit.ok) throw new Error(`Liblib submit ${submit.status}: ${await submit.text()}`);
    const submitJson = (await submit.json()) as { data: { generateUuid: string } };
    const uuid = submitJson.data.generateUuid;

    // Poll status — Liblib is async.
    const POLL_INTERVAL_MS = 2000;
    const TIMEOUT_MS = 120_000;
    const deadline = Date.now() + TIMEOUT_MS;
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
      const statusRes = await fetch(
        `${this.baseUrl}/api/generate/webui/status?AccessKey=${this.accessKey}&generateUuid=${uuid}`,
      );
      const statusJson = (await statusRes.json()) as {
        data: {
          generateStatus: number;
          images?: Array<{ imageUrl: string; seed: number }>;
        };
      };
      if (statusJson.data.generateStatus === 5 && statusJson.data.images) {
        return {
          images: statusJson.data.images.map((img) => ({
            url: img.imageUrl,
            width: req.width,
            height: req.height,
            seed: img.seed,
          })),
          model: req.model ?? DEFAULT_MODEL_ID,
          latency_ms: Date.now() - t0,
          cost_cny: 0.3 * statusJson.data.images.length,
        };
      }
      if (statusJson.data.generateStatus === 6) {
        throw new Error('Liblib generation failed');
      }
    }
    throw new Error('Liblib timeout');
  }
}
