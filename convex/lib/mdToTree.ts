/**
 * TypeScript port of the Python pageindex/page_index_md.py + utils.py.
 *
 * Converts markdown text → hierarchical document tree.
 * No file I/O — takes raw markdown string, returns the tree object.
 */

import { llmCompletion } from "./llm";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface FlatNode {
  title: string;
  line_num: number;
  level: number;
  text: string;
}

export interface TreeNode {
  title: string;
  node_id: string;
  line_num: number;
  text?: string;
  summary?: string;
  prefix_summary?: string;
  nodes: TreeNode[];
}

export interface MdTreeResult {
  doc_name: string;
  line_count: number;
  doc_description?: string;
  structure: TreeNode[];
}

export interface MdToTreeOptions {
  if_add_node_summary?: "yes" | "no";
  summary_token_threshold?: number;
  if_add_doc_description?: "yes" | "no";
  if_add_node_text?: "yes" | "no";
  if_add_node_id?: "yes" | "no";
  model?: string;
}

// ── Token counting (char/4 approximation — good enough for thresholds) ────────

function countTokens(text: string): number {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
}

// ── Step 1: Extract flat node list from markdown ──────────────────────────────

function extractNodesFromMarkdown(markdown: string): {
  nodeList: Array<{ title: string; line_num: number }>;
  lines: string[];
} {
  const lines = markdown.split("\n");
  const nodeList: Array<{ title: string; line_num: number }> = [];
  const headerPattern = /^(#{1,6})\s+(.+)$/;
  let inCodeBlock = false;

  for (let i = 0; i < lines.length; i++) {
    const stripped = lines[i].trim();
    if (stripped.startsWith("```")) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (!stripped || inCodeBlock) continue;
    const match = headerPattern.exec(stripped);
    if (match) {
      nodeList.push({ title: match[2].trim(), line_num: i + 1 }); // 1-indexed
    }
  }

  return { nodeList, lines };
}

// ── Step 2: Extract text content between headers ──────────────────────────────

function extractNodeTextContent(
  nodeList: Array<{ title: string; line_num: number }>,
  lines: string[],
): FlatNode[] {
  const headerPattern = /^(#{1,6})/;
  const allNodes: FlatNode[] = [];

  for (const node of nodeList) {
    const lineContent = lines[node.line_num - 1];
    const m = headerPattern.exec(lineContent);
    if (!m) continue;
    allNodes.push({
      title: node.title,
      line_num: node.line_num,
      level: m[1].length,
      text: "",
    });
  }

  for (let i = 0; i < allNodes.length; i++) {
    const startLine = allNodes[i].line_num - 1; // 0-indexed
    const endLine =
      i + 1 < allNodes.length ? allNodes[i + 1].line_num - 1 : lines.length;
    allNodes[i].text = lines.slice(startLine, endLine).join("\n").trim();
  }

  return allNodes;
}

// ── Step 3: Stack-based tree builder ─────────────────────────────────────────

function buildTreeFromNodes(nodeList: FlatNode[]): TreeNode[] {
  if (!nodeList.length) return [];

  const stack: Array<{ node: TreeNode; level: number }> = [];
  const root: TreeNode[] = [];
  let counter = 1;

  for (const flatNode of nodeList) {
    const treeNode: TreeNode = {
      title: flatNode.title,
      node_id: String(counter).padStart(4, "0"),
      line_num: flatNode.line_num,
      text: flatNode.text,
      nodes: [],
    };
    counter++;

    // Pop stack until we find a parent with a smaller level
    while (stack.length && stack[stack.length - 1].level >= flatNode.level) {
      stack.pop();
    }

    if (stack.length === 0) {
      root.push(treeNode);
    } else {
      stack[stack.length - 1].node.nodes.push(treeNode);
    }
    stack.push({ node: treeNode, level: flatNode.level });
  }

  return root;
}

// ── Step 4: Write sequential node IDs (0001, 0002…) ──────────────────────────

function writeNodeIds(nodes: TreeNode[], counter = { value: 0 }): void {
  for (const node of nodes) {
    node.node_id = String(counter.value).padStart(4, "0");
    counter.value++;
    if (node.nodes?.length) {
      writeNodeIds(node.nodes, counter);
    }
  }
}

// ── Step 5: Flatten tree to list (for parallel summary generation) ────────────

function structureToList(nodes: TreeNode[]): TreeNode[] {
  const result: TreeNode[] = [];
  for (const node of nodes) {
    result.push(node);
    if (node.nodes?.length) {
      result.push(...structureToList(node.nodes));
    }
  }
  return result;
}

// ── Step 6: LLM summary generation ───────────────────────────────────────────

async function getNodeSummary(
  node: TreeNode,
  threshold: number,
  model?: string,
): Promise<string> {
  const text = node.text ?? "";
  if (!text || countTokens(text) < threshold) return text;

  const prompt = `Generate a concise description of the main points covered in the following section. Be brief (2-3 sentences max):\n\n${text.slice(0, 4000)}`;
  return llmCompletion(prompt, model);
}

async function generateSummariesForStructure(
  tree: TreeNode[],
  threshold: number,
  model?: string,
): Promise<void> {
  const allNodes = structureToList(tree);
  const summaries = await Promise.all(
    allNodes.map((n) => getNodeSummary(n, threshold, model)),
  );
  for (let i = 0; i < allNodes.length; i++) {
    const node = allNodes[i];
    const summary = summaries[i];
    if (!node.nodes?.length) {
      node.summary = summary;
    } else {
      node.prefix_summary = summary;
    }
  }
}

// ── Step 7: Document description ─────────────────────────────────────────────

function buildSlimTree(nodes: TreeNode[]): object[] {
  return nodes.map((n) => ({
    title: n.title,
    summary: n.summary ?? n.prefix_summary ?? "",
    nodes: n.nodes?.length ? buildSlimTree(n.nodes) : undefined,
  }));
}

async function generateDocDescription(
  tree: TreeNode[],
  model?: string,
): Promise<string> {
  const slim = JSON.stringify(buildSlimTree(tree), null, 2).slice(0, 6000);
  const prompt = `Based on the following document structure, write a single sentence that distinguishes and describes this document:\n\n${slim}`;
  return llmCompletion(prompt, model);
}

// ── Step 8: Strip text field from output if not requested ─────────────────────

function stripText(nodes: TreeNode[]): void {
  for (const node of nodes) {
    delete node.text;
    if (node.nodes?.length) stripText(node.nodes);
  }
}

// ── Main entry ────────────────────────────────────────────────────────────────

export async function mdToTree(
  markdown: string,
  docName: string,
  options: MdToTreeOptions = {},
): Promise<MdTreeResult> {
  const {
    if_add_node_summary = "no",
    summary_token_threshold = 200,
    if_add_doc_description = "no",
    if_add_node_text = "no",
    if_add_node_id = "yes",
    model,
  } = options;

  const lineCount = markdown.split("\n").length;

  // 1. Extract flat node list
  const { nodeList, lines } = extractNodesFromMarkdown(markdown);

  // 2. Extract text content
  const flatNodes = extractNodeTextContent(nodeList, lines);

  // 3. Build tree
  const tree = buildTreeFromNodes(flatNodes);

  // 4. Assign IDs
  if (if_add_node_id === "yes") {
    writeNodeIds(tree);
  }

  // 5. Generate summaries
  if (if_add_node_summary === "yes") {
    await generateSummariesForStructure(tree, summary_token_threshold, model);
    // Remove text if not requested
    if (if_add_node_text === "no") {
      stripText(tree);
    }
  } else if (if_add_node_text === "no") {
    stripText(tree);
  }

  // 6. Generate doc description
  let doc_description: string | undefined;
  if (if_add_doc_description === "yes") {
    doc_description = await generateDocDescription(tree, model);
  }

  return {
    doc_name: docName,
    line_count: lineCount,
    ...(doc_description !== undefined && { doc_description }),
    structure: tree,
  };
}
