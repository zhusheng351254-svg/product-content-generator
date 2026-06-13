// AI Provider interfaces. All concrete providers must conform.
// Designed for hot-swap: registry routes by name, callers don't import concrete impls.

export type ProviderKind = 'text' | 'vision' | 'image';

export interface TokenUsage {
  prompt_tokens: number;
  completion_tokens: number;
  cached_tokens?: number;
}

export interface TextRequest {
  model?: string; // optional override; provider has a default
  system?: string;
  messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>;
  temperature?: number;
  max_tokens?: number;
  json_mode?: boolean;
  // Cache key — if provided, registry consults Redis before calling provider.
  cache_key?: string;
  // Stable prefix for native context cache (DeepSeek). Should be first in payload.
  cache_prefix?: string;
}

// Aliases retained for clarity at call sites; both point to the same shape.
export type TextCompletionRequest = TextRequest;
export type TextStreamRequest = TextRequest;

export interface TextCompletionResponse {
  text: string;
  model: string;
  usage: TokenUsage;
  latency_ms: number;
  cached: boolean;
  cost_cny: number;
}

export interface TextStreamChunk {
  delta: string;
  done: boolean;
  usage?: TokenUsage;
  cost_cny?: number;
}

export interface TextProvider {
  readonly name: string;
  complete(req: TextCompletionRequest): Promise<TextCompletionResponse>;
  stream(req: TextStreamRequest): AsyncIterable<TextStreamChunk>;
}

// ===== Vision =====
export interface VisionRequest {
  model?: string;
  image_urls: string[]; // remote URLs (provider may need data URIs — handled internally)
  prompt: string;
  system?: string;
  json_mode?: boolean;
  max_tokens?: number;
}

export interface VisionResponse {
  text: string;
  model: string;
  usage: TokenUsage;
  latency_ms: number;
  cost_cny: number;
}

export interface VisionProvider {
  readonly name: string;
  analyze(req: VisionRequest): Promise<VisionResponse>;
}

// ===== Image generation =====
export interface ImageGenRequest {
  model?: string;
  prompt: string;
  negative_prompt?: string;
  reference_image_urls?: string[]; // for image-to-image
  width: number;
  height: number;
  quality?: 'draft' | 'standard' | 'hd';
  seed?: number;
  n?: number;
}

export interface ImageGenResponse {
  images: Array<{
    url: string; // provider-hosted URL (caller is responsible for re-uploading to own Storage)
    width: number;
    height: number;
    seed?: number;
  }>;
  model: string;
  latency_ms: number;
  cost_cny: number;
}

export interface ImageProvider {
  readonly name: string;
  generate(req: ImageGenRequest): Promise<ImageGenResponse>;
}

// ===== Registry =====
export interface ProviderRegistry {
  text: Record<string, TextProvider>;
  vision: Record<string, VisionProvider>;
  image: Record<string, ImageProvider>;
}

// Default model routing — keyed by logical name, mapped to (provider, model).
export interface DefaultRouting {
  text_primary: { provider: string; model: string };
  text_backup: { provider: string; model: string };
  vision_primary: { provider: string; model: string };
  image_primary: { provider: string; model: string };
  image_backup: { provider: string; model: string };
}
