import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db, schema } from '@app/db';

export const runtime = 'nodejs';

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const product = await db.query.products.findFirst({
    where: eq(schema.products.id, params.id),
  });
  if (!product) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const generations = await db.query.generations.findMany({
    where: eq(schema.generations.productId, product.id),
    orderBy: (g, { desc }) => [desc(g.startedAt)],
    limit: 1,
  });
  const latest = generations[0];

  const blocks = latest
    ? await db.query.generationBlocks.findMany({
        where: eq(schema.generationBlocks.generationId, latest.id),
      })
    : [];

  return NextResponse.json({
    product: {
      id: product.id,
      status: product.status,
      profile: product.profile,
    },
    generation: latest
      ? {
          id: latest.id,
          status: latest.status,
          cost_summary: latest.costSummary,
        }
      : null,
    blocks: blocks.map((b) => ({
      id: b.id,
      platform: b.platform,
      block_type: b.blockType,
      status: b.status,
      content: b.content,
      version: b.version,
      locked: b.locked,
    })),
  });
}
