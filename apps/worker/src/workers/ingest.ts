// IngestWorker — first hop in the pipeline.
// MVP: just transitions product → profiling and enqueues the profile job.
// Real scraping/OCR plugs in here in P3.
import { Worker, Queue } from 'bullmq';
import { eq } from 'drizzle-orm';
import { db, schema } from '@app/db';
import { QUEUES, type IngestJobData } from '@app/shared';
import { redis } from '../redis';
import { log } from '../log';

export function bootIngestWorker(profileQueue: Queue) {
  return new Worker<IngestJobData>(
    QUEUES.ingest,
    async (job) => {
      const { productId } = job.data;
      log.info({ productId }, 'ingest.start');

      const product = await db.query.products.findFirst({
        where: eq(schema.products.id, productId),
      });
      if (!product) throw new Error(`product ${productId} not found`);

      // MVP: skip real scraping. Pretend we have raw_data.
      const fakeRaw = {
        from: product.sourceUrl ?? '(no url)',
        supplemental: product.supplementalText ?? '',
      };
      await db
        .update(schema.products)
        .set({ rawData: fakeRaw, status: 'profiling', updatedAt: new Date() })
        .where(eq(schema.products.id, productId));

      const [generation] = await db
        .insert(schema.generations)
        .values({ productId, status: 'profiling' })
        .returning();

      await profileQueue.add(
        'profile',
        { productId, generationId: generation!.id },
        {
          jobId: `profile:${generation!.id}`,
          attempts: 3,
          backoff: { type: 'exponential', delay: 2000 },
        },
      );

      log.info({ productId, generationId: generation!.id }, 'ingest.done');
    },
    { connection: redis, concurrency: 5 },
  );
}
