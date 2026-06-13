// Shared queue + job names between web (producer) and worker (consumer).
import type { Platform, BlockType } from './types';

export const QUEUES = {
  ingest: 'ingest',
  profile: 'profile',
  text: 'text',
  image: 'image',
  compose: 'compose',
} as const;

export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];

export interface IngestJobData {
  productId: string;
}

export interface ProfileJobData {
  productId: string;
  generationId: string;
}

export interface TextBlockJobData {
  generationId: string;
  blockId: string;
  platform: Platform;
  blockType: Exclude<BlockType, 'cover' | 'scene' | 'detail_long'>;
}

export interface ImageBlockJobData {
  generationId: string;
  blockId: string;
  platform: Platform;
  blockType: 'cover' | 'scene';
  briefSourceBlockId?: string; // description block that produced the brief
}

export interface ComposeJobData {
  generationId: string;
  blockId: string;
  platform: Platform;
}

export type JobDataByQueue = {
  ingest: IngestJobData;
  profile: ProfileJobData;
  text: TextBlockJobData;
  image: ImageBlockJobData;
  compose: ComposeJobData;
};
