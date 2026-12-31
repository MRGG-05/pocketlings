import { integer, jsonb, pgTable, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";
import type { SaveData } from "../game/types";

export const saveGames = pgTable(
  "save_games",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerToken: varchar("owner_token", { length: 64 }).notNull(),
    slot: integer("slot").notNull(),
    playerName: varchar("player_name", { length: 32 }).notNull(),
    badges: integer("badges").notNull().default(0),
    dexCaught: integer("dex_caught").notNull().default(0),
    playSeconds: integer("play_seconds").notNull().default(0),
    data: jsonb("data").$type<SaveData>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("save_games_owner_slot_idx").on(table.ownerToken, table.slot)],
);
