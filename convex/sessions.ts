import { v } from "convex/values";
import {
  mutation,
  query,
  internalMutation,
  internalAction,
} from "./_generated/server";
import { internal } from "./_generated/api";
import { llmCompletion } from "./lib/llm";

export const listSessions = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("sessions").order("desc").take(200);
  },
});

export const getSession = query({
  args: { sessionId: v.id("sessions") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.sessionId);
  },
});

export const createSession = mutation({
  args: { name: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const now = Date.now();
    const sessionId = await ctx.db.insert("sessions", {
      name: args.name ?? "New Chat",
      updatedAt: now,
      selectedArtifactIds: [],
    });
    return sessionId;
  },
});

export const renameSession = mutation({
  args: { sessionId: v.id("sessions"), name: v.string() },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.sessionId, {
      name: args.name,
      updatedAt: Date.now(),
    });
  },
});

export const deleteSession = mutation({
  args: { sessionId: v.id("sessions") },
  handler: async (ctx, args) => {
    // Delete all messages for this session in batches
    let batch = await ctx.db
      .query("messages")
      .withIndex("by_sessionId", (q) => q.eq("sessionId", args.sessionId))
      .take(64);
    while (batch.length > 0) {
      for (const msg of batch) {
        await ctx.db.delete(msg._id);
      }
      batch = await ctx.db
        .query("messages")
        .withIndex("by_sessionId", (q) => q.eq("sessionId", args.sessionId))
        .take(64);
    }
    await ctx.db.delete(args.sessionId);
  },
});

export const updateSelectedArtifacts = mutation({
  args: {
    sessionId: v.id("sessions"),
    selectedArtifactIds: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.sessionId, {
      selectedArtifactIds: args.selectedArtifactIds,
      updatedAt: Date.now(),
    });
  },
});

// Internal version callable from HTTP actions
export const createSessionInternal = internalMutation({
  args: { name: v.string() },
  handler: async (ctx, args) => {
    const now = Date.now();
    return await ctx.db.insert("sessions", {
      name: args.name,
      updatedAt: now,
      selectedArtifactIds: [],
    });
  },
});

// Internal rename callable from actions
export const renameSessionInternal = internalMutation({
  args: { sessionId: v.id("sessions"), name: v.string() },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.sessionId, {
      name: args.name,
      updatedAt: Date.now(),
    });
  },
});

// Auto-generate a session title after the first message
export const generateSessionTitle = internalAction({
  args: {
    sessionId: v.id("sessions"),
    firstMessage: v.string(),
  },
  handler: async (ctx, args) => {
    const prompt =
      `Respond with only a short chat title of 4 to 6 words (no quotes, no trailing punctuation) ` +
      `that summarizes this question or request: ${args.firstMessage}`;
    try {
      const raw = await llmCompletion(prompt);
      const title = raw
        .trim()
        .replace(/^["'`]+|["'`]+$/g, "")
        .trim();
      if (title) {
        await ctx.runMutation(internal.sessions.renameSessionInternal, {
          sessionId: args.sessionId,
          name: title,
        });
      }
    } catch {
      // Silently ignore rename errors — not critical
    }
  },
});
