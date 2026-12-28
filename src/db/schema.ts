import { doublePrecision, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/**
 * One row per browser profile. `party` and `box` hold Pocketling objects as
 * JSON (see src/game/battle.ts); `inventory` holds item counts.
 */
export const players = pgTable("players", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  posX: doublePrecision("pos_x").notNull(),
  posZ: doublePrecision("pos_z").notNull(),
  party: jsonb("party").$type<Record<string, unknown>[]>().notNull(),
  box: jsonb("box").$type<Record<string, unknown>[]>().notNull(),
  inventory: jsonb("inventory").$type<Record<string, number>>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
