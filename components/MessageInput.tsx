"use client";

import { useState, useRef, useEffect } from "react";
import { useMutation } from "convex/react";
import { api } from "../convex/_generated/api";
import { Id } from "../convex/_generated/dataModel";
import { Send, AlertCircle, Database } from "lucide-react";

interface Props {
  sessionId: Id<"sessions">;
  selectedArtifactIds: string[];
  isStreaming: boolean;
}

export default function MessageInput({
  sessionId,
  selectedArtifactIds,
  isStreaming,
}: Props) {
  const sendMessageMutation = useMutation(api.chat.sendMessage);
  const [value, setValue] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 180) + "px";
  }, [value]);

  const canSend = !sending && !isStreaming && value.trim().length > 0;

  async function handleSend() {
    const trimmed = value.trim();
    if (!trimmed || !canSend) return;

    setError(null);
    setSending(true);
    setValue("");

    try {
      await sendMessageMutation({
        sessionId,
        content: trimmed,
        artifactIds: selectedArtifactIds,
      });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to send message");
    } finally {
      setSending(false);
      // Refocus after send
      setTimeout(() => textareaRef.current?.focus(), 50);
    }
  }

  return (
    <div
      style={{
        padding: "12px 24px 20px",
        background: "var(--bg-chat)",
        borderTop: "1px solid var(--border-subtle)",
        maxWidth: 760,
        width: "100%",
        margin: "0 auto",
        alignSelf: "center",
      }}
    >
      {error && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 7,
            padding: "6px 10px",
            marginBottom: 8,
            background: "#ef444418",
            border: "1px solid var(--red)",
            borderRadius: 6,
            fontSize: 12,
            color: "var(--red)",
          }}
        >
          <AlertCircle size={13} style={{ flexShrink: 0 }} />
          <span style={{ flex: 1 }}>{error}</span>
          <button
            onClick={() => setError(null)}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              color: "var(--red)",
            }}
          >
            ×
          </button>
        </div>
      )}

      {selectedArtifactIds.length === 0 && (
        <div className="no-files-banner">
          <Database size={14} style={{ flexShrink: 0 }} />
          <span>
            <strong>No file selected.</strong> Open the{" "}
            <strong>Knowledge Base</strong> panel, upload a document, and tick
            it to start chatting.
          </span>
        </div>
      )}

      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          gap: 8,
          background: "var(--bg-input)",
          border: "1px solid var(--border)",
          borderRadius: 10,
          padding: "10px 12px 10px 14px",
          transition: "border-color 0.15s",
        }}
        onFocus={() => {
          // handled by CSS below
        }}
      >
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void handleSend();
            }
          }}
          placeholder={
            selectedArtifactIds.length === 0
              ? "Select files to start chatting..."
              : isStreaming
                ? "Waiting for response..."
                : "Ask a question about your documents..."
          }
          disabled={selectedArtifactIds.length === 0 || isStreaming}
          rows={1}
          style={{
            flex: 1,
            background: "none",
            border: "none",
            outline: "none",
            color: "var(--text-primary)",
            fontSize: 14,
            lineHeight: 1.55,
            resize: "none",
            fontFamily: "inherit",
            minHeight: 24,
            maxHeight: 180,
            overflowY: "auto",
          }}
        />
        <button
          onClick={handleSend}
          disabled={!canSend}
          title={canSend ? "Send (Enter)" : ""}
          style={{
            width: 32,
            height: 32,
            borderRadius: 7,
            background: canSend ? "var(--accent)" : "var(--bg-surface)",
            border: "none",
            cursor: canSend ? "pointer" : "default",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
            transition: "all 0.15s",
          }}
          onMouseEnter={(e) => {
            if (canSend)
              (e.currentTarget as HTMLButtonElement).style.background =
                "var(--accent-hover)";
          }}
          onMouseLeave={(e) => {
            if (canSend)
              (e.currentTarget as HTMLButtonElement).style.background =
                "var(--accent)";
          }}
        >
          <Send
            size={14}
            style={{ color: canSend ? "#fff" : "var(--text-muted)" }}
          />
        </button>
      </div>
      <p
        style={{
          fontSize: 11,
          color: "var(--text-muted)",
          marginTop: 5,
          textAlign: "center",
        }}
      >
        Enter to send · Shift+Enter for new line
        {selectedArtifactIds.length > 0 &&
          ` · ${selectedArtifactIds.length} file${selectedArtifactIds.length > 1 ? "s" : ""} active`}
      </p>
    </div>
  );
}
