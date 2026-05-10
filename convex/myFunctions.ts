import { v } from "convex/values";
import { query } from "./_generated/server";

// Placeholder � actual functions are in sessions.ts, messages.ts, artifacts.ts
export const listNumbers = query({
  args: { count: v.number() },
  handler: async (_ctx, _args) => {
    return { viewer: null as string | null, numbers: [] as number[] };
  },
});
