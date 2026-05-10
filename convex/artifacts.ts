import { v } from "convex/values";
import {
  mutation,
  query,
  internalMutation,
  internalQuery,
} from "./_generated/server";

export const listArtifacts = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("artifacts").order("desc").take(200);
  },
});

export const getArtifactByArtifactId = query({
  args: { artifactId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("artifacts")
      .withIndex("by_artifactId", (q) => q.eq("artifactId", args.artifactId))
      .unique();
  },
});

export const getArtifactByArtifactIdInternal = internalQuery({
  args: { artifactId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("artifacts")
      .withIndex("by_artifactId", (q) => q.eq("artifactId", args.artifactId))
      .unique();
  },
});

export const renameArtifact = mutation({
  args: { artifactId: v.string(), name: v.string() },
  handler: async (ctx, args) => {
    const artifact = await ctx.db
      .query("artifacts")
      .withIndex("by_artifactId", (q) => q.eq("artifactId", args.artifactId))
      .unique();
    if (!artifact) return;
    await ctx.db.patch(artifact._id, { name: args.name });
  },
});

export const deleteArtifact = mutation({
  args: { artifactId: v.string() },
  handler: async (ctx, args) => {
    const artifact = await ctx.db
      .query("artifacts")
      .withIndex("by_artifactId", (q) => q.eq("artifactId", args.artifactId))
      .unique();
    if (!artifact) return;
    if (artifact.fileStorageId)
      await ctx.storage.delete(artifact.fileStorageId);
    if (artifact.markdownStorageId)
      await ctx.storage.delete(artifact.markdownStorageId);
    if (artifact.structureStorageId)
      await ctx.storage.delete(artifact.structureStorageId);
    await ctx.db.delete(artifact._id);
  },
});

// ── Internal mutations ────────────────────────────────────────────────────────

export const deleteArtifactInternal = internalMutation({
  args: { artifactId: v.string() },
  handler: async (ctx, args) => {
    const artifact = await ctx.db
      .query("artifacts")
      .withIndex("by_artifactId", (q) => q.eq("artifactId", args.artifactId))
      .unique();
    if (!artifact) return;
    if (artifact.fileStorageId)
      await ctx.storage.delete(artifact.fileStorageId);
    if (artifact.markdownStorageId)
      await ctx.storage.delete(artifact.markdownStorageId);
    if (artifact.structureStorageId)
      await ctx.storage.delete(artifact.structureStorageId);
    await ctx.db.delete(artifact._id);
  },
});
