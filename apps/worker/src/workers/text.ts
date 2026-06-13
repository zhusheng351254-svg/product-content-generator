// TextWorker — generates one text block (title/desc/SKU/price/etc.) for one platform.
import { Worker } from 'bullmq';
import { and, eq, sql } from 'drizzle-orm';
import { db, schema } from '@app/db';
import { QUEUES, type TextBlockJobData } from '@app/shared';
import { getRegistry } from '@app/ai-providers';
import { redis } from '../redis';
import { log } from '../log';

export function bootTextWorker() {
  return new Worker<TextBlockJobData>(
    QUEUES.text,
    async (job) => {
      const { generationId, blockId, platform, blockType } = job.data;

      // Idempotency: atomic claim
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
        log.warn({ blockId }, 'text.skip.notQueued');
        return;
      }

      log.info({ blockId, platform, blockType }, 'text.start');

      const { registry, routing } = getRegistry();
      const provider = registry.text[routing.text_primary.provider];
      if (!provider) throw new Error('no text provider');

      const generation = await db.query.generations.findFirst({
        where: eq(schema.generations.id, generationId),
      });
      const product = generation
        ? await db.query.products.findFirst({
            where: eq(schema.products.id, generation.productId),
          })
        : null;

      const profile = product?.profile ?? {};
      const resp = await provider.complete({
        model: routing.text_primary.model,
        json_mode: true,
        cache_prefix: `<product_profile>${JSON.stringify(profile)}</product_profile>`,
        messages: [
          {
            role: 'user',
            content: `<task>为 ${platform} 平台生成 ${blockType}</task>`,
          },
        ],
      });

      let content: unknown;
      try {
        content = JSON.parse(resp.text);
      } catch {
        content = { raw: resp.text };
      }

      await db
        .update(schema.generationBlocks)
        .set({
          content,
          status: 'ready',
          provider: provider.name,
          tokensIn: resp.usage.prompt_tokens,
          tokensOut: resp.usage.completion_tokens,
          costCny: resp.cost_cny.toString(),
          updatedAt: new Date(),
        })
        .where(eq(schema.generationBlocks.id, blockId));

      // Accumulate cost on generation row
      await db
        .update(schema.generations)
        .set({
          costSummary: sql`jsonb_set(
            jsonb_set(
              jsonb_set(${schema.generations.costSummary}, '{tokens_in}',
                (COALESCE((${schema.generations.costSummary}->>'tokens_in')::int, 0) + ${resp.usage.prompt_tokens})::text::jsonb),
              '{tokens_out}',
              (COALESCE((${schema.generations.costSummary}->>'tokens_out')::int, 0) + ${resp.usage.completion_tokens})::text::jsonb),
            '{total_cny}',
            (COALESCE((${schema.generations.costSummary}->>'total_cny')::numeric, 0) + ${resp.cost_cny})::text::jsonb)`,
          updatedAt: new Date(),
        })
        .where(eq(schema.generations.id, generationId));

      log.info({ blockId, platform, blockType, cost: resp.cost_cny }, 'text.done');
    },
    { connection: redis, concurrency: 8 },
  );
}
