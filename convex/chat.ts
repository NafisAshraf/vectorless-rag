/**
 * Chat entry point.
 *
 * sendMessage creates user + assistant messages and schedules the RAG action.
 */

import { v } from "convex/values";
import { mutation } from "./_generated/server";
import { internal } from "./_generated/api";

export const sendMessage = mutation({
  args: {
    sessionId: v.id("sessions"),
    content: v.string(),
    artifactIds: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();

    // Check if this is the very first message in the session (for auto-rename)
    const firstExisting = await ctx.db
      .query("messages")
      .withIndex("by_sessionId", (q) => q.eq("sessionId", args.sessionId))
      .first();
    const isFirstMessage = firstExisting === null;

    // Create user message
    await ctx.db.insert("messages", {
      sessionId: args.sessionId,
      role: "user",
      content: args.content,
      isStreaming: false,
      createdAt: now,
    });

    // Create empty assistant message (streaming placeholder)
    const assistantMessageId = await ctx.db.insert("messages", {
      sessionId: args.sessionId,
      role: "assistant",
      content: "",
      isStreaming: true,
      createdAt: now + 1,
    });

    // Bump session updatedAt
    await ctx.db.patch(args.sessionId, { updatedAt: now });

    // Schedule RAG action
    await ctx.scheduler.runAfter(0, internal.rag.runRag, {
      sessionId: args.sessionId,
      assistantMessageId,
      artifactIds: args.artifactIds,
    });

    // Auto-rename session after first message (parallel, non-blocking)
    if (isFirstMessage) {
      await ctx.scheduler.runAfter(0, internal.sessions.generateSessionTitle, {
        sessionId: args.sessionId,
        firstMessage: args.content,
      });
    }

    return assistantMessageId;
  },
});
