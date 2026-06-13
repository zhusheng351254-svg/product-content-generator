// Qwen-VL via Aliyun DashScope OpenAI-compatible endpoint.
// Used for multimodal screenshot parsing (Taobao/PDD/Douyin).
import type { VisionProvider, VisionRequest, VisionResponse } from './types';

const DEFAULT_MODEL = 'qwen-vl-max-latest';

// Aliyun bills by token (in CNY per 1M tokens). VL multimodal is more expensive than text.
const PRICE_INPUT_PER_MILLION = 20.0;
const PRICE_OUTPUT_PER_MILLION = 60.0;

export class QwenVLProvider implements VisionProvider {
  readonly name = 'qwen-vl';

  constructor(
    private apiKey: string,
    private baseUrl = 'https://dashscope.aliyuncs.com/compatible-mode/v1',
  ) {}

  async analyze(req: VisionRequest): Promise<VisionResponse> {
    const t0 = Date.now();
    const userContent: Array<
      | { type: 'image_url'; image_url: { url: string } }
      | { type: 'text'; text: string }
    > = [
      ...req.image_urls.map((url) => ({
        type: 'image_url' as const,
        image_url: { url },
      })),
      { type: 'text' as const, text: req.prompt },
    ];
    const body = {
      model: req.model ?? DEFAULT_MODEL,
      messages: [
        ...(req.system ? [{ role: 'system', content: req.system }] : []),
        { role: 'user', content: userContent },
      ],
      max_tokens: req.max_tokens ?? 2048,
      ...(req.json_mode ? { response_format: { type: 'json_object' } } : {}),
    };
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      throw new Error(`QwenVL ${res.status}: ${await res.text()}`);
    }
    const json = (await res.json()) as QwenChatResponse;
    const text = json.choices[0]?.message?.content ?? '';
    const usage = json.usage;
    return {
      text,
      model: json.model,
      usage: {
        prompt_tokens: usage.prompt_tokens,
        completion_tokens: usage.completion_tokens,
      },
      latency_ms: Date.now() - t0,
      cost_cny:
        (usage.prompt_tokens * PRICE_INPUT_PER_MILLION) / 1_000_000 +
        (usage.completion_tokens * PRICE_OUTPUT_PER_MILLION) / 1_000_000,
    };
  }
}

interface QwenChatResponse {
  model: string;
  choices: Array<{ message: { content: string } }>;
  usage: { prompt_tokens: number; completion_tokens: number };
}
