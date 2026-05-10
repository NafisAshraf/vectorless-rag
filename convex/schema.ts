import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  sessions: defineTable({
    name: v.string(),
    updatedAt: v.number(),
    selectedArtifactIds: v.array(v.string()),
  }),

  messages: defineTable({
    sessionId: v.id("sessions"),
    role: v.union(v.literal("user"), v.literal("assistant")),
    content: v.string(),
    isStreaming: v.boolean(),
    createdAt: v.number(),
    toolSteps: v.optional(v.array(v.string())),
    thinkingContent: v.optional(v.string()),
  }).index("by_sessionId", ["sessionId"]),

  artifacts: defineTable({
    name: v.string(),
    originalName: v.string(),
    fileType: v.union(v.literal("pdf"), v.literal("image")),
    status: v.union(
      v.literal("uploading"),
      v.literal("processing"),
      v.literal("ready"),
      v.literal("error"),
    ),
    errorMessage: v.optional(v.string()),
    pageCount: v.optional(v.number()),
    description: v.optional(v.string()),
    artifactId: v.string(),
    // Convex File Storage IDs
    fileStorageId: v.optional(v.id("_storage")),
    markdownStorageId: v.optional(v.id("_storage")),
    structureStorageId: v.optional(v.id("_storage")),
    createdAt: v.number(),
  }).index("by_artifactId", ["artifactId"]),
});
