import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";
import { pgSsl } from "./db-ssl";

type DrizzleDb = ReturnType<typeof drizzle<typeof schema>>;
const globalForDb = globalThis as unknown as { _db: DrizzleDb | undefined };

function getDb(): DrizzleDb {
  if (globalForDb._db) return globalForDb._db;
  const url = process.env.DATABASE_URL;
  const pool = new Pool({
    connectionString: url,
    ssl: pgSsl(url),
    max: 5,
  });
  globalForDb._db = drizzle(pool, { schema });
  return globalForDb._db;
}

// Lazy proxy so importing this file never connects at build time.
export const db = new Proxy({} as DrizzleDb, {
  get(_, prop) {
    return (getDb() as unknown as Record<string | symbol, unknown>)[prop];
  },
});
