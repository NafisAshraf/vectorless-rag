"use client";

import { useState, useRef, useCallback } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { Id } from "../convex/_generated/dataModel";
import { v4 as uuidv4 } from "uuid";
import {
  Upload,
  FileText,
  Image as ImageIcon,
  Loader2,
  CheckCircle2,
  XCircle,
  Trash2,
  Pencil,
  Check,
  X,
  AlertCircle,
  Eye,
} from "lucide-react";
import ArtifactViewer from "./ArtifactViewer";

interface Props {
  sessionId: Id<"sessions"> | null;
  onClose?: () => void;
}

type ArtifactStatus = "uploading" | "processing" | "ready" | "error";

export default function RightSidebar({ sessionId, onClose }: Props) {
  const artifacts = useQuery(api.artifacts.listArtifacts);
  const session = useQuery(
    api.sessions.getSession,
    sessionId ? { sessionId } : "skip",
  );
  const updateSelected = useMutation(api.sessions.updateSelectedArtifacts);
  const renameArtifact = useMutation(api.artifacts.renameArtifact);
  const deleteArtifact = useMutation(api.artifacts.deleteArtifact);
  const generateUploadUrl = useMutation(api.upload.generateUploadUrl);
  const createArtifactAndProcess = useMutation(
    api.upload.createArtifactAndProcess,
  );

  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<{ id: string; text: string } | null>(
    null,
  );
  const [viewingArtifact, setViewingArtifact] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedIds: string[] = session?.selectedArtifactIds ?? [];

  async function handleUpload(file: File) {
    setUploadError(null);
    const allowed = [
      "application/pdf",
      "image/png",
      "image/jpeg",
      "image/webp",
      "image/jpg",
    ];
    if (!allowed.includes(file.type)) {
      setUploadError("Only PDF and images (PNG, JPEG, WEBP) are supported.");
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setUploadError("File too large. Max 50 MB.");
      return;
    }

    setUploading(true);
    try {
      // 1. Get a pre-signed upload URL from Convex
      const uploadUrl = await generateUploadUrl();

      // 2. PUT the file bytes directly to Convex File Storage
      const putRes = await fetch(uploadUrl, {
        method: "POST",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!putRes.ok)
        throw new Error(`Storage upload failed (${putRes.status})`);
      const { storageId } = (await putRes.json()) as { storageId: string };

      // 3. Determine file type
      const fileType: "pdf" | "image" =
        file.type === "application/pdf" ? "pdf" : "image";

      // 4. Create artifact record + kick off processing workflow
      const baseName = file.name.replace(/\.[^.]+$/, "");
      await createArtifactAndProcess({
        storageId: storageId as Id<"_storage">,
        name: baseName,
        originalName: file.name,
        fileType,
        artifactId: uuidv4(),
      });
    } catch (e: unknown) {
      setUploadError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  const onDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) await handleUpload(file);
  }, []);

  function toggleSelect(artifactId: string) {
    if (!sessionId) return;
    const current = selectedIds;
    const next = current.includes(artifactId)
      ? current.filter((id) => id !== artifactId)
      : [...current, artifactId];
    void updateSelected({ sessionId, selectedArtifactIds: next });
  }

  async function handleDelete(artifactId: string) {
    setDeletingId(null);
    if (sessionId && selectedIds.includes(artifactId)) {
      void updateSelected({
        sessionId,
        selectedArtifactIds: selectedIds.filter((id) => id !== artifactId),
      });
    }
    await deleteArtifact({ artifactId });
  }

  async function commitRename() {
    if (!renamingId) return;
    const trimmed = renameValue.trim();
    if (trimmed)
      await renameArtifact({ artifactId: renamingId, name: trimmed });
    setRenamingId(null);
  }

  return (
    <>
      <div
        style={{
          width: 260,
          minWidth: 260,
          height: "100%",
          background: "var(--bg-sidebar)",
          borderLeft: "1px solid var(--border)",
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
              marginBottom: 2,
            }}
          >
            <span
              style={{
                fontSize: 13,
                fontWeight: 600,
                color: "var(--text-primary)",
              }}
            >
              Knowledge Base
            </span>
            {/* Mobile close button */}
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
              aria-label="Close knowledge base"
            >
              <X size={17} />
            </button>
          </div>
          <p style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 3 }}>
            {sessionId
              ? selectedIds.length === 0
                ? "Select a file below to enable chatting"
                : `${selectedIds.length} file${selectedIds.length > 1 ? "s" : ""} selected`
              : "Start a chat first, then select files"}
          </p>
        </div>

        {/* Upload zone */}
        <div style={{ padding: "10px 10px 6px" }}>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={onDrop}
            onClick={() => !uploading && fileInputRef.current?.click()}
            style={{
              border: `1.5px dashed ${isDragging ? "var(--accent)" : "var(--border)"}`,
              borderRadius: 8,
              padding: "14px 10px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 6,
              cursor: uploading ? "wait" : "pointer",
              background: isDragging
                ? "var(--accent-dim)"
                : "var(--bg-surface)",
              transition: "all 0.15s",
            }}
          >
            {uploading ? (
              <Loader2
                size={18}
                style={{ color: "var(--accent)" }}
                className="animate-spin"
              />
            ) : (
              <Upload size={18} style={{ color: "var(--text-muted)" }} />
            )}
            <span
              style={{
                fontSize: 12,
                color: "var(--text-secondary)",
                textAlign: "center",
              }}
            >
              {uploading
                ? "Uploading..."
                : "Drop PDF or image here, or click to browse"}
            </span>
            <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
              PDF, PNG, JPEG, WEBP · max 50 MB
            </span>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp"
            style={{ display: "none" }}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (file) {
                e.target.value = "";
                await handleUpload(file);
              }
            }}
          />
          {uploadError && (
            <div
              style={{
                marginTop: 6,
                padding: "6px 8px",
                background: "#ef444420",
                border: "1px solid #ef4444",
                borderRadius: 5,
                display: "flex",
                gap: 6,
                alignItems: "center",
              }}
            >
              <AlertCircle
                size={12}
                style={{ color: "var(--red)", flexShrink: 0 }}
              />
              <span style={{ fontSize: 11, color: "var(--red)" }}>
                {uploadError}
              </span>
              <button
                onClick={() => setUploadError(null)}
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  marginLeft: "auto",
                }}
              >
                <X size={11} style={{ color: "var(--red)" }} />
              </button>
            </div>
          )}
        </div>

        {/* Artifact list */}
        <div style={{ flex: 1, overflowY: "auto", padding: "4px 8px 8px" }}>
          {artifacts === undefined ? (
            <div
              style={{
                padding: "8px 4px",
                color: "var(--text-muted)",
                fontSize: 12,
              }}
            >
              Loading...
            </div>
          ) : artifacts.length === 0 ? (
            <div
              style={{
                padding: "8px 4px",
                color: "var(--text-muted)",
                fontSize: 12,
              }}
            >
              No files uploaded yet.
            </div>
          ) : (
            artifacts.map((artifact) => {
              const isSelected = selectedIds.includes(artifact.artifactId);
              const isReady = artifact.status === "ready";
              const isRenaming = renamingId === artifact.artifactId;
              const isDeleting = deletingId === artifact.artifactId;
              const canSelect = isReady && !!sessionId;

              return (
                <ArtifactCard
                  key={artifact._id}
                  artifact={artifact}
                  isSelected={isSelected}
                  canSelect={canSelect}
                  isRenaming={isRenaming}
                  isDeleting={isDeleting}
                  renameValue={renameValue}
                  tooltip={
                    tooltip?.id === artifact.artifactId ? tooltip.text : null
                  }
                  onToggleSelect={() => toggleSelect(artifact.artifactId)}
                  onStartRename={() => {
                    setRenamingId(artifact.artifactId);
                    setRenameValue(artifact.name);
                  }}
                  onRenameChange={setRenameValue}
                  onCommitRename={commitRename}
                  onCancelRename={() => setRenamingId(null)}
                  onStartDelete={() => setDeletingId(artifact.artifactId)}
                  onConfirmDelete={() => handleDelete(artifact.artifactId)}
                  onCancelDelete={() => setDeletingId(null)}
                  onShowTooltip={(text) =>
                    setTooltip({ id: artifact.artifactId, text })
                  }
                  onHideTooltip={() => setTooltip(null)}
                  onView={() =>
                    setViewingArtifact({
                      id: artifact.artifactId,
                      name: artifact.name,
                    })
                  }
                />
              );
            })
          )}
        </div>
      </div>

      {/* Artifact viewer modal */}
      {viewingArtifact && (
        <ArtifactViewer
          artifactId={viewingArtifact.id}
          artifactName={viewingArtifact.name}
          onClose={() => setViewingArtifact(null)}
        />
      )}
    </>
  );
}

// ── ArtifactCard ──────────────────────────────────────────────────────────────

interface ArtifactCardProps {
  artifact: {
    _id: Id<"artifacts">;
    artifactId: string;
    name: string;
    fileType: "pdf" | "image";
    status: ArtifactStatus;
    errorMessage?: string;
    pageCount?: number;
    description?: string;
  };
  isSelected: boolean;
  canSelect: boolean;
  isRenaming: boolean;
  isDeleting: boolean;
  renameValue: string;
  tooltip: string | null;
  onToggleSelect: () => void;
  onStartRename: () => void;
  onRenameChange: (v: string) => void;
  onCommitRename: () => void;
  onCancelRename: () => void;
  onStartDelete: () => void;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
  onShowTooltip: (text: string) => void;
  onHideTooltip: () => void;
  onView: () => void;
}

function ArtifactCard({
  artifact,
  isSelected,
  canSelect,
  isRenaming,
  isDeleting,
  renameValue,
  tooltip,
  onToggleSelect,
  onStartRename,
  onRenameChange,
  onCommitRename,
  onCancelRename,
  onStartDelete,
  onConfirmDelete,
  onCancelDelete,
  onShowTooltip,
  onHideTooltip,
  onView,
}: ArtifactCardProps) {
  const statusColor: Record<ArtifactStatus, string> = {
    uploading: "var(--text-muted)",
    processing: "var(--yellow)",
    ready: "var(--green)",
    error: "var(--red)",
  };

  const StatusIcon = () => {
    switch (artifact.status) {
      case "uploading":
        return <Loader2 size={12} style={{ color: statusColor.uploading }} />;
      case "processing":
        return (
          <Loader2
            size={12}
            style={{
              color: statusColor.processing,
              animation: "spin 1s linear infinite",
            }}
          />
        );
      case "ready":
        return <CheckCircle2 size={12} style={{ color: statusColor.ready }} />;
      case "error":
        return (
          <XCircle
            size={12}
            style={{ color: statusColor.error, cursor: "help" }}
            onMouseEnter={() =>
              onShowTooltip(artifact.errorMessage ?? "Unknown error")
            }
            onMouseLeave={onHideTooltip}
          />
        );
    }
  };

  const FileIcon = artifact.fileType === "pdf" ? FileText : ImageIcon;

  return (
    <div
      style={{
        position: "relative",
        borderRadius: 7,
        marginBottom: 3,
        border: `1px solid ${isSelected ? "var(--accent)" : "var(--border-subtle)"}`,
        background: isSelected ? "var(--accent-dim)" : "var(--bg-surface)",
        transition: "all 0.15s",
      }}
    >
      {/* Error tooltip */}
      {tooltip && (
        <div
          style={{
            position: "absolute",
            top: "100%",
            left: 0,
            right: 0,
            zIndex: 10,
            background: "#1a1a1a",
            border: "1px solid var(--red)",
            borderRadius: 5,
            padding: "5px 8px",
            fontSize: 11,
            color: "var(--red)",
            marginTop: 2,
          }}
        >
          {tooltip}
        </div>
      )}

      {isRenaming ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 4,
            padding: "6px 8px",
          }}
        >
          <FileIcon
            size={13}
            style={{ color: "var(--text-muted)", flexShrink: 0 }}
          />
          <input
            autoFocus
            value={renameValue}
            onChange={(e) => onRenameChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") onCommitRename();
              if (e.key === "Escape") onCancelRename();
            }}
            style={{
              flex: 1,
              background: "var(--bg-input)",
              border: "1px solid var(--accent)",
              borderRadius: 4,
              padding: "2px 5px",
              color: "var(--text-primary)",
              fontSize: 12,
              outline: "none",
            }}
          />
          <button
            onClick={onCommitRename}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              color: "var(--green)",
              padding: 1,
            }}
          >
            <Check size={12} />
          </button>
          <button
            onClick={onCancelRename}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              color: "var(--red)",
              padding: 1,
            }}
          >
            <X size={12} />
          </button>
        </div>
      ) : isDeleting ? (
        <div style={{ padding: "7px 8px" }}>
          <p
            style={{
              fontSize: 11,
              color: "var(--text-secondary)",
              marginBottom: 5,
            }}
          >
            Delete &ldquo;{artifact.name}&rdquo;?
          </p>
          <div style={{ display: "flex", gap: 5 }}>
            <button
              onClick={onConfirmDelete}
              style={{
                flex: 1,
                background: "var(--red)",
                border: "none",
                borderRadius: 4,
                padding: "4px 0",
                color: "#fff",
                fontSize: 11,
                cursor: "pointer",
              }}
            >
              Delete
            </button>
            <button
              onClick={onCancelDelete}
              style={{
                flex: 1,
                background: "var(--bg-hover)",
                border: "1px solid var(--border)",
                borderRadius: 4,
                padding: "4px 0",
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
            gap: 8,
            padding: "8px 8px",
            cursor: canSelect ? "pointer" : "default",
          }}
          onClick={canSelect ? onToggleSelect : undefined}
          onMouseEnter={(e) => {
            if (!isSelected) {
              (
                e.currentTarget as HTMLDivElement
              ).parentElement!.style.background = "var(--bg-hover)";
            }
            const actions = (
              e.currentTarget as HTMLDivElement
            ).querySelector<HTMLDivElement>(".artifact-actions");
            if (actions) actions.style.display = "flex";
          }}
          onMouseLeave={(e) => {
            if (!isSelected) {
              (
                e.currentTarget as HTMLDivElement
              ).parentElement!.style.background = "var(--bg-surface)";
            }
            const actions = (
              e.currentTarget as HTMLDivElement
            ).querySelector<HTMLDivElement>(".artifact-actions");
            if (actions) actions.style.display = "none";
          }}
        >
          {/* File type icon */}
          <FileIcon
            size={14}
            style={{
              color: isSelected ? "var(--accent)" : "var(--text-muted)",
              flexShrink: 0,
            }}
          />

          {/* Info */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                fontSize: 12,
                color: isSelected
                  ? "var(--text-primary)"
                  : "var(--text-secondary)",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                fontWeight: isSelected ? 500 : 400,
              }}
            >
              {artifact.name}
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 4,
                marginTop: 2,
              }}
            >
              <StatusIcon />
              <span
                style={{ fontSize: 10, color: statusColor[artifact.status] }}
              >
                {artifact.status === "uploading"
                  ? "Uploading..."
                  : artifact.status === "processing"
                    ? "Processing..."
                    : artifact.status === "ready"
                      ? artifact.pageCount
                        ? `${artifact.pageCount} chunks`
                        : "Ready"
                      : "Error"}
              </span>
            </div>
          </div>

          {/* Hover actions */}
          <div
            className="artifact-actions"
            style={{
              display: "none",
              alignItems: "center",
              gap: 2,
              flexShrink: 0,
            }}
          >
            {artifact.status === "ready" && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onView();
                }}
                title="View outputs"
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  padding: "2px 3px",
                  color: "var(--text-muted)",
                  display: "flex",
                  alignItems: "center",
                  borderRadius: 3,
                }}
                onMouseEnter={(e) =>
                  ((e.currentTarget as HTMLButtonElement).style.color =
                    "var(--accent)")
                }
                onMouseLeave={(e) =>
                  ((e.currentTarget as HTMLButtonElement).style.color =
                    "var(--text-muted)")
                }
              >
                <Eye size={11} />
              </button>
            )}
            <button
              onClick={(e) => {
                e.stopPropagation();
                onStartRename();
              }}
              title="Rename"
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                padding: "2px 3px",
                color: "var(--text-muted)",
                display: "flex",
                alignItems: "center",
                borderRadius: 3,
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
                onStartDelete();
              }}
              title="Delete"
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                padding: "2px 3px",
                color: "var(--text-muted)",
                display: "flex",
                alignItems: "center",
                borderRadius: 3,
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
}
