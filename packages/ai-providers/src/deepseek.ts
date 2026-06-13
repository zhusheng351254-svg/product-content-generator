// DeepSeek text provider — OpenAI-compatible API.
// Auth: Bearer DEEPSEEK_API_KEY. Base: https://api.deepseek.com (no trailing /v1).
// Context cache: prefix match on system + user message prefix (≥ 4k tokens).
import type {
  TextCompletionRequest,
  TextCompletionResponse,
  TextProvider,
  TextStreamChunk,
  TextStreamRequest,
} from './types';

const DEFAULT_MODEL = 'deepseek-chat'; // V3 / V3.5 alias

// 截至 2025 年的报价（CNY / 1M token）。改价改这里。
const PRICE_INPUT_PER_MILLION = 2.0;
const PRICE_INPUT_CACHED_PER_MILLION = 0.5;
const PRICE_OUTPUT_PER_MILLION = 8.0;

function calcCost(usage: {
  prompt_tokens: number;
  completion_tokens: number;
  prompt_cache_hit_tokens?: number;
}): number {
  const cachedIn = usage.prompt_cache_hit_tokens ?? 0;
  const freshIn = usage.prompt_tokens - cachedIn;
  return (
    (freshIn * PRICE_INPUT_PER_MILLION) / 1_000_000 +
    (cachedIn * PRICE_INPUT_CACHED_PER_MILLION) / 1_000_000 +
    (usage.completion_tokens * PRICE_OUTPUT_PER_MILLION) / 1_000_000
  );
}

export class DeepSeekProvider implements TextProvider {
  readonly name = 'deepseek';

  constructor(
    private apiKey: string,
    private baseUrl = 'https://api.deepseek.com',
  ) {}

  async complete(req: TextCompletionRequest): Promise<TextCompletionResponse> {
    const t0 = Date.now();
    const body = this.buildBody(req, false);
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`DeepSeek ${res.status}: ${err}`);
    }
    const json = (await res.json()) as DeepSeekChatResponse;
    const text = json.choices[0]?.message?.content ?? '';
    const usage = json.usage;
    return {
      text,
      model: json.model,
      usage: {
        prompt_tokens: usage.prompt_tokens,
        completion_tokens: usage.completion_tokens,
        cached_tokens: usage.prompt_cache_hit_tokens,
      },
      latency_ms: Date.now() - t0,
      cached: (usage.prompt_cache_hit_tokens ?? 0) > 0,
      cost_cny: calcCost(usage),
    };
  }

  async *stream(req: TextStreamRequest): AsyncIterable<TextStreamChunk> {
    const t0 = Date.now();
    const body = this.buildBody(req, true);
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok || !res.body) {
      throw new Error(`DeepSeek stream ${res.status}: ${await res.text()}`);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let finalUsage: DeepSeekChatResponse['usage'] | undefined;
    let finalModel = req.model ?? DEFAULT_MODEL;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (data === '[DONE]') continue;
        try {
          const chunk = JSON.parse(data) as DeepSeekStreamChunk;
          const delta = chunk.choices[0]?.delta?.content ?? '';
          if (delta) yield { delta, done: false };
          if (chunk.usage) finalUsage = chunk.usage;
          if (chunk.model) finalModel = chunk.model;
        } catch {
          // ignore parse failure on heartbeat
        }
      }
    }
    yield {
      delta: '',
      done: true,
      usage: finalUsage
        ? {
            prompt_tokens: finalUsage.prompt_tokens,
            completion_tokens: finalUsage.completion_tokens,
            cached_tokens: finalUsage.prompt_cache_hit_tokens,
          }
        : undefined,
      cost_cny: finalUsage ? calcCost(finalUsage) : undefined,
    };
    void finalModel; // currently unused in chunk; kept for symmetry
    void t0;
  }

  private buildBody(req: TextCompletionRequest, stream: boolean) {
    const messages: Array<{ role: string; content: string }> = [];
    if (req.cache_prefix) {
      // DeepSeek cache prefix lives in system or first user message head.
      messages.push({ role: 'system', content: req.cache_prefix });
    }
    if (req.system) messages.push({ role: 'system', content: req.system });
    messages.push(...req.messages);
    return {
      model: req.model ?? DEFAULT_MODEL,
      messages,
      temperature: req.temperature ?? 0.4,
      max_tokens: req.max_tokens ?? 2048,
      stream,
      ...(req.json_mode ? { response_format: { type: 'json_object' } } : {}),
      ...(stream ? { stream_options: { include_usage: true } } : {}),
    };
  }
}

interface DeepSeekChatResponse {
  model: string;
  choices: Array<{ message: { content: string } }>;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    prompt_cache_hit_tokens?: number;
  };
}

interface DeepSeekStreamChunk {
  model?: string;
  choices: Array<{ delta: { content?: string } }>;
  usage?: DeepSeekChatResponse['usage'];
}
