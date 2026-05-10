"use client";

import { useState, useEffect } from "react";
import { useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  X,
  ChevronRight,
  ChevronDown,
  FileText,
  FolderOpen,
  Folder,
  Loader2,
} from "lucide-react";

interface Props {
  artifactId: string;
  artifactName: string;
  onClose: () => void;
}

type Tab = "markdown" | "structure";

export default function ArtifactViewer({
  artifactId,
  artifactName,
  onClose,
}: Props) {
  const [tab, setTab] = useState<Tab>("markdown");
  const [mdContent, setMdContent] = useState<string | null>(null);
  const [structure, setStructure] = useState<StructureData | null>(null);
  const [mdLoading, setMdLoading] = useState(false);
  const [structLoading, setStructLoading] = useState(false);
  const [mdError, setMdError] = useState<string | null>(null);
  const [structError, setStructError] = useState<string | null>(null);

  // Get CDN URLs from Convex
  const files = useQuery(api.files.getArtifactFiles, { artifactId });

  useEffect(() => {
    if (
      tab === "markdown" &&
      mdContent === null &&
      !mdLoading &&
      files?.markdownUrl
    ) {
      setMdLoading(true);
      setMdError(null);
      fetch(files.markdownUrl)
        .then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.text();
        })
        .then((text) => setMdContent(text))
        .catch((e) => setMdError(e.message))
        .finally(() => setMdLoading(false));
    }
    if (
      tab === "structure" &&
      structure === null &&
      !structLoading &&
      files?.structureUrl
    ) {
      setStructLoading(true);
      setStructError(null);
      fetch(files.structureUrl)
        .then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.json();
        })
        .then((d) => setStructure(d))
        .catch((e) => setStructError(e.message))
        .finally(() => setStructLoading(false));
    }
  }, [tab, artifactId, mdContent, structure, mdLoading, structLoading, files]);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        background: "rgba(0,0,0,0.7)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        style={{
          background: "var(--bg-sidebar)",
          border: "1px solid var(--border)",
          borderRadius: 10,
          width: "min(900px, 95vw)",
          height: "min(750px, 90vh)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          boxShadow: "0 25px 60px rgba(0,0,0,0.5)",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            padding: "12px 16px",
            borderBottom: "1px solid var(--border)",
            gap: 12,
          }}
        >
          <FileText
            size={16}
            style={{ color: "var(--accent)", flexShrink: 0 }}
          />
          <span
            style={{
              flex: 1,
              fontSize: 14,
              fontWeight: 600,
              color: "var(--text-primary)",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {artifactName}
          </span>

          {/* Tabs */}
          <div
            style={{
              display: "flex",
              gap: 2,
              background: "var(--bg-base)",
              padding: 3,
              borderRadius: 6,
            }}
          >
            {(["markdown", "structure"] as Tab[]).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                style={{
                  padding: "4px 12px",
                  borderRadius: 4,
                  border: "none",
                  background: tab === t ? "var(--bg-surface)" : "none",
                  color:
                    tab === t ? "var(--text-primary)" : "var(--text-muted)",
                  fontSize: 12,
                  fontWeight: tab === t ? 600 : 400,
                  cursor: "pointer",
                  transition: "all 0.1s",
                }}
              >
                {t === "markdown" ? "Datalab Output" : "PageIndex Structure"}
              </button>
            ))}
          </div>

          <button
            onClick={onClose}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              color: "var(--text-muted)",
              display: "flex",
              alignItems: "center",
              padding: 4,
              borderRadius: 4,
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflow: "auto" }}>
          {tab === "markdown" ? (
            <MarkdownTab
              content={mdContent}
              loading={mdLoading}
              error={mdError}
            />
          ) : (
            <StructureTab
              data={structure}
              loading={structLoading}
              error={structError}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// ── Markdown tab ──────────────────────────────────────────────────────────────

function MarkdownTab({
  content,
  loading,
  error,
}: {
  content: string | null;
  loading: boolean;
  error: string | null;
}) {
  if (loading) return <CenteredLoader label="Loading Datalab output..." />;
  if (error) return <CenteredError label={`Failed to load: ${error}`} />;
  if (!content) return null;

  return (
    <div style={{ padding: "20px 28px", maxWidth: 820, margin: "0 auto" }}>
      {/* Raw toggle */}
      <RawToggle content={content} />
    </div>
  );
}

function RawToggle({ content }: { content: string }) {
  const [showRaw, setShowRaw] = useState(false);
  return (
    <>
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginBottom: 12,
        }}
      >
        <button
          onClick={() => setShowRaw((r) => !r)}
          style={{
            padding: "3px 10px",
            background: "var(--bg-surface)",
            border: "1px solid var(--border)",
            borderRadius: 5,
            color: "var(--text-muted)",
            fontSize: 11,
            cursor: "pointer",
          }}
        >
          {showRaw ? "Rendered" : "Raw"}
        </button>
      </div>
      {showRaw ? (
        <pre
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border)",
            borderRadius: 6,
            padding: 16,
            fontSize: 12,
            lineHeight: 1.6,
            color: "var(--text-secondary)",
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
            fontFamily: "monospace",
          }}
        >
          {content}
        </pre>
      ) : (
        <div
          style={{
            fontSize: 14,
            lineHeight: 1.7,
            color: "var(--text-primary)",
          }}
        >
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              h1: ({ children }) => (
                <h1
                  style={{
                    fontSize: 22,
                    fontWeight: 700,
                    marginBottom: "0.5em",
                    marginTop: "1em",
                    color: "var(--text-primary)",
                    borderBottom: "1px solid var(--border)",
                    paddingBottom: 6,
                  }}
                >
                  {children}
                </h1>
              ),
              h2: ({ children }) => (
                <h2
                  style={{
                    fontSize: 18,
                    fontWeight: 600,
                    marginBottom: "0.4em",
                    marginTop: "0.9em",
                    color: "var(--text-primary)",
                  }}
                >
                  {children}
                </h2>
              ),
              h3: ({ children }) => (
                <h3
                  style={{
                    fontSize: 15,
                    fontWeight: 600,
                    marginBottom: "0.3em",
                    marginTop: "0.7em",
                  }}
                >
                  {children}
                </h3>
              ),
              p: ({ children }) => (
                <p style={{ marginBottom: "0.7em" }}>{children}</p>
              ),
              ul: ({ children }) => (
                <ul style={{ paddingLeft: 22, marginBottom: "0.7em" }}>
                  {children}
                </ul>
              ),
              ol: ({ children }) => (
                <ol style={{ paddingLeft: 22, marginBottom: "0.7em" }}>
                  {children}
                </ol>
              ),
              li: ({ children }) => (
                <li style={{ marginBottom: "0.2em" }}>{children}</li>
              ),
              code: ({ children, className }) => {
                const isBlock = className?.includes("language-");
                return isBlock ? (
                  <pre
                    style={{
                      background: "var(--bg-surface)",
                      border: "1px solid var(--border)",
                      borderRadius: 6,
                      padding: "10px 14px",
                      overflowX: "auto",
                      margin: "8px 0",
                      fontSize: 12,
                    }}
                  >
                    <code style={{ fontFamily: "monospace" }}>{children}</code>
                  </pre>
                ) : (
                  <code
                    style={{
                      background: "var(--bg-surface)",
                      border: "1px solid var(--border)",
                      borderRadius: 3,
                      padding: "1px 5px",
                      fontSize: 12,
                      fontFamily: "monospace",
                    }}
                  >
                    {children}
                  </code>
                );
              },
              table: ({ children }) => (
                <div style={{ overflowX: "auto", margin: "8px 0" }}>
                  <table
                    style={{
                      borderCollapse: "collapse",
                      width: "100%",
                      fontSize: 13,
                    }}
                  >
                    {children}
                  </table>
                </div>
              ),
              th: ({ children }) => (
                <th
                  style={{
                    border: "1px solid var(--border)",
                    padding: "6px 10px",
                    background: "var(--bg-surface)",
                    textAlign: "left",
                    fontWeight: 600,
                  }}
                >
                  {children}
                </th>
              ),
              td: ({ children }) => (
                <td
                  style={{
                    border: "1px solid var(--border)",
                    padding: "5px 10px",
                  }}
                >
                  {children}
                </td>
              ),
              hr: () => (
                <hr
                  style={{
                    border: "none",
                    borderTop: "1px solid var(--border)",
                    margin: "12px 0",
                  }}
                />
              ),
              blockquote: ({ children }) => (
                <blockquote
                  style={{
                    borderLeft: "3px solid var(--accent)",
                    paddingLeft: 12,
                    margin: "8px 0",
                    color: "var(--text-secondary)",
                    fontStyle: "italic",
                  }}
                >
                  {children}
                </blockquote>
              ),
              strong: ({ children }) => (
                <strong
                  style={{ fontWeight: 600, color: "var(--text-primary)" }}
                >
                  {children}
                </strong>
              ),
            }}
          >
            {content}
          </ReactMarkdown>
        </div>
      )}
    </>
  );
}

// ── Structure tab ─────────────────────────────────────────────────────────────

interface StructureNode {
  title: string;
  node_id: string;
  line_num: number;
  text?: string;
  summary?: string;
  prefix_summary?: string;
  nodes?: StructureNode[];
}

interface StructureData {
  doc_name: string;
  doc_description?: string;
  line_count?: number;
  structure: StructureNode[];
}

function StructureTab({
  data,
  loading,
  error,
}: {
  data: StructureData | null;
  loading: boolean;
  error: string | null;
}) {
  if (loading) return <CenteredLoader label="Loading PageIndex structure..." />;
  if (error) return <CenteredError label={`Failed to load: ${error}`} />;
  if (!data) return null;

  return (
    <div style={{ padding: "16px 20px" }}>
      {/* Document meta */}
      <div
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border)",
          borderRadius: 7,
          padding: "10px 14px",
          marginBottom: 14,
          display: "flex",
          flexWrap: "wrap",
          gap: 16,
          alignItems: "center",
        }}
      >
        <span
          style={{
            fontSize: 13,
            fontWeight: 600,
            color: "var(--text-primary)",
          }}
        >
          {data.doc_name}
        </span>
        {data.line_count !== undefined && (
          <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
            {data.line_count} lines
          </span>
        )}
        {data.doc_description && (
          <span
            style={{
              fontSize: 12,
              color: "var(--text-secondary)",
              flex: "1 0 100%",
              lineHeight: 1.4,
            }}
          >
            {data.doc_description}
          </span>
        )}
      </div>

      {/* Tree */}
      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {data.structure.map((node) => (
          <TreeNode key={node.node_id} node={node} depth={0} />
        ))}
      </div>
    </div>
  );
}

function TreeNode({ node, depth }: { node: StructureNode; depth: number }) {
  const [open, setOpen] = useState(depth === 0);
  const [showText, setShowText] = useState(false);
  const hasChildren = (node.nodes?.length ?? 0) > 0;
  const hasText = !!(node.text || node.summary);

  return (
    <div style={{ marginLeft: depth * 16 }}>
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: 5,
          padding: "4px 6px",
          borderRadius: 5,
          background: "var(--bg-surface)",
          marginBottom: 2,
          border: "1px solid var(--border-subtle)",
        }}
      >
        {/* Expand / leaf icon */}
        <button
          onClick={() => hasChildren && setOpen((o) => !o)}
          style={{
            background: "none",
            border: "none",
            cursor: hasChildren ? "pointer" : "default",
            color: "var(--text-muted)",
            padding: "1px 2px",
            flexShrink: 0,
            display: "flex",
            alignItems: "center",
            marginTop: 1,
          }}
        >
          {hasChildren ? (
            open ? (
              <ChevronDown size={12} />
            ) : (
              <ChevronRight size={12} />
            )
          ) : (
            <span style={{ width: 12 }} />
          )}
        </button>

        {/* Folder / file icon */}
        {hasChildren ? (
          open ? (
            <FolderOpen
              size={13}
              style={{ color: "var(--yellow)", flexShrink: 0, marginTop: 1 }}
            />
          ) : (
            <Folder
              size={13}
              style={{ color: "var(--yellow)", flexShrink: 0, marginTop: 1 }}
            />
          )
        ) : (
          <FileText
            size={13}
            style={{ color: "var(--accent)", flexShrink: 0, marginTop: 1 }}
          />
        )}

        {/* Title + meta */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            <span
              style={{
                fontSize: 13,
                color:
                  depth === 0 ? "var(--text-primary)" : "var(--text-secondary)",
                fontWeight: depth === 0 ? 600 : 400,
                wordBreak: "break-word",
              }}
            >
              {node.title}
            </span>
            <span
              style={{
                fontSize: 10,
                color: "var(--text-muted)",
                flexShrink: 0,
              }}
            >
              line {node.line_num} · id {node.node_id}
            </span>
          </div>

          {/* Peek at summary if closed and has summary */}
          {!open && node.prefix_summary && (
            <span
              style={{
                fontSize: 11,
                color: "var(--text-muted)",
                display: "block",
                marginTop: 1,
                fontStyle: "italic",
              }}
            >
              {node.prefix_summary.slice(0, 120)}
            </span>
          )}
        </div>

        {/* View text button */}
        {hasText && (
          <button
            onClick={() => setShowText((s) => !s)}
            style={{
              background: showText ? "var(--accent-dim)" : "none",
              border: `1px solid ${showText ? "var(--accent)" : "var(--border)"}`,
              borderRadius: 4,
              padding: "2px 6px",
              fontSize: 10,
              color: showText ? "var(--accent)" : "var(--text-muted)",
              cursor: "pointer",
              flexShrink: 0,
              transition: "all 0.1s",
            }}
          >
            {showText ? "hide" : "text"}
          </button>
        )}
      </div>

      {/* Node text */}
      {showText && hasText && (
        <div
          style={{
            marginLeft: depth * 16 + 36,
            marginBottom: 4,
            padding: "8px 12px",
            background: "var(--bg-base)",
            border: "1px solid var(--border-subtle)",
            borderRadius: 5,
            fontSize: 12,
            lineHeight: 1.65,
            color: "var(--text-secondary)",
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
            fontFamily: "monospace",
          }}
        >
          {node.text || node.summary}
        </div>
      )}

      {/* Children */}
      {open && hasChildren && (
        <div style={{ marginLeft: 4 }}>
          {node.nodes!.map((child) => (
            <TreeNode key={child.node_id} node={child} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function CenteredLoader({ label }: { label: string }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        height: "100%",
        gap: 10,
        color: "var(--text-muted)",
        minHeight: 200,
      }}
    >
      <Loader2
        size={22}
        style={{ animation: "spin 1s linear infinite", color: "var(--accent)" }}
      />
      <span style={{ fontSize: 13 }}>{label}</span>
    </div>
  );
}

function CenteredError({ label }: { label: string }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        height: "100%",
        minHeight: 200,
        color: "var(--red)",
        fontSize: 13,
        padding: 24,
        textAlign: "center",
      }}
    >
      {label}
    </div>
  );
}
