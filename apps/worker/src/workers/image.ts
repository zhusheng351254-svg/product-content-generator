// ImageWorker — generates one image block (cover/scene) for one platform.
import { Worker } from 'bullmq';
import { and, eq, sql } from 'drizzle-orm';
import { db, schema } from '@app/db';
import { QUEUES, PLATFORM_SPECS, type ImageBlockJobData } from '@app/shared';
import { getRegistry } from '@app/ai-providers';
import { redis } from '../redis';
import { log } from '../log';

export function bootImageWorker() {
  return new Worker<ImageBlockJobData>(
    QUEUES.image,
    async (job) => {
      const { generationId, blockId, platform, blockType } = job.data;

      const claimed = await db
        .update(schema.generationBlocks)
        .set({ status: 'running', updatedAt: new Date() })
        .where(
          and(
            eq(schema.generationBlocks.id, blockId),
            eq(schema.generationBlocks.status, 'queued'),
          ),
        )
        .returning();
      if (claimed.length === 0) {
        log.warn({ blockId }, 'image.skip.notQueued');
        return;
      }

      log.info({ blockId, platform, blockType }, 'image.start');

      const { registry, routing } = getRegistry();
      const provider = registry.image[routing.image_primary.provider];
      if (!provider) throw new Error('no image provider');

      const spec = PLATFORM_SPECS[platform];
      const resp = await provider.generate({
        model: routing.image_primary.model,
        prompt: `[MOCK ${platform}/${blockType}] product cover`,
        width: spec.cover_image.width,
        height: spec.cover_image.height,
        quality: 'draft',
      });

      const firstImage = resp.images[0]!;
      const [asset] = await db
        .insert(schema.assets)
        .values({
          generationId,
          blockId,
          kind: blockType === 'cover' ? 'cover' : 'scene',
          storagePath: firstImage.url, // P0 mock: use provider URL directly
          width: firstImage.width,
          height: firstImage.height,
          mime: 'image/png',
          prompt: `[MOCK ${platform}/${blockType}]`,
          model: provider.name,
          seed: firstImage.seed,
        })
        .returning();

      await db
        .update(schema.generationBlocks)
        .set({
          content: {
            asset_id: asset!.id,
            brief: { kind: blockType, prompt: 'mock', width: firstImage.width, height: firstImage.height },
            url: firstImage.url,
          },
          status: 'ready',
          provider: provider.name,
          imageCount: 1,
          costCny: resp.cost_cny.toString(),
          updatedAt: new Date(),
        })
        .where(eq(schema.generationBlocks.id, blockId));

      await db
        .update(schema.generations)
        .set({
          costSummary: sql`jsonb_set(
            jsonb_set(${schema.generations.costSummary}, '{image_count}',
              (COALESCE((${schema.generations.costSummary}->>'image_count')::int, 0) + 1)::text::jsonb),
            '{total_cny}',
            (COALESCE((${schema.generations.costSummary}->>'total_cny')::numeric, 0) + ${resp.cost_cny})::text::jsonb)`,
          updatedAt: new Date(),
        })
        .where(eq(schema.generations.id, generationId));

      log.info({ blockId, platform, blockType, cost: resp.cost_cny }, 'image.done');
    },
    { connection: redis, concurrency: 3 },
  );
}
