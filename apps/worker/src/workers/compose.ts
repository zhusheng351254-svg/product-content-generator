// ComposeWorker — synthesizes the platform's detail long image.
// MVP/P0: just emits a stub placeholder. Playwright HTML→PNG lands in P2.
import { Worker } from 'bullmq';
import { and, eq } from 'drizzle-orm';
import { db, schema } from '@app/db';
import { QUEUES, PLATFORM_SPECS, type ComposeJobData } from '@app/shared';
import { redis } from '../redis';
import { log } from '../log';

export function bootComposeWorker() {
  return new Worker<ComposeJobData>(
    QUEUES.compose,
    async (job) => {
      const { generationId, blockId, platform } = job.data;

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
        log.warn({ blockId }, 'compose.skip.notQueued');
        return;
      }

      log.info({ blockId, platform }, 'compose.start');
      const spec = PLATFORM_SPECS[platform];

      // P0 stub — placehold.co image at the right width.
      const url = `https://placehold.co/${spec.detail_image.width}x1500/eeeeee/333?text=Mock+Detail+${platform}`;

      const [asset] = await db
        .insert(schema.assets)
        .values({
          generationId,
          blockId,
          kind: 'composed',
          storagePath: url,
          width: spec.detail_image.width,
          height: 1500,
          mime: 'image/png',
          prompt: '[mock compose]',
          model: 'mock-compose',
        })
        .returning();

      await db
        .update(schema.generationBlocks)
        .set({
          content: {
            composed_asset_id: asset!.id,
            url,
            template_id: null,
            layout_snapshot: null,
          },
          status: 'ready',
          provider: 'mock-compose',
          updatedAt: new Date(),
        })
        .where(eq(schema.generationBlocks.id, blockId));

      // If all 36 blocks ready → mark generation+product ready
      const remaining = await db.query.generationBlocks.findMany({
        where: eq(schema.generationBlocks.generationId, generationId),
      });
      const allReady = remaining.every((b) => b.status === 'ready');
      if (allReady) {
        const generation = await db.query.generations.findFirst({
          where: eq(schema.generations.id, generationId),
        });
        if (generation) {
          await db
            .update(schema.generations)
            .set({ status: 'ready', finishedAt: new Date(), updatedAt: new Date() })
            .where(eq(schema.generations.id, generationId));
          await db
            .update(schema.products)
            .set({ status: 'ready', updatedAt: new Date() })
            .where(eq(schema.products.id, generation.productId));
          log.info({ generationId }, 'generation.ready');
        }
      }

      log.info({ blockId, platform }, 'compose.done');
    },
    { connection: redis, concurrency: 3 },
  );
}
