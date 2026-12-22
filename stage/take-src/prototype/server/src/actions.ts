import { defineAction, z, type ActionsModule } from "@hatch/space-sdk";

// take. runs entirely on the phone: local instrumental, camera and mic,
// local download/share. Nothing is uploaded, so the server only reports
// that the prototype is ready.
export const Actions = {
  status: defineAction({
    description: "Reports that take. is ready; all recording happens locally on the phone.",
    request: z.object({}),
    response: z.object({ ok: z.boolean(), localOnly: z.boolean() }),
    async handler() {
      return { ok: true, localOnly: true };
    },
  }),
} satisfies ActionsModule;
