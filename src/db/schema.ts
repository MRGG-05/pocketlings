import { jsonb, pgTable, timestamp, varchar } from "drizzle-orm/pg-core";

/** Ein Spielstand pro Browser-Slot (zufällige UUID im localStorage). */
export const saves = pgTable("saves", {
  slot: varchar("slot", { length: 36 }).primaryKey(),
  data: jsonb("data").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
