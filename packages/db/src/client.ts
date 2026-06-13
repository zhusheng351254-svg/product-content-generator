import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

// Single Postgres pool — reused by Next.js Route Handlers and Worker.
// In Next.js dev with HMR, attach to globalThis to survive reloads.
declare global {
  // eslint-disable-next-line no-var
  var __pgClient: ReturnType<typeof postgres> | undefined;
}

function makeClient() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL not set');
  return postgres(url, { max: 10, prepare: false });
}

const client = global.__pgClient ?? makeClient();
if (process.env.NODE_ENV !== 'production') global.__pgClient = client;

export const db = drizzle(client, { schema });
export type DB = typeof db;
export { schema };
