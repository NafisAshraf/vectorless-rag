/**
 * Artifact processing workflow.
 *
 * Uses @convex-dev/workflow for durable execution across 4 distinct steps:
 *   1. submitToDatalab   — POST file to Datalab Marker API
 *   2. pollDatalab       — Poll until markdown is ready (up to 10 min)
 *   3. runMdToTree       — Parse markdown into hierarchical structure (parallel LLM calls)
 *   4. storeResults      — Save markdown + structure to File Storage, mark artifact ready
 *
 * Each step is independently retryable. If step 3 fails (LLM transient error),
 * the workflow retries from step 3 — no need to re-submit to Datalab.
 */

import { v } from "convex/values";
import { internalAction, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { workflow } from "./workflowManager";
import type { Id } from "./_generated/dataModel";
import { vWorkflowId } from "@convex-dev/workflow";
import { vResultValidator } from "@convex-dev/workpool";
import { mdToTree } from "./lib/mdToTree";

const DATALAB_URL = "https://www.datalab.to/api/v1/marker";

// ── Step 1: Submit file to Datalab ────────────────────────────────────────────

export const submitToDatalab = internalAction({
  args: {
    fileStorageId: v.string(),
    fileType: v.union(v.literal("pdf"), v.literal("image")),
    fileName: v.string(),
  },
  handler: async (ctx, args): Promise<{ checkUrl: string }> => {
    const apiKey = process.env.DATALAB_API_KEY;
    if (!apiKey) throw new Error("DATALAB_API_KEY not set");

    const blob = await ctx.storage.get(args.fileStorageId as Id<"_storage">);
    if (!blob) throw new Error("File not found in storage");

    const arrayBuffer = await blob.arrayBuffer();

    // Determine MIME type
    let mimeType = "application/pdf";
    if (args.fileType === "image") {
      const ext = args.fileName.split(".").pop()?.toLowerCase() ?? "png";
      const mimeMap: Record<string, string> = {
        jpg: "image/jpeg",
        jpeg: "image/jpeg",
        png: "image/png",
        webp: "image/webp",
      };
      mimeType = mimeMap[ext] ?? "image/png";
    }

    const formData = new FormData();
    formData.append(
      "file",
      new Blob([arrayBuffer], { type: mimeType }),
      args.fileName,
    );
    formData.append("output_format", "markdown");
    formData.append("extract_images", "false");
    formData.append("paginate", "true");

    const res = await fetch(DATALAB_URL, {
      method: "POST",
      headers: { "X-Api-Key": apiKey },
      body: formData,
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Datalab submit failed (${res.status}): ${text}`);
    }

    const data = (await res.json()) as { request_check_url?: string };
    if (!data.request_check_url) {
      throw new Error("No request_check_url in Datalab response");
    }
    return { checkUrl: data.request_check_url };
  },
});

// ── Step 2: Poll Datalab until done ──────────────────────────────────────────

export const pollDatalab = internalAction({
  args: { checkUrl: v.string() },
  handler: async (
    ctx,
    args,
  ): Promise<{ markdown: string; pageCount: number }> => {
    const apiKey = process.env.DATALAB_API_KEY;
    if (!apiKey) throw new Error("DATALAB_API_KEY not set");

    const MAX_WAIT_MS = 10 * 60 * 1000; // 10 minutes
    const POLL_INTERVAL_MS = 10_000;
    const startTime = Date.now();

    while (Date.now() - startTime < MAX_WAIT_MS) {
      const res = await fetch(args.checkUrl, {
        headers: { "X-Api-Key": apiKey },
      });
      if (!res.ok) throw new Error(`Datalab poll failed (${res.status})`);

      const data = (await res.json()) as {
        status: string;
        markdown?: string;
        pages?: unknown[];
        error?: string;
      };

      if (data.status === "complete") {
        const markdown = data.markdown ?? "";
        const pageCount = Array.isArray(data.pages) ? data.pages.length : 0;
        if (!markdown) throw new Error("Datalab returned empty markdown");
        return { markdown, pageCount };
      }

      if (data.status === "error") {
        throw new Error(`Datalab processing error: ${data.error ?? "unknown"}`);
      }

      // Still pending — wait and poll again
      await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
    }

    throw new Error("Datalab processing timed out after 10 minutes");
  },
});

// ── Step 3: Run mdToTree on the markdown ─────────────────────────────────────

export const runMdToTree = internalAction({
  args: {
    markdownStorageId: v.string(),
    docName: v.string(),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{ structure: string; description: string; lineCount: number }> => {
    // Download markdown from storage
    const blob = await ctx.storage.get(
      args.markdownStorageId as Id<"_storage">,
    );
    if (!blob) throw new Error("Markdown not found in storage");
    const markdown = await blob.text();

    const result = await mdToTree(markdown, args.docName, {
      if_add_node_summary: "yes",
      summary_token_threshold: 200,
      if_add_doc_description: "yes",
      if_add_node_text: "yes",
      if_add_node_id: "yes",
    });

    const structureData = {
      doc_name: args.docName,
      doc_description: result.doc_description ?? "",
      line_count: result.line_count,
      structure: result.structure,
    };
    return {
      structure: JSON.stringify(structureData),
      description: result.doc_description ?? "",
      lineCount: result.line_count,
    };
  },
});

// ── Step 4: Store results and mark artifact ready ────────────────────────────

export const storeProcessingResults = internalMutation({
  args: {
    artifactId: v.string(),
    markdownStorageId: v.string(),
    structureStorageId: v.string(),
    pageCount: v.number(),
    lineCount: v.number(),
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const artifact = await ctx.db
      .query("artifacts")
      .withIndex("by_artifactId", (q) => q.eq("artifactId", args.artifactId))
      .unique();
    if (!artifact) return;

    await ctx.db.patch(artifact._id, {
      markdownStorageId: args.markdownStorageId as Id<"_storage">,
      structureStorageId: args.structureStorageId as Id<"_storage">,
      pageCount: args.pageCount > 0 ? args.pageCount : args.lineCount,
      description: args.description,
      status: "ready",
    });
  },
});

export const markArtifactError = internalMutation({
  args: { artifactId: v.string(), errorMessage: v.string() },
  handler: async (ctx, args) => {
    const artifact = await ctx.db
      .query("artifacts")
      .withIndex("by_artifactId", (q) => q.eq("artifactId", args.artifactId))
      .unique();
    if (!artifact) return;
    await ctx.db.patch(artifact._id, {
      status: "error",
      errorMessage: args.errorMessage,
    });
  },
});

// ── onComplete handler ────────────────────────────────────────────────────────

export const onProcessingComplete = internalMutation({
  args: {
    workflowId: vWorkflowId,
    result: vResultValidator,
    context: v.any(),
  },
  handler: async (ctx, args) => {
    const context = args.context as { artifactId: string };
    if (args.result.kind === "failed" || args.result.kind === "canceled") {
      const artifact = await ctx.db
        .query("artifacts")
        .withIndex("by_artifactId", (q) =>
          q.eq("artifactId", context.artifactId),
        )
        .unique();
      if (artifact) {
        await ctx.db.patch(artifact._id, {
          status: "error",
          errorMessage:
            args.result.kind === "failed"
              ? args.result.error
              : "Processing was canceled",
        });
      }
    }
  },
});

// ── Workflow definition ───────────────────────────────────────────────────────

export const processArtifactWorkflow = workflow.define({
  args: {
    artifactId: v.string(),
    fileStorageId: v.string(),
    fileName: v.string(),
    fileType: v.union(v.literal("pdf"), v.literal("image")),
  },
  handler: async (step, args): Promise<void> => {
    // Step 1: Submit to Datalab
    const { checkUrl } = await step.runAction(
      internal.processing.submitToDatalab,
      {
        fileStorageId: args.fileStorageId,
        fileType: args.fileType,
        fileName: args.fileName,
      },
      { retry: { maxAttempts: 3, initialBackoffMs: 2000, base: 2 } },
    );

    // Step 2: Poll until Datalab finishes
    const { markdown, pageCount } = await step.runAction(
      internal.processing.pollDatalab,
      { checkUrl },
      { retry: false }, // polling has its own internal loop
    );

    // Store markdown in File Storage immediately (before mdToTree)
    // so large markdown doesn't blow the workflow journal
    const markdownStorageId = await step.runAction(
      internal.processing.storeMarkdown,
      { markdown },
      { retry: { maxAttempts: 3, initialBackoffMs: 1000, base: 2 } },
    );

    // Step 3: Run mdToTree (LLM-heavy — retry on transient failures)
    const { structure, description, lineCount } = await step.runAction(
      internal.processing.runMdToTree,
      { markdownStorageId, docName: args.fileName.replace(/\.[^.]+$/, "") },
      { retry: { maxAttempts: 3, initialBackoffMs: 5000, base: 2 } },
    );

    // Store structure JSON in File Storage
    const structureStorageId = await step.runAction(
      internal.processing.storeStructure,
      { structure },
      { retry: { maxAttempts: 3, initialBackoffMs: 1000, base: 2 } },
    );

    // Step 4: Persist results to DB
    await step.runMutation(
      internal.processing.storeProcessingResults,
      {
        artifactId: args.artifactId,
        markdownStorageId,
        structureStorageId,
        pageCount,
        lineCount,
        description,
      },
      { inline: true },
    );
  },
});

// ── Storage helpers (separate actions so they're checkpointed) ────────────────

export const storeMarkdown = internalAction({
  args: { markdown: v.string() },
  handler: async (ctx, args) => {
    const blob = new Blob([args.markdown], { type: "text/markdown" });
    return await ctx.storage.store(blob);
  },
});

export const storeStructure = internalAction({
  args: { structure: v.string() },
  handler: async (ctx, args) => {
    const blob = new Blob([args.structure], { type: "application/json" });
    return await ctx.storage.store(blob);
  },
});
