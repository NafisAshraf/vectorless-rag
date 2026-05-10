import { v } from "convex/values";
import {
  mutation,
  query,
  internalMutation,
  internalQuery,
} from "./_generated/server";

export const listMessages = query({
  args: { sessionId: v.id("sessions") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("messages")
      .withIndex("by_sessionId", (q) => q.eq("sessionId", args.sessionId))
      .order("asc")
      .take(500);
  },
});

export const listMessagesBySessionInternal = internalQuery({
  args: { sessionId: v.id("sessions") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("messages")
      .withIndex("by_sessionId", (q) => q.eq("sessionId", args.sessionId))
      .order("asc")
      .take(500);
  },
});

export const createMessage = mutation({
  args: {
    sessionId: v.id("sessions"),
    role: v.union(v.literal("user"), v.literal("assistant")),
    content: v.string(),
    isStreaming: v.boolean(),
  },
  handler: async (ctx, args) => {
    const msgId = await ctx.db.insert("messages", {
      sessionId: args.sessionId,
      role: args.role,
      content: args.content,
      isStreaming: args.isStreaming,
      createdAt: Date.now(),
    });
    // bump session updatedAt
    await ctx.db.patch(args.sessionId, { updatedAt: Date.now() });
    return msgId;
  },
});

export const appendToMessage = mutation({
  args: {
    messageId: v.id("messages"),
    chunk: v.string(),
  },
  handler: async (ctx, args) => {
    const msg = await ctx.db.get(args.messageId);
    if (!msg) return;
    await ctx.db.patch(args.messageId, {
      content: msg.content + args.chunk,
    });
  },
});

export const finalizeMessage = mutation({
  args: { messageId: v.id("messages") },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.messageId, { isStreaming: false });
  },
});

export const deleteMessagesBySession = mutation({
  args: { sessionId: v.id("sessions") },
  handler: async (ctx, args) => {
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
  },
});

// ── Internal mutations (called from HTTP router) ──────────────────────────────

export const createMessageInternal = internalMutation({
  args: {
    sessionId: v.id("sessions"),
    role: v.union(v.literal("user"), v.literal("assistant")),
    content: v.string(),
    isStreaming: v.boolean(),
  },
  handler: async (ctx, args) => {
    const msgId = await ctx.db.insert("messages", {
      sessionId: args.sessionId,
      role: args.role,
      content: args.content,
      isStreaming: args.isStreaming,
      createdAt: Date.now(),
    });
    await ctx.db.patch(args.sessionId, { updatedAt: Date.now() });
    return msgId;
  },
});

export const appendToMessageInternal = internalMutation({
  args: {
    messageId: v.id("messages"),
    chunk: v.string(),
  },
  handler: async (ctx, args) => {
    const msg = await ctx.db.get(args.messageId);
    if (!msg) return;
    await ctx.db.patch(args.messageId, {
      content: msg.content + args.chunk,
    });
  },
});

export const finalizeMessageInternal = internalMutation({
  args: { messageId: v.id("messages") },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.messageId, { isStreaming: false });
  },
});

export const appendToolStepInternal = internalMutation({
  args: {
    messageId: v.id("messages"),
    step: v.string(),
  },
  handler: async (ctx, args) => {
    const msg = await ctx.db.get(args.messageId);
    if (!msg) return;
    const existing = msg.toolSteps ?? [];
    await ctx.db.patch(args.messageId, {
      toolSteps: [...existing, args.step],
    });
  },
});

export const appendThinkingInternal = internalMutation({
  args: {
    messageId: v.id("messages"),
    chunk: v.string(),
  },
  handler: async (ctx, args) => {
    const msg = await ctx.db.get(args.messageId);
    if (!msg) return;
    await ctx.db.patch(args.messageId, {
      thinkingContent: (msg.thinkingContent ?? "") + args.chunk,
    });
  },
});
