import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

let instance: NodePgDatabase | null = null;

/**
 * Connects on first use, not on import: `next build` imports the API routes and
 * must succeed without a database. Without DATABASE_URL every query throws and
 * the game falls back to the browser backup.
 */
function connect(): NodePgDatabase {
  if (instance) return instance;
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required");
  }
  const pool = globalForDb.__arenaNextJsPostgresqlPool ?? new Pool({ connectionString: databaseUrl });
  if (process.env.NODE_ENV !== "production") {
    globalForDb.__arenaNextJsPostgresqlPool = pool;
  }
  instance = drizzle(pool);
  return instance;
}

export const db = new Proxy({} as NodePgDatabase, {
  get(_target, property) {
    const real = connect();
    const value = Reflect.get(real, property);
    return typeof value === "function" ? value.bind(real) : value;
  },
});
