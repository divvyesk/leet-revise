import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema.js';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is not set. Copy .env.example to .env.local.');
}

// Neon's pooled endpoint runs pgbouncer in transaction mode, which cannot hold
// server-side prepared statements across checkouts.
const client =
  globalThis.__leetReviseSql ??
  postgres(connectionString, { prepare: false, max: 10 });

if (process.env.NODE_ENV !== 'production') {
  globalThis.__leetReviseSql = client;
}

export const db = drizzle(client, { schema });
export { schema, client as sql };
