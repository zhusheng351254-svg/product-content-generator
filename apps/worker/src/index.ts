// Worker entrypoint. Boots all BullMQ workers.
import 'dotenv/config';
import { Queue } from 'bullmq';
import { QUEUES } from '@app/shared';
import { redis } from './redis';
import { log } from './log';
import { bootIngestWorker } from './workers/ingest';
import { bootProfileWorker } from './workers/profile';
import { bootTextWorker } from './workers/text';
import { bootImageWorker } from './workers/image';
import { bootComposeWorker } from './workers/compose';

async function main() {
  log.info({ mode: process.env.AI_PROVIDER_MODE ?? 'mock' }, 'worker.boot');

  const profileQueue = new Queue(QUEUES.profile, { connection: redis });
  const textQueue = new Queue(QUEUES.text, { connection: redis });
  const imageQueue = new Queue(QUEUES.image, { connection: redis });
  const composeQueue = new Queue(QUEUES.compose, { connection: redis });

  const workers = [
    bootIngestWorker(profileQueue),
    bootProfileWorker(textQueue, imageQueue, composeQueue),
    bootTextWorker(),
    bootImageWorker(),
    bootComposeWorker(),
  ];

  workers.forEach((w) => {
    w.on('failed', (job, err) => {
      log.error(
        { queue: w.name, jobId: job?.id, err: err.message },
        'worker.job.failed',
      );
    });
    w.on('completed', (job) => {
      log.debug({ queue: w.name, jobId: job.id }, 'worker.job.completed');
    });
  });

  log.info({ count: workers.length }, 'worker.ready');

  const shutdown = async () => {
    log.info('worker.shutdown');
    await Promise.all(workers.map((w) => w.close()));
    await Promise.all([profileQueue.close(), textQueue.close(), imageQueue.close(), composeQueue.close()]);
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  log.error({ err: err.message, stack: err.stack }, 'worker.fatal');
  process.exit(1);
});
