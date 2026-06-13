import { NextResponse } from 'next/server';
import { db, schema } from '@app/db';
import { schemas } from '@app/shared';
import { getQueue, QUEUES } from '@/lib/queue';
import { eq } from 'drizzle-orm';

export const runtime = 'nodejs';

// MVP: while there's no Auth yet, mint a single "demo" user once for dev.
async function getOrCreateDemoUser() {
  const existing = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.email, 'demo@local'))
    .limit(1);
  if (existing[0]) return existing[0];
  const inserted = await db
    .insert(schema.users)
    .values({ email: 'demo@local', role: 'admin' })
    .returning();
  return inserted[0]!;
}

export async function POST(req: Request) {
  const json = await req.json();
  const parsed = schemas.CreateProductInput.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'bad request', issues: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const input = parsed.data;
  const user = await getOrCreateDemoUser();

  const [product] = await db
    .insert(schema.products)
    .values({
      userId: user.id,
      status: 'ingesting',
      sourceType: input.source_type,
      sourceUrl: input.source_url,
      supplementalText: input.supplemental_text,
      costPrice: input.cost_price.toString(),
      targetMargin: input.target_margin.toString(),
    })
    .returning();

  await getQueue(QUEUES.ingest).add(
    'ingest',
    { productId: product!.id },
    {
      jobId: `ingest:${product!.id}`,
      removeOnComplete: { age: 86400, count: 1000 },
      removeOnFail: { age: 86400 * 7 },
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 },
    },
  );

  return NextResponse.json({ product_id: product!.id });
}
