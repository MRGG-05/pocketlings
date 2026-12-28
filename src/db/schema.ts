import { jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const saves = pgTable("saves", {
  playerId: text("player_id").primaryKey(),
  data: jsonb("data").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
