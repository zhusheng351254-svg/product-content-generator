import { NextResponse } from 'next/server';
import { redis } from '@/lib/redis';
import { db } from '@app/db';
import { sql } from 'drizzle-orm';

export const runtime = 'nodejs';

export async function GET() {
  const checks: Record<string, string> = {};
  try {
    await db.execute(sql`select 1`);
    checks.db = 'ok';
  } catch (e) {
    checks.db = `error: ${e instanceof Error ? e.message : 'unknown'}`;
  }
  try {
    await redis.ping();
    checks.redis = 'ok';
  } catch (e) {
    checks.redis = `error: ${e instanceof Error ? e.message : 'unknown'}`;
  }
  const ok = Object.values(checks).every((v) => v === 'ok');
  return NextResponse.json({ ok, checks }, { status: ok ? 200 : 503 });
}
