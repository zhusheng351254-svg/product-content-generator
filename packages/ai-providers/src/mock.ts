// Mock providers used in P0 and tests. Return deterministic stub data so the
// end-to-end pipeline can be exercised without burning real-API CNY.
import type {
  ImageGenRequest,
  ImageGenResponse,
  ImageProvider,
  TextCompletionRequest,
  TextCompletionResponse,
  TextProvider,
  TextStreamChunk,
  TextStreamRequest,
  VisionProvider,
  VisionRequest,
  VisionResponse,
} from './types';

const SAMPLE_PROFILE_JSON = JSON.stringify({
  category: '保温杯',
  category_path: ['家居生活', '水具', '保温杯'],
  brand: 'Mock 牌',
  model: 'M-500',
  material: '316L 不锈钢',
  selling_points: [
    { text: '24h 保温', priority: 10 },
    { text: '316L 食品级内胆', priority: 9 },
    { text: '一键弹盖', priority: 7 },
    { text: '500ml 大容量', priority: 8 },
    { text: '24h 保冷', priority: 6 },
  ],
  target_audience: ['上班族', '学生党', '宝妈'],
  use_cases: ['通勤', '办公室', '校园', '健身'],
  specs: { 容量: '500ml', 内胆: '316L', 颜色: '茶卡棕/雾霾黑', 重量: '320g' },
  variants: [
    { dimension: 'color', options: ['茶卡棕', '雾霾黑', '珍珠白'] },
    { dimension: 'capacity', options: ['350ml', '500ml', '750ml'] },
  ],
  keywords: ['316保温杯', '24小时保温', '大容量保温杯', '通勤保温杯'],
});

function fakeContent(req: TextCompletionRequest): string {
  // If json_mode, return a stub matching some schema; otherwise return marker text.
  if (req.json_mode) {
    return SAMPLE_PROFILE_JSON;
  }
  return `[MOCK] ${req.messages[req.messages.length - 1]?.content?.slice(0, 80) ?? 'no input'}`;
}

export class MockTextProvider implements TextProvider {
  readonly name = 'mock-text';

  async complete(req: TextCompletionRequest): Promise<TextCompletionResponse> {
    await new Promise((r) => setTimeout(r, 150));
    const text = fakeContent(req);
    return {
      text,
      model: req.model ?? 'mock-text-v1',
      usage: { prompt_tokens: 100, completion_tokens: 50 },
      latency_ms: 150,
      cached: false,
      cost_cny: 0,
    };
  }

  async *stream(req: TextStreamRequest): AsyncIterable<TextStreamChunk> {
    const full = fakeContent(req);
    const tokens = full.split(/(\s+)/);
    for (const t of tokens) {
      await new Promise((r) => setTimeout(r, 30));
      yield { delta: t, done: false };
    }
    yield {
      delta: '',
      done: true,
      usage: { prompt_tokens: 100, completion_tokens: tokens.length },
      cost_cny: 0,
    };
  }
}

export class MockVisionProvider implements VisionProvider {
  readonly name = 'mock-vision';

  async analyze(req: VisionRequest): Promise<VisionResponse> {
    await new Promise((r) => setTimeout(r, 200));
    return {
      text: req.json_mode
        ? SAMPLE_PROFILE_JSON
        : `[MOCK-VISION] received ${req.image_urls.length} images: ${req.prompt.slice(0, 60)}`,
      model: 'mock-vision-v1',
      usage: { prompt_tokens: 4000, completion_tokens: 800 },
      latency_ms: 200,
      cost_cny: 0,
    };
  }
}

export class MockImageProvider implements ImageProvider {
  readonly name = 'mock-image';

  async generate(req: ImageGenRequest): Promise<ImageGenResponse> {
    await new Promise((r) => setTimeout(r, 500));
    const n = req.n ?? 1;
    // Use placehold.co so dev URLs render real images in the UI.
    return {
      images: Array.from({ length: n }, (_, i) => ({
        url: `https://placehold.co/${req.width}x${req.height}/png?text=MOCK+${encodeURIComponent(
          req.prompt.slice(0, 20),
        )}+${i}`,
        width: req.width,
        height: req.height,
        seed: req.seed ?? Math.floor(Math.random() * 1e9),
      })),
      model: 'mock-image-v1',
      latency_ms: 500,
      cost_cny: 0,
    };
  }
}
