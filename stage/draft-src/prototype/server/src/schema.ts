import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const drafts = sqliteTable("drafts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull().default(""),
  body: text("body").notNull().default(""),
  tempo: integer("tempo").notNull().default(92),
  loopBars: integer("loop_bars").notNull().default(4),
  beatsPerBar: integer("beats_per_bar").notNull().default(4),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
