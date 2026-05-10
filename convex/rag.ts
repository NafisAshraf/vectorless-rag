/**
 * RAG agentic loop — TypeScript port of rag_service.py + retrieve.py.
 *
 * Runs as a Convex internalAction (plain, not a workflow).
 * Streams answer sentence-by-sentence to Convex via internalMutations.
 */

import { v } from "convex/values";
import { internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import OpenAI from "openai";

const MODEL = "google/gemini-3-flash-preview";

const SYSTEM_PROMPT = `You are VectorlessRAG, a document QA assistant.

You have access to tools to explore a set of indexed documents.

STRICT RULES:
1. Answer ONLY based on content retrieved through tool calls.
2. Never use your general knowledge or pre-training data to answer questions.
3. If the answer to the user's question is not present in the retrieved content, respond with EXACTLY:
   "The answer to your question is not available in the selected knowledge base."
4. Do not guess, infer, or extrapolate beyond what the documents explicitly state.

TOOL USAGE STRATEGY:
- Call get_document_info first to see available documents and their descriptions.
- Call get_document_structure to get the hierarchical index and identify relevant sections.
- Call get_page_content with a tight range (e.g. "5-7") to retrieve the actual text.
- Make multiple get_page_content calls if needed to gather enough information.
- Once you have sufficient retrieved content, synthesize a clear answer.

Be concise and cite the document name when answering.`;

// ── Types ─────────────────────────────────────────────────────────────────────

interface TreeNode {
  title: string;
  node_id?: string;
  line_num: number;
  text?: string;
  summary?: string;
  prefix_summary?: string;
  nodes?: TreeNode[];
}

interface StructureData {
  doc_name: string;
  doc_description?: string;
  line_count?: number;
  structure: TreeNode[];
}

interface ArtifactEntry {
  artifactId: string;
  name: string;
  description: string;
  lineCount: number;
  structureData: StructureData;
}

// ── Retrieve helpers (port of retrieve.py) ────────────────────────────────────

function parsePages(pages: string): number[] {
  const result: number[] = [];
  for (const part of pages.split(",")) {
    const trimmed = part.trim();
    if (trimmed.includes("-")) {
      const [start, end] = trimmed
        .split("-")
        .map((s) => parseInt(s.trim(), 10));
      if (!isNaN(start) && !isNaN(end) && start <= end) {
        for (let i = start; i <= end; i++) result.push(i);
      }
    } else {
      const n = parseInt(trimmed, 10);
      if (!isNaN(n)) result.push(n);
    }
  }
  return [...new Set(result)].sort((a, b) => a - b);
}

function getMdPageContent(
  structure: TreeNode[],
  lineNums: number[],
): Array<{ page: number; content: string }> {
  const minLine = Math.min(...lineNums);
  const maxLine = Math.max(...lineNums);
  const results: Array<{ page: number; content: string }> = [];
  const seen = new Set<number>();

  function traverse(nodes: TreeNode[]): void {
    for (const node of nodes) {
      const ln = node.line_num;
      if (ln >= minLine && ln <= maxLine && !seen.has(ln)) {
        seen.add(ln);
        results.push({ page: ln, content: node.text ?? "" });
      }
      if (node.nodes?.length) traverse(node.nodes);
    }
  }

  traverse(structure);
  return results.sort((a, b) => a.page - b.page);
}

function slimStructure(nodes: TreeNode[]): object[] {
  return nodes.map((n) => {
    const slim: Record<string, unknown> = {
      title: n.title,
      node_id: n.node_id,
      line_num: n.line_num,
    };
    if (n.summary) slim.summary = n.summary;
    if (n.prefix_summary) slim.prefix_summary = n.prefix_summary;
    if (n.nodes?.length) slim.nodes = slimStructure(n.nodes);
    return slim;
  });
}

// ── Tool execution ────────────────────────────────────────────────────────────

function executeTool(
  toolName: string,
  toolArgs: Record<string, string>,
  artifacts: ArtifactEntry[],
): string {
  const artifactMap = new Map(artifacts.map((a) => [a.artifactId, a]));

  if (toolName === "get_document_info") {
    const docs = artifacts.map((a) => ({
      artifact_id: a.artifactId,
      name: a.name,
      description: a.description || "No description available.",
      line_count: a.lineCount,
    }));
    return JSON.stringify(docs, null, 2);
  }

  if (toolName === "get_document_structure") {
    const artifactId = toolArgs.artifact_id;
    const entry = artifactMap.get(artifactId);
    if (!entry)
      return JSON.stringify({
        error: `Artifact '${artifactId}' not found. Available: ${[...artifactMap.keys()].join(", ")}`,
      });
    return JSON.stringify(
      {
        doc_name: entry.structureData.doc_name,
        doc_description: entry.structureData.doc_description ?? "",
        structure: slimStructure(entry.structureData.structure),
      },
      null,
      2,
    );
  }

  if (toolName === "get_page_content") {
    const artifactId = toolArgs.artifact_id;
    const pages = toolArgs.pages ?? "";
    const entry = artifactMap.get(artifactId);
    if (!entry)
      return JSON.stringify({ error: `Artifact '${artifactId}' not found.` });
    try {
      const lineNums = parsePages(pages);
      const content = getMdPageContent(entry.structureData.structure, lineNums);
      return JSON.stringify(content, null, 2);
    } catch (e) {
      return JSON.stringify({ error: String(e) });
    }
  }

  return JSON.stringify({ error: `Unknown tool: ${toolName}` });
}

// ── Tool definitions ──────────────────────────────────────────────────────────

function buildTools(artifacts: ArtifactEntry[]): OpenAI.ChatCompletionTool[] {
  const artifactIds = artifacts.map((a) => a.artifactId);
  return [
    {
      type: "function",
      function: {
        name: "get_document_info",
        description:
          "Get metadata for all available documents: names, descriptions, and line counts.",
        parameters: { type: "object", properties: {}, required: [] },
      },
    },
    {
      type: "function",
      function: {
        name: "get_document_structure",
        description:
          "Get the hierarchical tree structure of a document to find relevant sections.",
        parameters: {
          type: "object",
          properties: {
            artifact_id: {
              type: "string",
              description: `The artifact ID. Available IDs: ${JSON.stringify(artifactIds)}`,
            },
          },
          required: ["artifact_id"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "get_page_content",
        description:
          'Get text content for specific line numbers from a document. Use tight ranges, e.g. "5-7" for lines 5 to 7.',
        parameters: {
          type: "object",
          properties: {
            artifact_id: {
              type: "string",
              description: `The artifact ID. Available IDs: ${JSON.stringify(artifactIds)}`,
            },
            pages: {
              type: "string",
              description:
                "Line range, e.g. '5-7', '3,8', '12'. Keep ranges tight (≤10 lines).",
            },
          },
          required: ["artifact_id", "pages"],
        },
      },
    },
  ];
}

// ── Sentence-level streaming helper ──────────────────────────────────────────

function splitIntoSentenceChunks(text: string): string[] {
  if (!text) return [];
  // Split with capturing group to preserve separators
  const parts = text.split(/(\n\n+|(?<=[.!?:])\s+)/);
  const chunks: string[] = [];
  let i = 0;
  while (i < parts.length) {
    let chunk = parts[i];
    if (i + 1 < parts.length) {
      chunk += parts[i + 1];
      i += 2;
    } else {
      i++;
    }
    if (chunk) chunks.push(chunk);
  }
  return chunks;
}

// ── Main RAG action ───────────────────────────────────────────────────────────

export const runRag = internalAction({
  args: {
    sessionId: v.id("sessions"),
    assistantMessageId: v.id("messages"),
    artifactIds: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      await ctx.runMutation(internal.messages.appendToMessageInternal, {
        messageId: args.assistantMessageId,
        chunk: "OPENROUTER_API_KEY not configured.",
      });
      await ctx.runMutation(internal.messages.finalizeMessageInternal, {
        messageId: args.assistantMessageId,
      });
      return;
    }

    const client = new OpenAI({
      apiKey,
      baseURL: "https://openrouter.ai/api/v1",
    });

    // Load structure data for each artifact from Convex File Storage
    const artifacts: ArtifactEntry[] = [];
    for (const artifactId of args.artifactIds) {
      const artifact = await ctx.runQuery(
        internal.artifacts.getArtifactByArtifactIdInternal,
        { artifactId },
      );
      if (!artifact?.structureStorageId) continue;

      const structureUrl = await ctx.storage.getUrl(
        artifact.structureStorageId,
      );
      if (!structureUrl) continue;

      try {
        const res = await fetch(structureUrl);
        const parsed = await res.json();
        // Handle both old format (array) and new format (StructureData object)
        const structureData: StructureData = Array.isArray(parsed)
          ? { doc_name: artifact.name, structure: parsed }
          : (parsed as StructureData);
        if (!Array.isArray(structureData.structure)) continue;
        artifacts.push({
          artifactId,
          name: structureData.doc_name || artifact.name,
          description:
            structureData.doc_description ?? artifact.description ?? "",
          lineCount: structureData.line_count ?? artifact.pageCount ?? 0,
          structureData,
        });
      } catch {
        // Skip artifacts that fail to load
      }
    }

    if (artifacts.length === 0) {
      await ctx.runMutation(internal.messages.appendToMessageInternal, {
        messageId: args.assistantMessageId,
        chunk:
          "No processed documents available. Please wait for your files to finish processing.",
      });
      await ctx.runMutation(internal.messages.finalizeMessageInternal, {
        messageId: args.assistantMessageId,
      });
      return;
    }

    const tools = buildTools(artifacts);
    const messages: OpenAI.ChatCompletionMessageParam[] = [
      { role: "system", content: SYSTEM_PROMPT },
    ];

    // Load user message (last user message in this session)
    const allMessages = await ctx.runQuery(
      internal.messages.listMessagesBySessionInternal,
      { sessionId: args.sessionId },
    );
    const userMessages = allMessages.filter(
      (m) => m.role === "user" && m._id !== args.assistantMessageId,
    );
    const lastUserMessage = userMessages[userMessages.length - 1];
    if (lastUserMessage) {
      messages.push({ role: "user", content: lastUserMessage.content });
    }

    // Agentic loop
    const MAX_ITERATIONS = 10;
    for (let iteration = 0; iteration < MAX_ITERATIONS; iteration++) {
      // Buffer entire response before deciding what to do with text
      let textBuffer = "";
      const toolCallsAccumulated: Map<
        number,
        { id: string; name: string; arguments: string }
      > = new Map();

      const stream = await client.chat.completions.create({
        model: MODEL,
        messages,
        tools,
        tool_choice: "auto",
        stream: true,
        max_tokens: 4096,
      });

      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta;
        if (!delta) continue;

        if (delta.content) textBuffer += delta.content;

        if (delta.tool_calls) {
          for (const tc of delta.tool_calls) {
            const idx = tc.index;
            if (!toolCallsAccumulated.has(idx)) {
              toolCallsAccumulated.set(idx, {
                id: "",
                name: "",
                arguments: "",
              });
            }
            const acc = toolCallsAccumulated.get(idx)!;
            if (tc.id) acc.id = tc.id;
            if (tc.function?.name) acc.name += tc.function.name;
            if (tc.function?.arguments) acc.arguments += tc.function.arguments;
          }
        }
      }

      if (toolCallsAccumulated.size > 0) {
        // Route pre-tool text as thinking
        if (textBuffer.trim()) {
          await ctx.runMutation(internal.messages.appendThinkingInternal, {
            messageId: args.assistantMessageId,
            chunk: textBuffer.trim(),
          });
        }

        // Build tool call objects for the next messages turn
        interface ToolCallObj {
          id: string;
          type: "function";
          function: { name: string; arguments: string };
        }
        const toolCallObjects: ToolCallObj[] = [];
        for (const [idx] of [...toolCallsAccumulated.entries()].sort(
          (a, b) => a[0] - b[0],
        )) {
          const tc = toolCallsAccumulated.get(idx)!;
          toolCallObjects.push({
            id: tc.id || `call_${idx}`,
            type: "function",
            function: { name: tc.name, arguments: tc.arguments },
          });
        }

        messages.push({
          role: "assistant",
          content: textBuffer || null,
          tool_calls: toolCallObjects,
        });

        // Execute each tool
        for (const tcObj of toolCallObjects) {
          const fnName = tcObj.function.name;
          let fnArgs: Record<string, string> = {};
          try {
            fnArgs = JSON.parse(tcObj.function.arguments || "{}");
          } catch {
            /* ignore */
          }

          // Build step label
          const artifactId = fnArgs.artifact_id ?? "";
          const artifactName =
            artifacts.find((a) => a.artifactId === artifactId)?.name ??
            artifactId;
          let label = fnName;
          if (fnName === "get_document_info") label = "Getting document info";
          else if (fnName === "get_document_structure")
            label = `Reading structure of '${artifactName}'`;
          else if (fnName === "get_page_content")
            label = `Fetching chunks ${fnArgs.pages ?? "?"} from '${artifactName}'`;

          const stepData = JSON.stringify({
            tool: fnName,
            label,
            artifact: artifactName || undefined,
            pages: fnArgs.pages || undefined,
          });

          await ctx.runMutation(internal.messages.appendToolStepInternal, {
            messageId: args.assistantMessageId,
            step: stepData,
          });

          const result = executeTool(fnName, fnArgs, artifacts);
          messages.push({
            role: "tool",
            tool_call_id: tcObj.id,
            content: result,
          });
        }
      } else {
        // Final answer — stream sentence by sentence
        const chunks = splitIntoSentenceChunks(textBuffer);
        for (const chunk of chunks) {
          await ctx.runMutation(internal.messages.appendToMessageInternal, {
            messageId: args.assistantMessageId,
            chunk,
          });
        }
        break;
      }
    }

    await ctx.runMutation(internal.messages.finalizeMessageInternal, {
      messageId: args.assistantMessageId,
    });
  },
});
