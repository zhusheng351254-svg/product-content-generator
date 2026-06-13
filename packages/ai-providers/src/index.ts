// AI Provider Registry — single import point for all callers.
// Reads AI_PROVIDER_MODE: "mock" routes everything to mocks; "real" uses live providers.
import { Redis } from 'ioredis';
import { ResponseCache } from './cache';
import { DeepSeekProvider } from './deepseek';
import { LiblibProvider } from './liblib';
import { MockImageProvider, MockTextProvider, MockVisionProvider } from './mock';
import { QwenTextProvider } from './qwen';
import { QwenVLProvider } from './qwen-vl';
import { SeedreamProvider } from './seedream';
import type {
  DefaultRouting,
  ImageProvider,
  ProviderRegistry,
  TextProvider,
  VisionProvider,
} from './types';

export * from './types';
export { ResponseCache } from './cache';

export interface RegistryConfig {
  mode: 'mock' | 'real';
  redis?: Redis;
  env?: NodeJS.ProcessEnv;
}

export function createRegistry(config: RegistryConfig = { mode: 'mock' }): {
  registry: ProviderRegistry;
  routing: DefaultRouting;
  cache?: ResponseCache;
} {
  const env = config.env ?? process.env;
  const cache = config.redis ? new ResponseCache(config.redis) : undefined;

  if (config.mode === 'mock') {
    const text = new MockTextProvider();
    const vision = new MockVisionProvider();
    const image = new MockImageProvider();
    return {
      registry: {
        text: { mock: text },
        vision: { mock: vision },
        image: { mock: image },
      },
      routing: {
        text_primary: { provider: 'mock', model: 'mock-text-v1' },
        text_backup: { provider: 'mock', model: 'mock-text-v1' },
        vision_primary: { provider: 'mock', model: 'mock-vision-v1' },
        image_primary: { provider: 'mock', model: 'mock-image-v1' },
        image_backup: { provider: 'mock', model: 'mock-image-v1' },
      },
      cache,
    };
  }

  // Real mode
  const text: Record<string, TextProvider> = {};
  const vision: Record<string, VisionProvider> = {};
  const image: Record<string, ImageProvider> = {};

  if (env.DEEPSEEK_API_KEY) {
    text.deepseek = new DeepSeekProvider(
      env.DEEPSEEK_API_KEY,
      env.DEEPSEEK_BASE_URL ?? 'https://api.deepseek.com',
    );
  }
  if (env.DASHSCOPE_API_KEY) {
    text.qwen = new QwenTextProvider(
      env.DASHSCOPE_API_KEY,
      env.DASHSCOPE_BASE_URL ?? 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    );
    vision['qwen-vl'] = new QwenVLProvider(
      env.DASHSCOPE_API_KEY,
      env.DASHSCOPE_BASE_URL ?? 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    );
  }
  if (env.ARK_API_KEY) {
    image.seedream = new SeedreamProvider(
      env.ARK_API_KEY,
      env.ARK_BASE_URL ?? 'https://ark.cn-beijing.volces.com/api/v3',
    );
  }
  if (env.LIBLIB_ACCESS_KEY && env.LIBLIB_SECRET_KEY) {
    image.liblib = new LiblibProvider(env.LIBLIB_ACCESS_KEY, env.LIBLIB_SECRET_KEY);
  }

  return {
    registry: { text, vision, image },
    routing: {
      text_primary: { provider: 'deepseek', model: 'deepseek-chat' },
      text_backup: { provider: 'qwen', model: 'qwen-max-latest' },
      vision_primary: { provider: 'qwen-vl', model: 'qwen-vl-max-latest' },
      image_primary: { provider: 'seedream', model: 'doubao-seedream-3-0-t2i-250415' },
      image_backup: { provider: 'liblib', model: 'liblib-default' },
    },
    cache,
  };
}

// Lazy singleton — most callers use this.
let _instance: ReturnType<typeof createRegistry> | undefined;
export function getRegistry(): ReturnType<typeof createRegistry> {
  if (!_instance) {
    const mode = (process.env.AI_PROVIDER_MODE ?? 'mock') as 'mock' | 'real';
    _instance = createRegistry({ mode });
  }
  return _instance;
}
