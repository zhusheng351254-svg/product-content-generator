// Producer-side BullMQ queues. Lazy singletons, reused across Route Handlers.
import { Queue } from 'bullmq';
import { QUEUES, type JobDataByQueue, type QueueName } from '@app/shared';
import { redis } from './redis';

declare global {
  // eslint-disable-next-line no-var
  var __queues: Partial<Record<QueueName, Queue>> | undefined;
}

const cache: Partial<Record<QueueName, Queue>> = global.__queues ?? {};
if (process.env.NODE_ENV !== 'production') global.__queues = cache;

export function getQueue<K extends QueueName>(name: K): Queue<JobDataByQueue[K]> {
  if (!cache[name]) {
    cache[name] = new Queue(name, { connection: redis });
  }
  return cache[name]! as Queue<JobDataByQueue[K]>;
}

export { QUEUES };
