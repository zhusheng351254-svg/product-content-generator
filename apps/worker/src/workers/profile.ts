// ProfileWorker — extracts the unified product_profile via LLM, then fans out
// per-platform per-block-type subtasks.
import { Worker, Queue } from 'bullmq';
import { eq } from 'drizzle-orm';
import { db, schema } from '@app/db';
import {
  QUEUES,
  PLATFORMS,
  type ImageBlockJobData,
  type ProfileJobData,
  type TextBlockJobData,
} from '@app/shared';
import { getRegistry } from '@app/ai-providers';
import { redis } from '../redis';
import { log } from '../log';

const TEXT_BLOCK_TYPES = [
  'title',
  'selling_points',
  'description',
  'params',
  'sku_matrix',
  'price',
] as const;
const IMAGE_BLOCK_TYPES = ['cover', 'scene'] as const;

export function bootProfileWorker(textQueue: Queue, imageQueue: Queue, composeQueue: Queue) {
  return new Worker<ProfileJobData>(
    QUEUES.profile,
    async (job) => {
      const { productId, generationId } = job.data;
      log.info({ productId, generationId }, 'profile.start');

      const product = await db.query.products.findFirst({
        where: eq(schema.products.id, productId),
      });
      if (!product) throw new Error(`product ${productId} not found`);

      // Call Mock text provider in json_mode to get a stub profile.
      const { registry, routing } = getRegistry();
      const provider = registry.text[routing.text_primary.provider];
      if (!provider) throw new Error('no text provider available');
      const resp = await provider.complete({
        model: routing.text_primary.model,
        json_mode: true,
        messages: [
          { role: 'user', content: `从以下竞品资料中抽取产品档案（JSON）：${JSON.stringify(product.rawData ?? {})}` },
        ],
      });
      const profile = JSON.parse(resp.text);

      await db
        .update(schema.products)
        .set({ profile, status: 'generating', updatedAt: new Date() })
        .where(eq(schema.products.id, productId));
      await db
        .update(schema.generations)
        .set({ status: 'generating', updatedAt: new Date() })
        .where(eq(schema.generations.id, generationId));

      // Pre-create all blocks (status=queued) so the UI can render the full grid.
      const blockRows = await db
        .insert(schema.generationBlocks)
        .values([
          ...PLATFORMS.flatMap((p) =>
            TEXT_BLOCK_TYPES.map((bt) => ({
              generationId,
              platform: p,
              blockType: bt,
              status: 'queued' as const,
            })),
          ),
          ...PLATFORMS.flatMap((p) =>
            IMAGE_BLOCK_TYPES.map((bt) => ({
              generationId,
              platform: p,
              blockType: bt,
              status: 'queued' as const,
            })),
          ),
          ...PLATFORMS.map((p) => ({
            generationId,
            platform: p,
            blockType: 'detail_long' as const,
            status: 'queued' as const,
          })),
        ])
        .returning();

      const byKey = new Map(
        blockRows.map((b) => [`${b.platform}:${b.blockType}`, b.id]),
      );

      // Fan out text jobs
      for (const p of PLATFORMS) {
        for (const bt of TEXT_BLOCK_TYPES) {
          const blockId = byKey.get(`${p}:${bt}`)!;
          const data: TextBlockJobData = {
            generationId,
            blockId,
            platform: p,
            blockType: bt,
          };
          await textQueue.add(`text:${p}:${bt}`, data, {
            jobId: `text:${blockId}`,
            attempts: 3,
            backoff: { type: 'exponential', delay: 2000 },
          });
        }
      }

      // Image jobs (depend on description, but for P0 mock we run unblocked)
      for (const p of PLATFORMS) {
        for (const bt of IMAGE_BLOCK_TYPES) {
          const blockId = byKey.get(`${p}:${bt}`)!;
          const data: ImageBlockJobData = {
            generationId,
            blockId,
            platform: p,
            blockType: bt,
            briefSourceBlockId: byKey.get(`${p}:description`),
          };
          await imageQueue.add(`image:${p}:${bt}`, data, {
            jobId: `image:${blockId}`,
            attempts: 3,
            backoff: { type: 'exponential', delay: 2000 },
            delay: 1500, // small lag so description (text) usually finishes first
          });
        }
      }

      // Compose jobs (depend on everything, but for P0 mock just delay)
      for (const p of PLATFORMS) {
        const blockId = byKey.get(`${p}:detail_long`)!;
        await composeQueue.add(
          `compose:${p}`,
          { generationId, blockId, platform: p },
          {
            jobId: `compose:${blockId}`,
            attempts: 2,
            delay: 4000,
          },
        );
      }

      log.info(
        { productId, generationId, blockCount: blockRows.length },
        'profile.fanout.done',
      );
    },
    { connection: redis, concurrency: 5 },
  );
}
