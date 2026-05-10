/**
 * Upload entry point.
 *
 * Flow:
 *   1. Client calls generateUploadUrl() → gets a pre-signed PUT URL
 *   2. Client PUTs file bytes directly to Convex storage
 *   3. Client calls createArtifactAndProcess({ storageId, name, fileType })
 *   4. Mutation creates artifact record + kicks off the processing workflow
 */

import { v } from "convex/values";
import { mutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { workflow } from "./workflowManager";
import type { Id } from "./_generated/dataModel";

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  },
});

export const createArtifactAndProcess = mutation({
  args: {
    storageId: v.string(),
    name: v.string(),
    originalName: v.string(),
    fileType: v.union(v.literal("pdf"), v.literal("image")),
    artifactId: v.string(),
  },
  handler: async (ctx, args) => {
    const storageId = args.storageId as Id<"_storage">;
    // Insert artifact record with "uploading" → "processing" status
    const docId = await ctx.db.insert("artifacts", {
      name: args.name,
      originalName: args.originalName,
      fileType: args.fileType,
      status: "processing",
      artifactId: args.artifactId,
      fileStorageId: storageId,
      createdAt: Date.now(),
    });
    void docId; // inserted — not needed further

    // Start the durable workflow
    await workflow.start(
      ctx,
      internal.processing.processArtifactWorkflow,
      {
        artifactId: args.artifactId,
        fileStorageId: storageId,
        fileName: args.originalName,
        fileType: args.fileType,
      },
      {
        onComplete: internal.processing.onProcessingComplete,
        context: { artifactId: args.artifactId },
      },
    );
  },
});
