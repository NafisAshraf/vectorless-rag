"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { Id } from "../convex/_generated/dataModel";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Bot,
  User,
  ChevronDown,
  ChevronRight,
  Search,
  FileSearch,
  BookOpen,
  Wrench,
  Menu,
  Database,
} from "lucide-react";
import MessageInput from "./MessageInput";

interface Props {
  sessionId: Id<"sessions"> | null;
  onOpenLeft?: () => void;
  onOpenRight?: () => void;
}

export default function ChatArea({
  sessionId,
  onOpenLeft,
  onOpenRight,
}: Props) {
  const messages = useQuery(
    api.messages.listMessages,
    sessionId ? { sessionId } : "skip",
  );
  const session = useQuery(
    api.sessions.getSession,
    sessionId ? { sessionId } : "skip",
  );

  const bottomRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (!bottomRef.current) return;
    bottomRef.current.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  const isStreaming = messages?.some((m) => m.isStreaming) ?? false;
  const selectedIds = session?.selectedArtifactIds ?? [];

  if (!sessionId) {
    return (
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          height: "100%",
          background: "var(--bg-chat)",
        }}
      >
        {/* Mobile top bar — shown only on small screens */}
        <div className="mobile-top-bar">
          <button
            onClick={onOpenLeft}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              color: "var(--text-secondary)",
              padding: 6,
              borderRadius: 6,
              display: "flex",
              alignItems: "center",
            }}
            aria-label="Open chats"
          >
            <Menu size={20} />
          </button>
          <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
            <img
              src="/pi-logo.png"
              alt=""
              style={{ height: 22, width: 22, objectFit: "contain" }}
            />
            <span
              style={{
                fontSize: 14,
                fontWeight: 600,
                color: "var(--text-primary)",
              }}
            >
              VectorlessRAG
            </span>
          </div>
          <button
            onClick={onOpenRight}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              color: "var(--text-secondary)",
              padding: 6,
              borderRadius: 6,
              display: "flex",
              alignItems: "center",
            }}
            aria-label="Open knowledge base"
          >
            <Database size={18} />
          </button>
        </div>

        {/* Welcome screen */}
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "32px 24px",
            gap: 24,
          }}
        >
          <img
            src="/pi-logo.png"
            alt="VectorlessRAG"
            style={{
              height: 64,
              width: 64,
              objectFit: "contain",
              opacity: 0.9,
            }}
          />
          <div style={{ textAlign: "center" }}>
            <p
              style={{
                fontSize: 20,
                fontWeight: 700,
                color: "var(--text-primary)",
                marginBottom: 4,
              }}
            >
              VectorlessRAG
            </p>
            <p style={{ fontSize: 13, color: "var(--text-muted)" }}>
              Chat with your documents — no vector database needed
            </p>
          </div>

          {/* 3-step guide */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 10,
              width: "100%",
              maxWidth: 360,
            }}
          >
            <div className="guidance-step">
              <div className="guidance-step-num">1</div>
              <div>
                <p
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: "var(--text-primary)",
                    marginBottom: 2,
                  }}
                >
                  Start a new chat
                </p>
                <p
                  style={{
                    fontSize: 12,
                    color: "var(--text-muted)",
                    lineHeight: 1.4,
                  }}
                >
                  Click{" "}
                  <strong style={{ color: "var(--text-secondary)" }}>
                    New Chat
                  </strong>{" "}
                  in the sidebar on the left.
                </p>
              </div>
            </div>
            <div className="guidance-step">
              <div className="guidance-step-num">2</div>
              <div>
                <p
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: "var(--text-primary)",
                    marginBottom: 2,
                  }}
                >
                  Upload a document
                </p>
                <p
                  style={{
                    fontSize: 12,
                    color: "var(--text-muted)",
                    lineHeight: 1.4,
                  }}
                >
                  Open the{" "}
                  <strong style={{ color: "var(--text-secondary)" }}>
                    Knowledge Base
                  </strong>{" "}
                  on the right and upload a PDF or image.
                </p>
              </div>
            </div>
            <div className="guidance-step">
              <div className="guidance-step-num">3</div>
              <div>
                <p
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: "var(--text-primary)",
                    marginBottom: 2,
                  }}
                >
                  Select &amp; ask
                </p>
                <p
                  style={{
                    fontSize: 12,
                    color: "var(--text-muted)",
                    lineHeight: 1.4,
                  }}
                >
                  Tick the file in the Knowledge Base, then type your question.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        height: "100%",
        background: "var(--bg-chat)",
      }}
    >
      {/* Mobile top bar — shown only on small screens */}
      <div className="mobile-top-bar">
        <button
          onClick={onOpenLeft}
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            color: "var(--text-secondary)",
            padding: 6,
            borderRadius: 6,
            display: "flex",
            alignItems: "center",
          }}
          aria-label="Open chats"
        >
          <Menu size={20} />
        </button>
        <div
          style={{ display: "flex", alignItems: "center", gap: 7, minWidth: 0 }}
        >
          <img
            src="/pi-logo.png"
            alt=""
            style={{
              height: 20,
              width: 20,
              objectFit: "contain",
              flexShrink: 0,
            }}
          />
          <span
            style={{
              fontSize: 13,
              fontWeight: 600,
              color: "var(--text-primary)",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {session?.name ?? "VectorlessRAG"}
          </span>
        </div>
        <button
          onClick={onOpenRight}
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            color:
              selectedIds.length > 0
                ? "var(--accent)"
                : "var(--text-secondary)",
            padding: 6,
            borderRadius: 6,
            display: "flex",
            alignItems: "center",
            position: "relative",
          }}
          aria-label="Open knowledge base"
        >
          <Database size={18} />
          {selectedIds.length > 0 && (
            <span
              style={{
                position: "absolute",
                top: 2,
                right: 2,
                width: 7,
                height: 7,
                borderRadius: "50%",
                background: "var(--accent)",
              }}
            />
          )}
        </button>
      </div>

      {/* Messages area */}
      <div
        ref={containerRef}
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "24px 0",
        }}
      >
        {messages === undefined ? (
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              padding: 40,
              color: "var(--text-muted)",
              fontSize: 13,
            }}
          >
            Loading...
          </div>
        ) : messages.length === 0 ? (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              height: "100%",
              gap: 16,
              padding: "32px 24px",
              textAlign: "center",
            }}
          >
            {selectedIds.length === 0 ? (
              <>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "12px 18px",
                    background: "rgba(234, 179, 8, 0.08)",
                    border: "1px solid rgba(234, 179, 8, 0.35)",
                    borderRadius: 10,
                    maxWidth: 360,
                    width: "100%",
                  }}
                >
                  <Database
                    size={18}
                    style={{ color: "var(--yellow)", flexShrink: 0 }}
                  />
                  <div style={{ textAlign: "left" }}>
                    <p
                      style={{
                        fontSize: 13,
                        fontWeight: 600,
                        color: "var(--yellow)",
                        marginBottom: 2,
                      }}
                    >
                      No files selected
                    </p>
                    <p
                      style={{
                        fontSize: 12,
                        color: "var(--text-muted)",
                        lineHeight: 1.4,
                      }}
                    >
                      Open the{" "}
                      <strong style={{ color: "var(--text-secondary)" }}>
                        Knowledge Base
                      </strong>{" "}
                      panel &rarr; upload a file &rarr; tick it to enable
                      chatting.
                    </p>
                  </div>
                </div>
                {/* Mobile helper button */}
                <button
                  className="mobile-only"
                  onClick={onOpenRight}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "10px 20px",
                    borderRadius: 8,
                    border: "1px solid var(--border)",
                    background: "var(--bg-surface)",
                    color: "var(--text-primary)",
                    fontSize: 13,
                    cursor: "pointer",
                  }}
                >
                  <Database size={15} />
                  Open Knowledge Base
                </button>
              </>
            ) : (
              <>
                <Bot size={28} style={{ opacity: 0.2 }} />
                <p style={{ fontSize: 14, color: "var(--text-secondary)" }}>
                  {selectedIds.length} file{selectedIds.length > 1 ? "s" : ""}{" "}
                  selected &nbsp;&mdash;&nbsp;ask anything below ↓
                </p>
              </>
            )}
          </div>
        ) : (
          messages.map((msg) => (
            <MessageBubble
              key={msg._id}
              role={msg.role}
              content={msg.content}
              isStreaming={msg.isStreaming}
              toolSteps={msg.toolSteps}
              thinkingContent={msg.thinkingContent}
            />
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input area */}
      <MessageInput
        sessionId={sessionId}
        selectedArtifactIds={selectedIds}
        isStreaming={isStreaming}
      />
    </div>
  );
}

// ── MessageBubble ─────────────────────────────────────────────────────────────

interface BubbleProps {
  role: "user" | "assistant";
  content: string;
  isStreaming: boolean;
  toolSteps?: string[];
  thinkingContent?: string;
}

function MessageBubble({
  role,
  content,
  isStreaming,
  toolSteps,
  thinkingContent,
}: BubbleProps) {
  const isUser = role === "user";

  return (
    <div
      style={{
        maxWidth: 760,
        margin: "0 auto",
        padding: "6px 24px",
        display: "flex",
        gap: 12,
        alignItems: "flex-start",
      }}
    >
      {/* Avatar */}
      <div
        style={{
          width: 28,
          height: 28,
          borderRadius: "50%",
          background: isUser ? "var(--bg-surface)" : "var(--accent-dim)",
          border: `1px solid ${isUser ? "var(--border)" : "var(--accent)"}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          marginTop: 2,
        }}
      >
        {isUser ? (
          <User size={13} style={{ color: "var(--text-muted)" }} />
        ) : (
          <Bot size={13} style={{ color: "var(--accent)" }} />
        )}
      </div>

      {/* Content */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <p
          style={{
            fontSize: 11,
            fontWeight: 600,
            color: isUser ? "var(--text-secondary)" : "var(--accent)",
            marginBottom: 4,
            textTransform: "uppercase",
            letterSpacing: "0.05em",
          }}
        >
          {isUser ? "You" : "VectorlessRAG"}
        </p>

        {/* Tool steps — only for assistant messages */}
        {!isUser && ((toolSteps?.length ?? 0) > 0 || thinkingContent) && (
          <ToolStepsPanel
            steps={toolSteps ?? []}
            thinkingContent={thinkingContent}
            isStreaming={isStreaming && !content}
          />
        )}
        {/* Thinking indicator — no steps yet, still waiting */}
        {!isUser &&
          isStreaming &&
          !content &&
          (toolSteps?.length ?? 0) === 0 &&
          !thinkingContent && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                marginBottom: 8,
              }}
            >
              <Wrench
                size={12}
                style={{
                  color: "var(--accent)",
                  animation: "spin 2s linear infinite",
                }}
              />
              <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                Thinking...
              </span>
            </div>
          )}

        <div
          style={{
            fontSize: 14,
            lineHeight: 1.65,
            color: "var(--text-primary)",
          }}
        >
          {isUser ? (
            <p style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
              {content}
            </p>
          ) : content === "" && isStreaming ? null : (
            <StreamingContent content={content} isStreaming={isStreaming} />
          )}
        </div>
      </div>
    </div>
  );
}

// ── ToolStepsPanel ────────────────────────────────────────────────────────────

const TOOL_ICONS: Record<string, React.ReactNode> = {
  get_document_info: <Search size={11} />,
  get_document_structure: <BookOpen size={11} />,
  get_page_content: <FileSearch size={11} />,
};

function parseStep(raw: string): {
  tool: string;
  label: string;
  artifact?: string;
  pages?: string;
} {
  try {
    return JSON.parse(raw);
  } catch {
    return { tool: "unknown", label: raw };
  }
}

function ToolStepsPanel({
  steps,
  thinkingContent,
  isStreaming,
}: {
  steps: string[];
  thinkingContent?: string;
  isStreaming: boolean;
}) {
  const [open, setOpen] = useState(false);
  const parsed = steps.map(parseStep);
  const label = isStreaming
    ? `Reasoning… (${steps.length} step${steps.length > 1 ? "s" : ""})`
    : `Used ${steps.length} retrieval step${steps.length > 1 ? "s" : ""}`;

  return (
    <div style={{ marginBottom: 10 }}>
      <button
        onClick={() => setOpen((o) => !o)}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 5,
          background: "var(--bg-surface)",
          border: "1px solid var(--border)",
          borderRadius: 5,
          padding: "3px 8px",
          cursor: "pointer",
          color: "var(--text-muted)",
          fontSize: 11,
          transition: "all 0.1s",
        }}
      >
        {isStreaming ? (
          <Wrench
            size={11}
            style={{
              color: "var(--yellow)",
              animation: "spin 1.5s linear infinite",
            }}
          />
        ) : (
          <Wrench size={11} style={{ color: "var(--accent)" }} />
        )}
        <span>{label}</span>
        {open ? <ChevronDown size={10} /> : <ChevronRight size={10} />}
      </button>

      {open && (
        <div
          style={{
            marginTop: 6,
            borderLeft: "2px solid var(--border)",
            paddingLeft: 10,
            display: "flex",
            flexDirection: "column",
            gap: 4,
          }}
        >
          {parsed.map((step, i) => (
            <div
              key={i}
              style={{ display: "flex", alignItems: "flex-start", gap: 6 }}
            >
              <span
                style={{
                  color:
                    step.tool === "get_page_content"
                      ? "var(--green)"
                      : step.tool === "get_document_structure"
                        ? "var(--accent)"
                        : "var(--yellow)",
                  marginTop: 1,
                  flexShrink: 0,
                }}
              >
                {TOOL_ICONS[step.tool] ?? <Wrench size={11} />}
              </span>
              <span
                style={{
                  fontSize: 11,
                  color: "var(--text-secondary)",
                  lineHeight: 1.4,
                }}
              >
                {step.label}
              </span>
            </div>
          ))}
          {isStreaming && (
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ color: "var(--text-muted)" }}>
                <Wrench size={11} />
              </span>
              <span
                style={{
                  fontSize: 11,
                  color: "var(--text-muted)",
                  fontStyle: "italic",
                }}
              >
                working…
              </span>
            </div>
          )}
          {/* Thinking / reasoning text — grayed out below tool steps */}
          {thinkingContent && (
            <div
              style={{
                marginTop: 8,
                paddingTop: 8,
                borderTop: "1px solid var(--border)",
              }}
            >
              <p
                style={{
                  fontSize: 10,
                  fontWeight: 600,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  color: "var(--text-muted)",
                  marginBottom: 5,
                }}
              >
                Model reasoning
              </p>
              <p
                style={{
                  fontSize: 11,
                  color: "var(--text-muted)",
                  fontStyle: "italic",
                  lineHeight: 1.55,
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                  opacity: 0.75,
                }}
              >
                {thinkingContent}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── StreamingContent ─────────────────────────────────────────────────────────
// During streaming: renders each arriving sentence chunk with a fade-in animation.
// After streaming ends: hands off to MarkdownContent for proper formatting.

function StreamingContent({
  content,
  isStreaming,
}: {
  content: string;
  isStreaming: boolean;
}) {
  const [sentences, setSentences] = useState<
    Array<{ id: number; text: string }>
  >([]);
  const prevLengthRef = useRef(0);
  const counterRef = useRef(0);

  useEffect(() => {
    if (!isStreaming) {
      // Reset when streaming ends so next message starts fresh
      setSentences([]);
      prevLengthRef.current = 0;
      return;
    }
    const newPart = content.slice(prevLengthRef.current);
    if (!newPart) return;
    prevLengthRef.current = content.length;
    const id = counterRef.current++;
    setSentences((prev) => [...prev, { id, text: newPart }]);
  }, [content, isStreaming]);

  if (!isStreaming) {
    return <MarkdownContent content={content} isStreaming={false} />;
  }

  return (
    <div style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
      {sentences.map((s) => (
        <span
          key={s.id}
          style={{
            display: "inline-block",
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
            animation: "sentence-in 0.4s cubic-bezier(0.22,1,0.36,1) both",
          }}
        >
          {s.text}
        </span>
      ))}
      {/* blinking cursor */}
      <span
        style={{
          display: "inline-block",
          width: 7,
          height: 13,
          background: "var(--accent)",
          borderRadius: 1,
          marginLeft: 2,
          verticalAlign: "middle",
          animation: "blink 1s step-start infinite",
        }}
      />
      <style>{`
        @keyframes sentence-in {
          from { opacity: 0; filter: blur(3px); transform: translateY(4px); }
          to   { opacity: 1; filter: blur(0);   transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}

// ── MarkdownContent ───────────────────────────────────────────────────────────

function MarkdownContent({
  content,
  isStreaming,
}: {
  content: string;
  isStreaming: boolean;
}) {
  return (
    <div className="markdown-body">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => (
            <p style={{ marginBottom: "0.75em", wordBreak: "break-word" }}>
              {children}
            </p>
          ),
          code: ({ children, className }) => {
            const isBlock = className?.includes("language-");
            return isBlock ? (
              <pre
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border)",
                  borderRadius: 6,
                  padding: "12px 14px",
                  overflowX: "auto",
                  margin: "8px 0",
                  fontSize: 13,
                }}
              >
                <code>{children}</code>
              </pre>
            ) : (
              <code
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border)",
                  borderRadius: 3,
                  padding: "1px 5px",
                  fontSize: 12.5,
                  color: "var(--accent-hover)",
                  fontFamily: "monospace",
                }}
              >
                {children}
              </code>
            );
          },
          ul: ({ children }) => (
            <ul style={{ paddingLeft: 20, marginBottom: "0.75em" }}>
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol style={{ paddingLeft: 20, marginBottom: "0.75em" }}>
              {children}
            </ol>
          ),
          li: ({ children }) => (
            <li style={{ marginBottom: "0.25em" }}>{children}</li>
          ),
          h1: ({ children }) => (
            <h1
              style={{
                fontSize: 20,
                fontWeight: 700,
                marginBottom: "0.5em",
                marginTop: "0.75em",
                color: "var(--text-primary)",
              }}
            >
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2
              style={{
                fontSize: 17,
                fontWeight: 600,
                marginBottom: "0.4em",
                marginTop: "0.75em",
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
                marginTop: "0.5em",
              }}
            >
              {children}
            </h3>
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
          strong: ({ children }) => (
            <strong style={{ fontWeight: 600, color: "var(--text-primary)" }}>
              {children}
            </strong>
          ),
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                color: "var(--accent-hover)",
                textDecoration: "underline",
              }}
            >
              {children}
            </a>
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
        }}
      >
        {content}
      </ReactMarkdown>
      {isStreaming && content !== "" && (
        <span
          style={{
            display: "inline-block",
            width: 8,
            height: 14,
            background: "var(--accent)",
            borderRadius: 1,
            marginLeft: 2,
            verticalAlign: "middle",
            animation: "blink 1s step-start infinite",
          }}
        />
      )}
      <style>{`
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0; }
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
