import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

/** Wird geworfen, wenn keine Datenbank konfiguriert ist (z. B. `DATABASE_URL` fehlt). */
export class DatabaseUnavailableError extends Error {
  constructor() {
    super("DATABASE_URL is not set");
    this.name = "DatabaseUnavailableError";
  }
}

export const isDatabaseConfigured = () => Boolean(process.env.DATABASE_URL);

type Db = ReturnType<typeof drizzle>;

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
  __arenaNextJsDb?: Db;
};

/**
 * Liefert die Drizzle-Verbindung. Die Verbindung wird erst beim ersten Aufruf erstellt,
 * damit der Build ohne Datenbank durchläuft. Ohne `DATABASE_URL` wird
 * `DatabaseUnavailableError` geworfen; die API-Routen beantworten das mit 503.
 */
export function getDb(): Db {
  if (globalForDb.__arenaNextJsDb) return globalForDb.__arenaNextJsDb;
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new DatabaseUnavailableError();

  const pool =
    globalForDb.__arenaNextJsPostgresqlPool ??
    new Pool({
      connectionString: databaseUrl,
    });
  const db = drizzle(pool);

  if (process.env.NODE_ENV !== "production") {
    globalForDb.__arenaNextJsPostgresqlPool = pool;
    globalForDb.__arenaNextJsDb = db;
  }
  return db;
}
