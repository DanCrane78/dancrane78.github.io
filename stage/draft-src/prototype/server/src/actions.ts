import { defineAction, z, type ActionsModule } from "@hatch/space-sdk";
import { desc, eq } from "drizzle-orm";
import * as schema from "./schema";

const draftShape = z.object({
  id: z.number(),
  title: z.string(),
  body: z.string(),
  tempo: z.number(),
  loopBars: z.number(),
  beatsPerBar: z.number(),
  updatedAt: z.string(),
});

type DraftRow = typeof schema.drafts.$inferSelect;

function toDraft(row: DraftRow): z.infer<typeof draftShape> {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    tempo: row.tempo,
    loopBars: row.loopBars,
    beatsPerBar: row.beatsPerBar,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export const Actions = {
  listDrafts: defineAction({
    description: "Lists saved lyric drafts, most recently edited first.",
    request: z.object({}),
    response: z.object({ drafts: z.array(draftShape) }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.drafts)
        .orderBy(desc(schema.drafts.updatedAt))
        .limit(50);
      return { drafts: rows.map(toDraft) };
    },
  }),

  saveDraft: defineAction({
    description:
      "Autosaves a lyric draft, creating it on first save and updating it after that.",
    request: z.object({
      id: z.number().int().positive().nullable(),
      title: z.string().max(120),
      body: z.string().max(50000),
      tempo: z.number().int().min(40).max(240),
      loopBars: z.number().int().min(1).max(16),
      beatsPerBar: z.number().int().min(2).max(6),
    }),
    response: z.object({ draft: draftShape }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const values = {
        title: args.title,
        body: args.body,
        tempo: args.tempo,
        loopBars: args.loopBars,
        beatsPerBar: args.beatsPerBar,
        updatedAt: new Date(),
      };
      let row: DraftRow | undefined;
      if (args.id != null) {
        const existing = await db
          .select()
          .from(schema.drafts)
          .where(eq(schema.drafts.id, args.id))
          .limit(1);
        if (existing[0]) {
          const updated = await db
            .update(schema.drafts)
            .set(values)
            .where(eq(schema.drafts.id, args.id))
            .returning();
          row = updated[0];
        }
      }
      if (!row) {
        const inserted = await db
          .insert(schema.drafts)
          .values(values)
          .returning();
        row = inserted[0];
      }
      if (!row) throw new Error("couldn't save. try again.");
      ctx.invalidateQueries();
      return { draft: toDraft(row) };
    },
  }),

  deleteDraft: defineAction({
    description: "Deletes one saved lyric draft for good.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.drafts).where(eq(schema.drafts.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
