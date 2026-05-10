"use client";

import { useState, useRef, useEffect } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { Id } from "../convex/_generated/dataModel";
import { Plus, MessageSquare, Pencil, Trash2, Check, X } from "lucide-react";

interface Props {
  activeSessionId: Id<"sessions"> | null;
  onSelectSession: (id: Id<"sessions"> | null) => void;
  onClose?: () => void;
}

export default function LeftSidebar({
  activeSessionId,
  onSelectSession,
  onClose,
}: Props) {
  const sessions = useQuery(api.sessions.listSessions);
  const createSession = useMutation(api.sessions.createSession);
  const renameSession = useMutation(api.sessions.renameSession);
  const deleteSession = useMutation(api.sessions.deleteSession);

  const [renamingId, setRenamingId] = useState<Id<"sessions"> | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deletingId, setDeletingId] = useState<Id<"sessions"> | null>(null);
  const renameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (renamingId && renameRef.current) {
      renameRef.current.focus();
      renameRef.current.select();
    }
  }, [renamingId]);

  async function handleNewChat() {
    const id = await createSession({ name: "New Chat" });
    onSelectSession(id);
  }

  function startRename(id: Id<"sessions">, currentName: string) {
    setRenamingId(id);
    setRenameValue(currentName);
  }

  async function commitRename() {
    if (!renamingId) return;
    const trimmed = renameValue.trim();
    if (trimmed) {
      await renameSession({ sessionId: renamingId, name: trimmed });
    }
    setRenamingId(null);
  }

  function cancelRename() {
    setRenamingId(null);
    setRenameValue("");
  }

  async function confirmDelete(id: Id<"sessions">) {
    setDeletingId(null);
    if (activeSessionId === id) {
      onSelectSession(null);
    }
    await deleteSession({ sessionId: id });
  }

  return (
    <div
      style={{
        width: 240,
        minWidth: 240,
        height: "100%",
        background: "var(--bg-sidebar)",
        borderRight: "1px solid var(--border)",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: "16px 12px 12px",
          borderBottom: "1px solid var(--border-subtle)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <img
              src="/pi-logo.png"
              alt=""
              style={{ height: 22, width: 22, objectFit: "contain", flexShrink: 0 }}
            />
            <span
              style={{
                fontSize: 13,
                fontWeight: 600,
                color: "var(--text-primary)",
                letterSpacing: "0.02em",
              }}
            >
              VectorlessRAG
            </span>
          </div>
          {/* Close button — mobile only */}
          <button
            className="mobile-only"
            onClick={onClose}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              color: "var(--text-muted)",
              padding: 4,
              borderRadius: 4,
              display: "flex",
              alignItems: "center",
            }}
            aria-label="Close sidebar"
          >
            <X size={17} />
          </button>
        </div>
        <button
          onClick={handleNewChat}
          style={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "8px 10px",
            borderRadius: 6,
            border: "1px solid var(--border)",
            background: "var(--bg-surface)",
            color: "var(--text-primary)",
            fontSize: 13,
            cursor: "pointer",
            transition: "all 0.15s",
          }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLButtonElement).style.background =
              "var(--bg-hover)";
            (e.currentTarget as HTMLButtonElement).style.borderColor =
              "var(--accent)";
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLButtonElement).style.background =
              "var(--bg-surface)";
            (e.currentTarget as HTMLButtonElement).style.borderColor =
              "var(--border)";
          }}
        >
          <Plus size={14} />
          New Chat
        </button>
      </div>

      {/* Session list */}
      <div style={{ flex: 1, overflowY: "auto", padding: "8px 6px" }}>
        {sessions === undefined ? (
          <div
            style={{
              padding: "12px 6px",
              color: "var(--text-muted)",
              fontSize: 12,
            }}
          >
            Loading...
          </div>
        ) : sessions.length === 0 ? (
          <div
            style={{
              padding: "12px 6px",
              color: "var(--text-muted)",
              fontSize: 12,
            }}
          >
            No chats yet. Start a new chat!
          </div>
        ) : (
          sessions.map((session) => {
            const isActive = session._id === activeSessionId;
            const isRenaming = renamingId === session._id;
            const isDeleting = deletingId === session._id;

            return (
              <div
                key={session._id}
                style={{
                  position: "relative",
                  borderRadius: 6,
                  marginBottom: 1,
                  background: isActive ? "var(--bg-active)" : "transparent",
                  border: isActive
                    ? "1px solid var(--border)"
                    : "1px solid transparent",
                }}
                onMouseEnter={(e) => {
                  if (!isActive) {
                    (e.currentTarget as HTMLDivElement).style.background =
                      "var(--bg-hover)";
                  }
                  const actions = (
                    e.currentTarget as HTMLDivElement
                  ).querySelector<HTMLDivElement>(".session-actions");
                  if (actions) actions.style.display = "flex";
                }}
                onMouseLeave={(e) => {
                  if (!isActive) {
                    (e.currentTarget as HTMLDivElement).style.background =
                      "transparent";
                  }
                  const actions = (
                    e.currentTarget as HTMLDivElement
                  ).querySelector<HTMLDivElement>(".session-actions");
                  if (actions && !isDeleting) actions.style.display = "none";
                }}
              >
                {isRenaming ? (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 4,
                      padding: "4px 6px",
                    }}
                  >
                    <input
                      ref={renameRef}
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") commitRename();
                        if (e.key === "Escape") cancelRename();
                      }}
                      style={{
                        flex: 1,
                        background: "var(--bg-input)",
                        border: "1px solid var(--accent)",
                        borderRadius: 4,
                        padding: "3px 6px",
                        color: "var(--text-primary)",
                        fontSize: 13,
                        outline: "none",
                      }}
                    />
                    <button
                      onClick={commitRename}
                      style={{
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        color: "var(--green)",
                        padding: 2,
                      }}
                    >
                      <Check size={13} />
                    </button>
                    <button
                      onClick={cancelRename}
                      style={{
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        color: "var(--red)",
                        padding: 2,
                      }}
                    >
                      <X size={13} />
                    </button>
                  </div>
                ) : isDeleting ? (
                  <div style={{ padding: "6px 8px" }}>
                    <p
                      style={{
                        fontSize: 11,
                        color: "var(--text-secondary)",
                        marginBottom: 4,
                      }}
                    >
                      Delete this chat?
                    </p>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        onClick={() => confirmDelete(session._id)}
                        style={{
                          flex: 1,
                          background: "var(--red)",
                          border: "none",
                          borderRadius: 4,
                          padding: "3px 0",
                          color: "#fff",
                          fontSize: 11,
                          cursor: "pointer",
                        }}
                      >
                        Delete
                      </button>
                      <button
                        onClick={() => setDeletingId(null)}
                        style={{
                          flex: 1,
                          background: "var(--bg-surface)",
                          border: "1px solid var(--border)",
                          borderRadius: 4,
                          padding: "3px 0",
                          color: "var(--text-secondary)",
                          fontSize: 11,
                          cursor: "pointer",
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      padding: "7px 8px",
                      cursor: "pointer",
                    }}
                    onClick={() => onSelectSession(session._id)}
                  >
                    <MessageSquare
                      size={13}
                      style={{
                        marginRight: 7,
                        flexShrink: 0,
                        color: isActive ? "var(--accent)" : "var(--text-muted)",
                      }}
                    />
                    <span
                      style={{
                        flex: 1,
                        fontSize: 13,
                        color: isActive
                          ? "var(--text-primary)"
                          : "var(--text-secondary)",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {session.name}
                    </span>

                    {/* Actions (shown on hover) */}
                    <div
                      className="session-actions"
                      style={{
                        display: "none",
                        alignItems: "center",
                        gap: 2,
                        flexShrink: 0,
                      }}
                    >
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          startRename(session._id, session.name);
                        }}
                        title="Rename"
                        style={{
                          background: "none",
                          border: "none",
                          cursor: "pointer",
                          padding: "2px 3px",
                          borderRadius: 3,
                          color: "var(--text-muted)",
                          display: "flex",
                          alignItems: "center",
                        }}
                        onMouseEnter={(e) =>
                          ((e.currentTarget as HTMLButtonElement).style.color =
                            "var(--text-primary)")
                        }
                        onMouseLeave={(e) =>
                          ((e.currentTarget as HTMLButtonElement).style.color =
                            "var(--text-muted)")
                        }
                      >
                        <Pencil size={11} />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeletingId(session._id);
                        }}
                        title="Delete"
                        style={{
                          background: "none",
                          border: "none",
                          cursor: "pointer",
                          padding: "2px 3px",
                          borderRadius: 3,
                          color: "var(--text-muted)",
                          display: "flex",
                          alignItems: "center",
                        }}
                        onMouseEnter={(e) =>
                          ((e.currentTarget as HTMLButtonElement).style.color =
                            "var(--red)")
                        }
                        onMouseLeave={(e) =>
                          ((e.currentTarget as HTMLButtonElement).style.color =
                            "var(--text-muted)")
                        }
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
