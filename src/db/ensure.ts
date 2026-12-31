import { sql } from "drizzle-orm";
import { getDb } from "@/db";

let ready: Promise<void> | null = null;

/** Creates the save game table on fresh databases (idempotent, once per process). */
export function ensureSchema(): Promise<void> {
  ready ??= (async () => {
    const db = getDb();
    await db.execute(sql`
      create table if not exists save_games (
        id uuid primary key default gen_random_uuid(),
        owner_token varchar(64) not null,
        slot integer not null,
        player_name varchar(32) not null,
        badges integer not null default 0,
        dex_caught integer not null default 0,
        play_seconds integer not null default 0,
        data jsonb not null,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      )
    `);
    await db.execute(sql`create unique index if not exists save_games_owner_slot_idx on save_games (owner_token, slot)`);
  })().catch((error) => {
    ready = null;
    throw error;
  });
  return ready;
}
