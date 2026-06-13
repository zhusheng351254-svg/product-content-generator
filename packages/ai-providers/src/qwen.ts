// Qwen-Max text provider — backup for DeepSeek.
// Same API style (OpenAI-compatible via DashScope compatible-mode).
import type {
  TextCompletionRequest,
  TextCompletionResponse,
  TextProvider,
  TextStreamChunk,
  TextStreamRequest,
} from './types';

const DEFAULT_MODEL = 'qwen-max-latest';
const PRICE_INPUT_PER_MILLION = 20.0;
const PRICE_OUTPUT_PER_MILLION = 60.0;

export class QwenTextProvider implements TextProvider {
  readonly name = 'qwen';

  constructor(
    private apiKey: string,
    private baseUrl = 'https://dashscope.aliyuncs.com/compatible-mode/v1',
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
    if (!res.ok) throw new Error(`Qwen ${res.status}: ${await res.text()}`);
    const json = (await res.json()) as {
      model: string;
      choices: Array<{ message: { content: string } }>;
      usage: { prompt_tokens: number; completion_tokens: number };
    };
    const usage = json.usage;
    return {
      text: json.choices[0]?.message?.content ?? '',
      model: json.model,
      usage: { prompt_tokens: usage.prompt_tokens, completion_tokens: usage.completion_tokens },
      latency_ms: Date.now() - t0,
      cached: false,
      cost_cny:
        (usage.prompt_tokens * PRICE_INPUT_PER_MILLION) / 1_000_000 +
        (usage.completion_tokens * PRICE_OUTPUT_PER_MILLION) / 1_000_000,
    };
  }

  async *stream(req: TextStreamRequest): AsyncIterable<TextStreamChunk> {
    // Stream impl mirrors DeepSeek. Kept here for parity but simplified.
    const body = this.buildBody(req, true);
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok || !res.body) throw new Error(`Qwen stream ${res.status}: ${await res.text()}`);
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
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
          const chunk = JSON.parse(data) as {
            choices?: Array<{ delta?: { content?: string } }>;
          };
          const delta = chunk.choices?.[0]?.delta?.content ?? '';
          if (delta) yield { delta, done: false };
        } catch {
          // ignore
        }
      }
    }
    yield { delta: '', done: true };
  }

  private buildBody(req: TextCompletionRequest, stream: boolean) {
    const messages: Array<{ role: string; content: string }> = [];
    if (req.system) messages.push({ role: 'system', content: req.system });
    messages.push(...req.messages);
    return {
      model: req.model ?? DEFAULT_MODEL,
      messages,
      temperature: req.temperature ?? 0.4,
      max_tokens: req.max_tokens ?? 2048,
      stream,
      ...(req.json_mode ? { response_format: { type: 'json_object' } } : {}),
    };
  }
}
