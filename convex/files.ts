/**
 * File storage URL queries.
 * Used by ArtifactViewer to fetch markdown and structure from Convex CDN.
 */

import { v } from "convex/values";
import { query } from "./_generated/server";

export const getArtifactFiles = query({
  args: { artifactId: v.string() },
  handler: async (ctx, args) => {
    const artifact = await ctx.db
      .query("artifacts")
      .withIndex("by_artifactId", (q) => q.eq("artifactId", args.artifactId))
      .unique();

    if (!artifact) return { markdownUrl: null, structureUrl: null };

    const markdownUrl = artifact.markdownStorageId
      ? await ctx.storage.getUrl(artifact.markdownStorageId)
      : null;

    const structureUrl = artifact.structureStorageId
      ? await ctx.storage.getUrl(artifact.structureStorageId)
      : null;

    return { markdownUrl, structureUrl };
  },
});
